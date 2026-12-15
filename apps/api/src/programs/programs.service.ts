import { Injectable, Inject, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { assertWrite, audit, type Actor } from '../common/domain/access.js';
import { conflict, yangonToday } from '../common/domain/rules.js';
import type { TrainingInput } from './contracts.js';
import type { Prisma } from '../generated/prisma/client.js';
import { eventScope } from '../common/domain/event-access.js';
const eventInclude = {
  attendanceMode: { select: { name: true } },
  plan: { include: { category: true } },
  occurrences: {
    include: {
      assignments: {
        select: { user: { select: { id: true, name: true, email: true } } },
      },
    },
    orderBy: { meetupDate: 'asc' as const },
  },
} as const;
const json = (value: unknown) =>
  JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
@Injectable()
export class ProgramsService {
  constructor(@Inject(PrismaService) private readonly db: PrismaService) {}
  async categories(q: {
    limit: number;
    cursor?: string;
    search?: string;
    active?: boolean;
  }) {
    const rows = await this.db.client.category.findMany({
      where: {
        ...(q.search
          ? { name: { contains: q.search, mode: 'insensitive' } }
          : {}),
        ...(q.active === undefined ? {} : { active: q.active }),
      },
      orderBy: { id: 'asc' },
      take: q.limit + 1,
      ...(q.cursor ? { cursor: { id: q.cursor }, skip: 1 } : {}),
    });
    return {
      items: rows.slice(0, q.limit),
      nextCursor: rows.length > q.limit ? rows[q.limit - 1]!.id : null,
    };
  }
  async category(
    actor: Actor,
    input: { name: string; description: string },
    id?: string,
    version?: number,
    active?: boolean,
  ) {
    return this.db.client.$transaction(async (tx) => {
      const admin = await assertWrite(tx, actor);
      if (id)
        await tx.$queryRaw`SELECT id FROM categories WHERE id=${id} FOR UPDATE`;
      const before = id
        ? await tx.category.findUnique({ where: { id } })
        : null;
      if (id && !before) throw new NotFoundException();
      if (before && before.version !== version)
        conflict(
          'VERSION_CONFLICT',
          'Category changed. Refresh before editing.',
        );
      const after = id
        ? await tx.category.update({
            where: { id },
            data: {
              ...input,
              ...(active === undefined ? {} : { active }),
              version: { increment: 1 },
              updatedAt: new Date(),
            },
          })
        : await tx.category.create({ data: input });
      await audit(
        tx,
        admin,
        'Category',
        after.id,
        id ? 'category.updated' : 'category.created',
        'Category management',
        before ? json(before) : undefined,
        json(after),
      );
      return after;
    });
  }
  async attendanceTypes(q: {
    limit: number;
    cursor?: string;
    search?: string;
    active?: boolean;
  }) {
    const rows = await this.db.client.attendanceType.findMany({
      where: {
        ...(q.search
          ? { name: { contains: q.search, mode: 'insensitive' } }
          : {}),
        ...(q.active === undefined ? {} : { active: q.active }),
      },
      orderBy: { id: 'asc' },
      take: q.limit + 1,
      ...(q.cursor ? { cursor: { id: q.cursor }, skip: 1 } : {}),
    });
    return {
      items: rows.slice(0, q.limit),
      nextCursor: rows.length > q.limit ? rows[q.limit - 1]!.id : null,
    };
  }
  async attendanceType(
    actor: Actor,
    input: { name: string; description: string; locationKind: string },
    id?: string,
    version?: number,
    active?: boolean,
  ) {
    return this.db.client.$transaction(async (tx) => {
      const admin = await assertWrite(tx, actor);
      if (id)
        await tx.$queryRaw`SELECT id FROM attendance_types WHERE id=${id} FOR UPDATE`;
      const before = id
        ? await tx.attendanceType.findUnique({ where: { id } })
        : null;
      if (id && !before) throw new NotFoundException();
      if (before && before.version !== version)
        conflict(
          'VERSION_CONFLICT',
          'AttendanceType changed. Refresh before editing.',
        );
      const after = id
        ? await tx.attendanceType.update({
            where: { id },
            data: {
              ...input,
              ...(active === undefined ? {} : { active }),
              version: { increment: 1 },
              updatedAt: new Date(),
            },
          })
        : await tx.attendanceType.create({ data: input });
      await audit(
        tx,
        admin,
        'AttendanceType',
        after.id,
        id ? 'attendanceType.updated' : 'attendanceType.created',
        'AttendanceType management',
        before ? json(before) : undefined,
        json(after),
      );
      return after;
    });
  }
  async events(
    actor: Actor,
    q: {
      limit: number;
      cursor?: string;
      search?: string;
      planId?: string;
      eventType?: string;
    },
  ) {
    const rows = await this.db.client.trainingEvent.findMany({
      where: {
        ...(actor.role === 'system_admin'
          ? {}
          : { occurrences: { some: eventScope(actor) } }),
        ...(q.planId ? { planId: q.planId } : {}),
        ...(q.eventType ? { eventType: q.eventType } : {}),
        ...(q.search
          ? { name: { contains: q.search, mode: 'insensitive' } }
          : {}),
      },
      include: eventInclude,
      orderBy: { id: 'asc' },
      take: q.limit + 1,
      ...(q.cursor ? { cursor: { id: q.cursor }, skip: 1 } : {}),
    });
    return {
      items: rows.slice(0, q.limit),
      nextCursor: rows.length > q.limit ? rows[q.limit - 1]!.id : null,
    };
  }
  async createEvent(actor: Actor, input: TrainingInput) {
    return this.db.client.$transaction(
      async (tx) => {
        // Consistent user -> program -> occurrence lock ordering.
        for (const id of [...new Set([actor.id, ...input.staffIds])].sort())
          await tx.$queryRaw`SELECT id FROM moe_auth_user WHERE id=${id} FOR UPDATE`;
        const admin = await assertWrite(tx, actor);
        if (
          admin.role === 'management_admin' &&
          !input.staffIds.includes(admin.id)
        )
          conflict(
            'ASSIGNMENT_REQUIRED',
            'Include yourself in assigned admins.',
          );
        const staff = await tx.authUser.count({
          where: {
            id: { in: input.staffIds },
            role: { in: ['management_admin', 'event_admin'] },
            enabled: true,
          },
        });
        if (staff !== input.staffIds.length)
          conflict('INVALID_STAFF', 'Choose enabled admin accounts.');
        await tx.$queryRaw`SELECT id FROM plans WHERE id=${input.planId} FOR UPDATE`;
        const program = await tx.plan.findUnique({
          where: { id: input.planId },
          include: { category: true },
        });
        if (!program) throw new NotFoundException();
        if (program.version !== input.planVersion)
          conflict('PLAN_CHANGED', 'Program changed. Refresh before saving.');
        if (
          program.archived ||
          program.trashedAt ||
          program.status !== 'Active' ||
          !program.category?.active ||
          (input.categoryId && program.categoryId !== input.categoryId) ||
          !program.attendanceType ||
          !program.eligibleCount
        )
          conflict(
            'PROGRAM_UNAVAILABLE',
            'Choose an active program with an active Program Type, Attendance Type and eligible count configured.',
          );
        const durationHours =
          program.slotUnit === 'hour' ? program.eligibleCount : null;
        const scheduleDays = durationHours === null ? program.eligibleCount : 1;
        if (
          input.dates.length !== scheduleDays ||
          input.dates.some((d) => d.date < yangonToday())
        )
          conflict(
            'INVALID_DATES',
            durationHours === null
              ? 'Provide the required number of distinct dates from today onward.'
              : 'Provide one start date from today onward for the hourly slot.',
          );
        const rates = program.attendanceRates as {
          typeId: string;
          price: string;
        }[];
        if (!input.eventType && rates.length > 1)
          conflict('ATTENDANCE_TYPE_REQUIRED', 'Choose an attendance type.');
        const eventType = input.eventType ?? program.attendanceType!;
        const rate = rates.find((option) => option.typeId === eventType);
        const type = await tx.attendanceType.findUnique({
          where: { id: eventType },
        });
        if (
          !type?.active ||
          (rates.length ? !rate : eventType !== program.attendanceType)
        )
          conflict(
            'ATTENDANCE_TYPE_UNAVAILABLE',
            'Choose an active attendance type for this program.',
          );
        const offline = type.locationKind === 'venue';
        if (
          offline
            ? !input.venue || !!input.meetingLink
            : !input.meetingLink || !!input.venue
        )
          conflict(
            'INVALID_LOCATION',
            'Provide the required location address or meeting link for this program.',
          );
        const baseAddress = offline ? input.venue! : input.meetingLink!;
        if (
          !offline &&
          input.dates.some((d) => d.address && !/^https?:\/\//.test(d.address))
        )
          conflict(
            'INVALID_LOCATION',
            'Online date overrides must be HTTP(S) meeting links.',
          );
        const event = await tx.trainingEvent.create({
          data: {
            name: input.name,
            planId: input.planId,
            eventType,
            price: input.price ?? rate?.price ?? program.price,
            eventTime: input.eventTime,
            durationHours,
            venue: offline ? input.venue : null,
            meetingLink: offline ? null : input.meetingLink,
            capacity: input.capacity,
            status: input.status,
            occurrences: {
              create: input.dates.map((date) => ({
                name: input.name,
                planId: input.planId,
                meetupDate: new Date(`${date.date}T00:00Z`),
                occurrenceAddress: date.address || baseAddress,
                occurrenceTime: date.time || input.eventTime,
                open: input.status === 'Open',
                assignments: {
                  create: input.staffIds.map((userId) => ({ userId })),
                },
              })),
            },
          },
          include: eventInclude,
        });
        await audit(
          tx,
          admin,
          'TrainingEvent',
          event.id,
          'training_event.created',
          input.reason,
          undefined,
          json(event),
        );
        return event;
      },
      { maxWait: 5000, timeout: 15000 },
    );
  }
  async eventState(
    actor: Actor,
    id: string,
    input: {
      version: number;
      status: 'Scheduled' | 'Open' | 'Closed';
      reason: string;
    },
  ) {
    return this.db.client.$transaction(async (tx) => {
      const admin = await assertWrite(tx, actor);
      const ref = await tx.trainingEvent.findUnique({
        where: { id },
        select: { planId: true },
      });
      if (!ref) throw new NotFoundException();
      await tx.$queryRaw`SELECT id FROM plans WHERE id=${ref.planId} FOR UPDATE`;
      await tx.$queryRaw`SELECT id FROM training_events WHERE id=${id} FOR UPDATE`;
      const before = await tx.trainingEvent.findFirst({
        where: {
          id,
          ...(admin.role === 'system_admin'
            ? {}
            : { occurrences: { some: eventScope(admin) } }),
        },
        include: eventInclude,
      });
      if (!before) throw new NotFoundException();
      if (before.version !== input.version)
        conflict(
          'VERSION_CONFLICT',
          'Training event changed. Refresh before saving.',
        );
      // Lock occurrences in stable order before changing all dates atomically.
      for (const o of [...before.occurrences].sort((a, b) =>
        a.id.localeCompare(b.id),
      ))
        await tx.$queryRaw`SELECT id FROM meetup_sessions WHERE id=${o.id} FOR UPDATE`;
      await tx.meetupSession.updateMany({
        where: { trainingEventId: id },
        data: {
          open: input.status === 'Open',
          version: { increment: 1 },
          updatedAt: new Date(),
        },
      });
      const after = await tx.trainingEvent.update({
        where: { id },
        data: {
          status: input.status,
          version: { increment: 1 },
          updatedAt: new Date(),
        },
        include: eventInclude,
      });
      await audit(
        tx,
        admin,
        'TrainingEvent',
        id,
        'training_event.state_changed',
        input.reason,
        json(before),
        json(after),
      );
      return after;
    });
  }
  async replaceAdmins(
    actor: Actor,
    id: string,
    input: { staffIds: string[]; version: number; reason: string },
  ) {
    return this.db.client.$transaction(
      async (tx) => {
        for (const userId of [...new Set([actor.id, ...input.staffIds])].sort())
          await tx.$queryRaw`SELECT id FROM moe_auth_user WHERE id=${userId} FOR UPDATE`;
        const admin = await assertWrite(tx, actor);
        if (
          admin.role === 'management_admin' &&
          !input.staffIds.includes(admin.id)
        )
          conflict(
            'ASSIGNMENT_REQUIRED',
            'Include yourself in assigned admins.',
          );
        if (
          (await tx.authUser.count({
            where: {
              id: { in: input.staffIds },
              role: { in: ['management_admin', 'event_admin'] },
              enabled: true,
            },
          })) !== input.staffIds.length
        )
          conflict('INVALID_STAFF', 'Choose enabled admin accounts.');
        const ref = await tx.trainingEvent.findUnique({
          where: { id },
          select: { planId: true },
        });
        if (!ref) throw new NotFoundException();
        await tx.$queryRaw`SELECT id FROM plans WHERE id=${ref.planId} FOR UPDATE`;
        await tx.$queryRaw`SELECT id FROM training_events WHERE id=${id} FOR UPDATE`;
        const before = await tx.trainingEvent.findFirst({
          where: {
            id,
            ...(admin.role === 'system_admin'
              ? {}
              : { occurrences: { some: eventScope(admin) } }),
          },
          include: eventInclude,
        });
        if (!before) throw new NotFoundException();
        if (before.version !== input.version)
          conflict(
            'VERSION_CONFLICT',
            'Training event changed. Refresh before saving.',
          );
        for (const o of [...before.occurrences].sort((a, b) =>
          a.id.localeCompare(b.id),
        ))
          await tx.$queryRaw`SELECT id FROM meetup_sessions WHERE id=${o.id} FOR UPDATE`;
        const ids = before.occurrences.map((o) => o.id);
        await tx.meetupStaff.deleteMany({ where: { sessionId: { in: ids } } });
        await tx.meetupStaff.createMany({
          data: ids.flatMap((sessionId) =>
            input.staffIds.map((userId) => ({ sessionId, userId })),
          ),
        });
        await tx.meetupSession.updateMany({
          where: { trainingEventId: id },
          data: { version: { increment: 1 }, updatedAt: new Date() },
        });
        const after = await tx.trainingEvent.update({
          where: { id },
          data: { version: { increment: 1 }, updatedAt: new Date() },
          include: eventInclude,
        });
        await audit(
          tx,
          admin,
          'TrainingEvent',
          id,
          'training_event.admins_changed',
          input.reason,
          json(before),
          json(after),
        );
        return after;
      },
      { maxWait: 5000, timeout: 15000 },
    );
  }
  async history(actor: Actor, id: string) {
    if (actor.role !== 'system_admin') throw new NotFoundException();
    if (
      !(await this.db.client.trainingEvent.findUnique({
        where: { id },
        select: { id: true },
      }))
    )
      throw new NotFoundException();
    return {
      items: await this.db.client.domainAudit.findMany({
        where: { entityType: 'TrainingEvent', entityId: id },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: 100,
      }),
    };
  }
}
