import { consoleEmail } from '../auth/email.js';

import {
  Injectable,
  Inject,
  ForbiddenException,
  UnauthorizedException,
  NotFoundException,
  ConflictException,
  HttpException,
  BadRequestException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service.js';
import { AuthService } from '../auth/auth.service.js';
import { normalizePhone, phoneIdentity } from '../auth/phone.js';
import type { AuthenticatedRequest } from '../auth/session.guard.js';
import type { Prisma } from '../generated/prisma/client.js';

type Actor = AuthenticatedRequest['actor'];
const publicFields = {
  profile: { select: { memberNumber: true, socialName: true } },
  id: true,
  name: true,
  phone: true,
  email: true,
  role: true,
  enabled: true,
  mustChangePassword: true,
} as const;
function accountView(user: { email: string; role: string }) {
  return user.role === 'member' || user.email.endsWith('@phone.moe.invalid')
    ? undefined
    : user.email;
}
@Injectable()
export class AccountsService {
  constructor(
    @Inject(PrismaService) private readonly db: PrismaService,
    @Inject(AuthService) private readonly auth: AuthService,
  ) {}
  private async limit(actorId: string) {
    const now = BigInt(Date.now());
    const rows = await this.db.client.$queryRaw<
      { count: number }[]
    >`INSERT INTO moe_auth_rate_limit (id,key,count,"lastRequest") VALUES (${randomUUID()},${'account-write:' + actorId},1,${now}) ON CONFLICT (key) DO UPDATE SET count=CASE WHEN moe_auth_rate_limit."lastRequest" < ${now - 60000n} THEN 1 ELSE moe_auth_rate_limit.count+1 END, "lastRequest"=CASE WHEN moe_auth_rate_limit."lastRequest" < ${now - 60000n} THEN ${now} ELSE moe_auth_rate_limit."lastRequest" END RETURNING count`;
    if (rows[0]!.count > 20)
      throw new HttpException('Too many account changes', 429);
  }
  private async authorize(
    tx: Prisma.TransactionClient,
    actor: Actor,
    admin: boolean,
    targetId = actor.id,
  ) {
    const ids = [...new Set([actor.id, targetId])].sort();
    for (const id of ids)
      await tx.$queryRaw`SELECT id FROM moe_auth_user WHERE id=${id} FOR UPDATE`;
    const user = await tx.authUser.findUnique({ where: { id: actor.id } });
    const session = await tx.authSession.findUnique({
      where: { id: actor.sessionId },
    });
    if (
      !user ||
      !session ||
      session.userId !== user.id ||
      session.expiresAt <= new Date() ||
      session.authVersion !== user.authVersion ||
      actor.authVersion !== user.authVersion
    )
      throw new UnauthorizedException();
    if (
      !user.enabled ||
      (admin &&
        (!['system_admin', 'management_admin'].includes(user.role) ||
          user.mustChangePassword))
    )
      throw new ForbiddenException();
    return user;
  }
  async summary() {
    const groups = await this.db.client.authUser.groupBy({
      by: ['role', 'enabled', 'mustChangePassword'],
      _count: { _all: true },
    });
    return groups.reduce(
      (result, group) => ({
        total: result.total + group._count._all,
        enabled: result.enabled + (group.enabled ? group._count._all : 0),
        staff:
          result.staff +
          (['system_admin', 'management_admin', 'event_admin'].includes(
            group.role,
          )
            ? group._count._all
            : 0),
        passwordChangesRequired:
          result.passwordChangesRequired +
          (group.mustChangePassword ? group._count._all : 0),
      }),
      { total: 0, enabled: 0, staff: 0, passwordChangesRequired: 0 },
    );
  }
  async list(
    limit: number,
    cursor?: string,
    search?: string,
    role?:
      | 'system_admin'
      | 'management_admin'
      | 'member'
      | 'event_admin'
      | 'assignable_admin'
      | 'admins',
    enabled?: boolean,
  ) {
    const users = await this.db.client.authUser.findMany({
      select: publicFields,
      take: limit + 1,
      orderBy: { id: 'asc' },
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      where: {
        ...(role === 'admins'
          ? {
              role: { in: ['system_admin', 'management_admin', 'event_admin'] },
            }
          : role === 'assignable_admin'
            ? { role: { in: ['management_admin', 'event_admin'] } }
            : role
              ? { role }
              : {}),
        ...(enabled !== undefined ? { enabled } : {}),
        ...(search
          ? {
              OR: [
                { name: { contains: search, mode: 'insensitive' as const } },
                { phone: { contains: search } },
                {
                  profile: {
                    socialName: {
                      contains: search,
                      mode: 'insensitive' as const,
                    },
                  },
                },
                ...(/^(?:MOE-)?[0-9]{1,9}$/i.test(search)
                  ? [
                      {
                        profile: {
                          memberNumber: Number(search.replace(/^MOE-/i, '')),
                        },
                      },
                    ]
                  : []),
                {
                  role: {
                    in: ['system_admin', 'management_admin', 'event_admin'],
                  },
                  email: { contains: search, mode: 'insensitive' },
                },
              ],
            }
          : {}),
      },
    });
    const hasMore = users.length > limit;
    const items = users.slice(0, limit).map(({ profile, ...user }) => ({
      ...user,
      email: accountView(user),
      socialName: profile?.socialName || undefined,
      memberNumber: profile
        ? `MOE-${String(profile.memberNumber).padStart(6, '0')}`
        : undefined,
    }));
    return { items, nextCursor: hasMore ? items[items.length - 1]!.id : null };
  }
  async create(
    actor: Actor,
    input: {
      name: string;
      phone?: string;
      email?: string;
      temporaryPassword: string;
      role: 'member' | 'management_admin' | 'event_admin';
    },
  ) {
    await this.limit(actor.id);
    let phone: string | null = null;
    try {
      if (input.role === 'member') phone = normalizePhone(input.phone ?? '');
    } catch {
      throw new BadRequestException('Use a valid Myanmar phone number');
    }
    const email = phone ? phoneIdentity(phone) : input.email;
    if (!email) throw new BadRequestException('Email address is required');
    const context = await this.auth.getRuntime().auth.$context;
    const password = await context.password.hash(input.temporaryPassword);
    try {
      return await this.db.client.$transaction(async (tx) => {
        await this.authorize(tx, actor, true);
        // Serialize normalized-phone reuse, including two admin requests.
        await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${email},0))::text`;
        const existing = await tx.authUser.findUnique({
          where: phone ? { phone } : { email },
          select: publicFields,
        });
        if (existing) {
          if (!phone) throw new ConflictException('Email already exists.');
          return {
            user: { ...existing, email: accountView(existing) },
            created: false,
          };
        }
        const id = randomUUID();
        const user = await tx.authUser.create({
          data: {
            id,
            name: input.name,
            phone,
            email,
            emailVerified: false,
            role: input.role,
            enabled: true,
            mustChangePassword: true,
          },
          select: publicFields,
        });
        await tx.authAccount.create({
          data: {
            id: randomUUID(),
            userId: id,
            accountId: id,
            providerId: 'credential',
            password,
            updatedAt: new Date(),
          },
        });
        await tx.accountAudit.create({
          data: {
            actorId: actor.id,
            targetId: id,
            action: 'account.created',
            reason: 'Admin created account',
            after: {
              role: input.role,
              enabled: true,
              mustChangePassword: true,
            },
          },
        });
        return { user: { ...user, email: accountView(user) }, created: true };
      });
    } catch (error) {
      if (
        typeof error === 'object' &&
        error &&
        'code' in error &&
        error.code === 'P2002'
      )
        throw new ConflictException('Account identifier already exists');
      throw error;
    }
  }
  async changePassword(
    actor: Actor,
    currentPassword: string,
    newPassword: string,
  ) {
    await this.limit(actor.id);
    if (currentPassword === newPassword)
      throw new ConflictException('Choose a different password');
    const context = await this.auth.getRuntime().auth.$context;
    const hash = await context.password.hash(newPassword);
    await this.db.client.$transaction(
      async (tx) => {
        await this.authorize(tx, actor, false);
        const credential = await tx.authAccount.findFirst({
          where: { userId: actor.id, providerId: 'credential' },
        });
        if (
          !credential?.password ||
          !(await context.password.verify({
            hash: credential.password,
            password: currentPassword,
          }))
        )
          throw new UnauthorizedException('Current password is incorrect');
        await tx.authAccount.update({
          where: { id: credential.id },
          data: { password: hash, updatedAt: new Date() },
        });
        await tx.authUser.update({
          where: { id: actor.id },
          data: {
            mustChangePassword: false,
            authVersion: { increment: 1 },
            updatedAt: new Date(),
          },
        });
        await tx.authSession.deleteMany({ where: { userId: actor.id } });
        await tx.accountAudit.create({
          data: {
            actorId: actor.id,
            targetId: actor.id,
            action: 'password.changed',
            reason: 'User changed own password',
          },
        });
      },
      { timeout: 15000 },
    );
    return { success: true, signInRequired: true };
  }
  async reset(
    actor: Actor,
    targetId: string,
    temporaryPassword: string,
    reason: string,
  ) {
    await this.limit(actor.id);
    const context = await this.auth.getRuntime().auth.$context;
    const hash = await context.password.hash(temporaryPassword);
    await this.db.client.$transaction(
      async (tx) => {
        const currentActor = await this.authorize(tx, actor, true, targetId);
        const target = await tx.authUser.findUnique({
          where: { id: targetId },
        });
        if (!target) throw new NotFoundException();
        if (
          target.role === 'system_admin' &&
          currentActor.role !== 'system_admin'
        )
          throw new ForbiddenException('Super Admin account is protected');
        const credential = await tx.authAccount.findFirst({
          where: { userId: targetId, providerId: 'credential' },
        });
        if (!credential)
          throw new ConflictException('Credential account missing');
        if (
          credential.password &&
          (await context.password.verify({
            hash: credential.password,
            password: temporaryPassword,
          }))
        )
          throw new ConflictException('Choose a different temporary password');
        await tx.authAccount.update({
          where: { id: credential.id },
          data: { password: hash, updatedAt: new Date() },
        });
        await tx.authUser.update({
          where: { id: targetId },
          data: {
            mustChangePassword: true,
            authVersion: { increment: 1 },
            updatedAt: new Date(),
          },
        });
        await tx.authSession.deleteMany({ where: { userId: targetId } });
        await tx.accountAudit.create({
          data: {
            actorId: actor.id,
            targetId,
            action: 'password.reset',
            reason,
            after: { mustChangePassword: true, identityVerified: true },
          },
        });
      },
      { timeout: 15000 },
    );
    return { success: true };
  }
  async access(
    actor: Actor,
    targetId: string,
    enabled: boolean,
    role: 'member' | 'management_admin' | 'event_admin',
    reason: string,
  ) {
    await this.limit(actor.id);
    return this.db.client.$transaction(async (tx) => {
      await this.authorize(tx, actor, true, targetId);
      const target = await tx.authUser.findUnique({ where: { id: targetId } });
      if (!target) throw new NotFoundException();
      if (target.role === 'system_admin' || targetId === actor.id)
        throw new ForbiddenException(
          'Cannot alter an Admin through this endpoint',
        );
      if (
        target.role !== role &&
        ((role === 'member' &&
          (!target.phone || target.email !== phoneIdentity(target.phone))) ||
          (role !== 'member' && !consoleEmail.safeParse(target.email).success))
      )
        throw new ConflictException(
          'Changing this role requires migrating its sign-in identifier first.',
        );
      const user = await tx.authUser.update({
        where: { id: targetId },
        data: {
          enabled,
          role,
          authVersion: { increment: 1 },
          updatedAt: new Date(),
        },
        select: publicFields,
      });
      await tx.authSession.deleteMany({ where: { userId: targetId } });
      await tx.accountAudit.create({
        data: {
          actorId: actor.id,
          targetId,
          action: 'account.access_changed',
          reason,
          before: { enabled: target.enabled, role: target.role },
          after: { enabled, role },
        },
      });
      return { user: { ...user, email: accountView(user) } };
    });
  }
}
