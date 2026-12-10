import {
  eventScope,
  assertEventAccess,
} from '../common/domain/event-access.js';
import { retryable } from './transaction.js';
import {
  Injectable,
  Inject,
  ForbiddenException,
  UnauthorizedException,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { createHash } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service.js';
import type { Prisma } from '../generated/prisma/client.js';
import { type Actor, audit, assertWrite } from '../common/domain/access.js';
import { conflict, yangonToday } from '../common/domain/rules.js';
import { qrLookupId, qrMatches } from '../qr/qr-codec.js';
import { qrSigningSecret } from '../qr/qr.config.js';
export type CheckInInput =
  | { requestId: string; qrPayload: string }
  | { requestId: string; userId: string; reason: string };
export type BackfillInput = {
  requestId: string;
  userId: string;
  occurredAt: string;
  reason: string;
};
export type CheckInResult = {
  outcome: 'CHECKED_IN' | 'ALREADY_CHECKED_IN' | 'CANCELLED';
  replayed: boolean;
  attendanceId: string;
  checkedInAt: string;
  member: { name: string; memberNumber: string };
  plan: { id: string; name: string };
  session: { id: string; name: string; meetupDate: string };
  membership: {
    id: string;
    totalVisits: number;
    usedVisits: number;
    remainingVisits: number;
  };
};
@Injectable()
export class AttendanceService {
  constructor(@Inject(PrismaService) private readonly db: PrismaService) {}
  private async actor(
    tx: Prisma.TransactionClient,
    actor: Actor,
    target: string,
  ) {
    for (const id of [...new Set([actor.id, target])].sort())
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
      user.mustChangePassword ||
      !['super_admin', 'admin'].includes(user.role)
    )
      throw new ForbiddenException();
    return user;
  }
  async searchMembers(
    actor: Actor,
    q: { event_id: string; search?: string; limit: number; cursor?: string },
  ) {
    return this.db.client.$transaction(async (tx) => {
      const live = await assertWrite(tx, actor);
      const scope = eventScope(live);
      const visible = await tx.meetupSession.findFirst({
        where: { trainingEventId: q.event_id, ...scope },
        select: { id: true },
      });
      if (!visible) throw new NotFoundException();
      const date = yangonToday();
      const day = new Date(date + 'T00:00Z');
      const meetup = await tx.meetupSession.findFirst({
        where: { trainingEventId: q.event_id, meetupDate: day, ...scope },
        include: { trainingEvent: true },
      });
      if (!meetup)
        conflict(
          'NO_EVENT_TODAY',
          'This event has no assigned occurrence today in Myanmar time.',
        );
      if (!meetup.open) conflict('SESSION_CLOSED', 'This session is closed.');
      const search = q.search?.trim();
      const digits = search?.replace(/[\s()-]/g, '');
      const phone = digits?.replace(/^0(?=9)/, '+95').replace(/^959/, '+959');
      const number =
        search && /^(?:MOE-)?[0-9]{1,9}$/i.test(search)
          ? Number(search.replace(/^MOE-/i, ''))
          : undefined;
      const userSearch: Prisma.AuthUserWhereInput = search
        ? {
            OR: [
              { name: { contains: search, mode: 'insensitive' } },
              { phone: { contains: phone || search } },
              ...(number !== undefined
                ? [{ profile: { memberNumber: number } }]
                : []),
            ],
          }
        : {};
      const rows = await tx.membership.findMany({
        where: {
          planId: meetup.planId,
          cancelledAt: null,
          startDate: { lte: day },
          endDate: { gte: day },
          ...(q.cursor ? { id: { gt: q.cursor } } : {}),
          user: {
            role: 'member',
            enabled: true,
            profile: { isNot: null },
            ...userSearch,
          },
          AND: [
            {
              OR: [
                { programTypeSnapshot: null },
                { occurrences: { some: { sessionId: meetup.id } } },
              ],
            },
            {
              OR: [
                { usedVisits: { lt: tx.membership.fields.totalVisits } },
                {
                  attendance: {
                    some: { sessionId: meetup.id, cancelledAt: null },
                  },
                },
              ],
            },
            {
              NOT: {
                attendance: {
                  some: {
                    attendanceDay: day,
                    cancelledAt: null,
                    sessionId: { not: meetup.id },
                  },
                },
              },
            },
          ],
        },
        take: q.limit + 1,
        orderBy: { id: 'asc' },
        select: {
          id: true,
          totalVisits: true,
          usedVisits: true,
          user: {
            select: {
              id: true,
              name: true,
              phone: true,
              profile: { select: { memberNumber: true } },
            },
          },
          attendance: {
            where: { sessionId: meetup.id, cancelledAt: null },
            select: { id: true },
          },
        },
      });
      const capacity = meetup.trainingEvent?.capacity ?? null;
      const count =
        capacity === null
          ? 0
          : await tx.attendance.count({
              where: { sessionId: meetup.id, cancelledAt: null },
            });
      return {
        eventId: q.event_id,
        sessionId: meetup.id,
        date,
        capacity,
        capacityReached: capacity !== null && count >= capacity,
        items: rows.slice(0, q.limit).map((r) => ({
          userId: r.user.id,
          name: r.user.name,
          phone: r.user.phone,
          memberCode: `MOE-${String(r.user.profile!.memberNumber).padStart(6, '0')}`,
          membershipId: r.id,
          remainingVisits: r.totalVisits - r.usedVisits,
          checkedIn: r.attendance.length > 0,
          attendanceId: r.attendance[0]?.id || null,
        })),
        nextCursor: rows.length > q.limit ? rows[q.limit - 1]!.id : null,
      };
    });
  }
  async checkIn(
    actor: Actor,
    id: string,
    input: CheckInInput,
  ): Promise<CheckInResult> {
    return this.record(actor, id, input);
  }
  async backfill(
    actor: Actor,
    id: string,
    input: BackfillInput,
  ): Promise<CheckInResult> {
    if (!['super_admin', 'admin'].includes(actor.role))
      throw new ForbiddenException();
    return this.record(
      actor,
      id,
      { requestId: input.requestId, qrPayload: '' },
      input,
    );
  }
  private async record(
    actor: Actor,
    id: string,
    input: CheckInInput,
    backfill?: BackfillInput,
  ): Promise<CheckInResult> {
    if (!['super_admin', 'admin'].includes(actor.role))
      throw new ForbiddenException();
    const manual = 'userId' in input ? input : undefined;
    const qrPayload = 'qrPayload' in input ? input.qrPayload : '';
    const fingerprint = createHash('sha256')
      .update(
        JSON.stringify(
          backfill
            ? [
                'backfill',
                id,
                backfill.userId,
                new Date(backfill.occurredAt).toISOString(),
                backfill.reason,
              ]
            : manual
              ? ['manual', id, manual.userId, manual.reason]
              : [id, qrPayload],
        ),
      )
      .digest('hex');
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.db.client.$transaction(
          async (tx) => {
            // No member lookup/disclosure before the caller's visible-session scope is checked.
            const visible = await tx.meetupSession.findFirst({
              where: {
                id,
                ...eventScope(actor),
              },
              select: { id: true },
            });
            if (!visible) throw new NotFoundException();
            let reference: { userId: string };
            if (backfill || manual) {
              reference = { userId: (backfill || manual)!.userId };
            } else {
              const lookup = qrLookupId(qrPayload);
              if (!lookup)
                conflict(
                  'INVALID_QR',
                  'This QR is invalid or has been replaced.',
                );
              const found = await tx.memberQr.findUnique({
                where: { credentialId: lookup },
                select: { userId: true },
              });
              if (!found)
                conflict(
                  'INVALID_QR',
                  'This QR is invalid or has been replaced.',
                );
              reference = found;
            }
            const scanner = await this.actor(tx, actor, reference.userId);
            if (!backfill && !manual) {
              await tx.$queryRaw`SELECT "userId" FROM member_qr WHERE "userId"=${reference.userId} FOR UPDATE`;
              const qr = await tx.memberQr.findUnique({
                where: { userId: reference.userId },
              });
              if (!qr || !qrMatches(qrPayload, qr, qrSigningSecret()))
                conflict(
                  'INVALID_QR',
                  'This QR is invalid or has been replaced.',
                );
            }
            const member = await tx.authUser.findUnique({
              where: { id: reference.userId },
              select: {
                id: true,
                name: true,
                enabled: true,
                role: true,
                profile: { select: { memberNumber: true } },
              },
            });
            if (!member?.enabled || member.role !== 'member')
              conflict('ACCOUNT_DISABLED', 'This account cannot check in.');
            if (!member.profile)
              throw new ServiceUnavailableException(
                'Member profile temporarily unavailable',
              );
            const initial = await tx.meetupSession.findUnique({
              where: { id },
              select: { planId: true },
            });
            if (!initial) throw new NotFoundException();
            await tx.$queryRaw`SELECT id FROM plans WHERE id=${initial.planId} FOR UPDATE`;
            await tx.$queryRaw`SELECT id FROM meetup_sessions WHERE id=${id} FOR UPDATE`;
            const meetup = await tx.meetupSession.findUnique({
              where: { id },
              include: { plan: { select: { id: true, name: true } } },
            });
            if (!meetup) throw new NotFoundException();
            await assertEventAccess(tx, scanner, id);
            const previous = await tx.checkInOperation.findUnique({
              where: {
                actorId_requestId: {
                  actorId: actor.id,
                  requestId: input.requestId,
                },
              },
              include: { attendance: { select: { cancelledAt: true } } },
            });
            if (previous) {
              if (previous.fingerprint !== fingerprint)
                conflict(
                  'IDEMPOTENCY_CONFLICT',
                  'This request ID was already used for a different operation.',
                );
              const result = previous.result as unknown as CheckInResult;
              return {
                ...result,
                replayed: true,
                ...(previous.attendance.cancelledAt
                  ? { outcome: 'CANCELLED' as const }
                  : {}),
              };
            }
            const [{ now }] = await tx.$queryRaw<
              { now: Date }[]
            >`SELECT clock_timestamp() AS now`;
            const day = meetup.meetupDate.toISOString().slice(0, 10);
            const occurredAt = backfill ? new Date(backfill.occurredAt) : now!;
            if (backfill) {
              if (
                day >= yangonToday(now!) ||
                yangonToday(occurredAt) !== day ||
                occurredAt > now!
              )
                conflict(
                  'BACKFILL_DATE_INVALID',
                  'Backfill requires a historical session and matching attendance date in Myanmar time.',
                );
            } else {
              if (!meetup.open)
                conflict('SESSION_CLOSED', 'This session is closed.');
              if (day !== yangonToday(now!))
                conflict(
                  'SESSION_DATE_MISMATCH',
                  'Live check-in is only available on the meetup date.',
                );
            }
            const date = new Date(day + 'T00:00Z');
            const term = await tx.membership.findFirst({
              where: {
                userId: member.id,
                planId: meetup.planId,
                cancelledAt: null,
                startDate: { lte: date },
                endDate: { gte: date },
              },
            });
            if (!term)
              conflict(
                'NO_ELIGIBLE_MEMBERSHIP',
                'No eligible membership for this session.',
              );
            await tx.$queryRaw`SELECT id FROM memberships WHERE id=${term.id} FOR UPDATE`;
            const current = await tx.membership.findUniqueOrThrow({
              where: { id: term.id },
            });
            if (
              current.cancelledAt ||
              current.startDate > date ||
              current.endDate < date
            )
              conflict(
                'NO_ELIGIBLE_MEMBERSHIP',
                'No eligible membership for this session.',
              );
            if (current.programTypeSnapshot) {
              const selected = await tx.enrollmentOccurrence.findUnique({
                where: {
                  membershipId_sessionId: {
                    membershipId: term.id,
                    sessionId: id,
                  },
                },
              });
              if (!selected)
                conflict(
                  'DATE_NOT_ENROLLED',
                  'This date is not selected for this enrollment.',
                );
              const sameDay = await tx.attendance.findFirst({
                where: {
                  membershipId: term.id,
                  attendanceDay: date,
                  cancelledAt: null,
                  sessionId: { not: id },
                },
              });
              if (sameDay)
                conflict(
                  'DAY_ALREADY_USED',
                  'Attendance is already recorded for this day.',
                );
            }
            const old = await tx.attendance.findFirst({
              where: {
                membershipId: term.id,
                sessionId: id,
                cancelledAt: null,
              },
            });
            if (!old && current.usedVisits >= current.totalVisits)
              conflict(
                'VISITS_EXHAUSTED',
                'No visits remain for this membership.',
              );
            if (!old && meetup.trainingEventId) {
              const event = await tx.trainingEvent.findUniqueOrThrow({
                where: { id: meetup.trainingEventId },
              });
              if (
                event.capacity !== null &&
                (await tx.attendance.count({
                  where: { sessionId: id, cancelledAt: null },
                })) >= event.capacity
              )
                conflict(
                  'EVENT_FULL',
                  'This date has reached its attendee capacity.',
                );
            }
            const attendance =
              old ||
              (await tx.attendance.create({
                data: {
                  userId: member.id,
                  planId: meetup.planId,
                  membershipId: term.id,
                  sessionId: id,
                  occurredAt,
                  recordedAt: now!,
                  recordedById: actor.id,
                  method: backfill ? 'backfill' : manual ? 'manual' : 'scan',
                },
              }));
            const balance = await tx.membership.findUniqueOrThrow({
              where: { id: term.id },
            });
            const result: CheckInResult = {
              outcome: old ? 'ALREADY_CHECKED_IN' : 'CHECKED_IN',
              replayed: false,
              attendanceId: attendance.id,
              checkedInAt: attendance.occurredAt.toISOString(),
              member: {
                name: member.name,
                memberNumber: `MOE-${String(member.profile.memberNumber).padStart(6, '0')}`,
              },
              plan: meetup.plan,
              session: { id: meetup.id, name: meetup.name, meetupDate: day },
              membership: {
                id: term.id,
                totalVisits: balance.totalVisits,
                usedVisits: balance.usedVisits,
                remainingVisits: balance.totalVisits - balance.usedVisits,
              },
            };
            await tx.checkInOperation.create({
              data: {
                actorId: actor.id,
                requestId: input.requestId,
                fingerprint,
                attendanceId: attendance.id,
                result: result as unknown as Prisma.InputJsonValue,
              },
            });
            if (!old)
              await audit(
                tx,
                scanner,
                'Attendance',
                attendance.id,
                backfill
                  ? 'attendance.backfilled'
                  : manual
                    ? 'attendance.manual_checked_in'
                    : 'attendance.checked_in',
                backfill
                  ? backfill.reason
                  : manual
                    ? manual.reason
                    : 'Live QR check-in',
                undefined,
                {
                  membershipId: term.id,
                  sessionId: id,
                  occurredAt: attendance.occurredAt.toISOString(),
                  method: attendance.method,
                  usedVisits: balance.usedVisits,
                  remainingVisits: result.membership.remainingVisits,
                },
              );
            return result;
          },
          { maxWait: 5000, timeout: 10000 },
        );
      } catch (error) {
        if (attempt >= 2 || !retryable(error)) throw error;
        await new Promise((resolve) => setTimeout(resolve, 25 * (attempt + 1)));
      }
    }
  }
}
