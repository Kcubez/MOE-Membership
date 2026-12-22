import { Injectable, Inject, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { assertWrite, audit, type Actor } from '../common/domain/access.js';
import { conflict, yangonToday } from '../common/domain/rules.js';
import type { TrainingInput } from './contracts.js';
import type { Prisma } from '../generated/prisma/client.js';
import { eventScope } from '../common/domain/event-access.js';
const eventInclude = {
  attendanceRates: {
    include: { type: { select: { name: true, locationKind: true } } },
  },
  attendanceMode: { select: { name: true } },
  plan: { include: { category: true } },
  occurrences: {
    include: {
      locations: {
        include: { type: { select: { name: true, locationKind: true } } },
      },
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
        ...(q.eventType
          ? { attendanceRates: { some: { typeId: q.eventType } } }
          : {}),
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
        if (
          input.attendanceRates &&
          (input.price !== undefined || input.eventType)
        )
          conflict(
            'INVALID_RATES',
            'Use attendance rates without a separate event price or type.',
          );
        if (!input.attendanceRates && !input.eventType && rates.length > 1)
          conflict('ATTENDANCE_TYPE_REQUIRED', 'Choose an attendance type.');
        const primary = input.eventType ?? program.attendanceType!;
        const selected = input.attendanceRates ?? [
          {
            typeId: primary,
            price:
              input.price ??
              rates.find((r) => r.typeId === primary)?.price ??
              program.price.toString(),
          },
        ];
        const modes = await tx.attendanceType.findMany({
          where: { active: true, id: { in: selected.map((r) => r.typeId) } },
        });
        if (
          modes.length !== selected.length ||
          selected.some((r) =>
            rates.length
              ? !rates.some((p) => p.typeId === r.typeId)
              : r.typeId !== program.attendanceType,
          )
        )
          conflict(
            'ATTENDANCE_TYPE_UNAVAILABLE',
            'Choose active attendance types offered by this program.',
          );
        const offline = modes.some((m) => m.locationKind === 'venue');
        const online = modes.some((m) => m.locationKind === 'link');
        const modeMap = new Map(modes.map((m) => [m.id, m]));
        if ((!offline && input.venue) || (!online && input.meetingLink))
          conflict(
            'INVALID_LOCATION',
            'Provide a venue for in-person attendance and a meeting link for remote attendance.',
          );
        const resolvedRates = selected.map((r) => {
          const mode = modeMap.get(r.typeId)!;
          const isVenue = mode.locationKind === 'venue';
          const loc =
            ('location' in r ? r.location : undefined) ??
            (isVenue ? input.venue : input.meetingLink);
          if (
            !loc ||
            (isVenue
              ? loc.length > 300
              : !/^https?:\/\//.test(loc) || loc.length > 2000)
          )
            conflict(
              'INVALID_LOCATION',
              'Provide a venue for in-person attendance and a meeting link for remote attendance.',
            );
          return { typeId: r.typeId, price: r.price, location: loc };
        });
        if (
          input.dates.some((d) => {
            if (
              (!online && d.meetingLink) ||
              (!offline && d.address && !/^https?:\/\//.test(d.address)) ||
              (offline && (d.address?.length ?? 0) > 300)
            )
              return true;
            if (d.locations) {
              for (const [typeId, value] of Object.entries(d.locations)) {
                const mode = modeMap.get(typeId);
                if (!mode) return true;
                if (
                  mode.locationKind === 'venue'
                    ? value.length > 300
                    : !/^https?:\/\//.test(value) || value.length > 2000
                )
                  return true;
              }
            }
            return false;
          })
        )
          conflict(
            'INVALID_LOCATION',
            'Provide a venue for in-person attendance and a meeting link for remote attendance.',
          );
        const eventVenue =
          resolvedRates.find(
            (r) => modeMap.get(r.typeId)!.locationKind === 'venue',
          )?.location ?? null;
        const eventMeetingLink =
          resolvedRates.find(
            (r) => modeMap.get(r.typeId)!.locationKind === 'link',
          )?.location ?? null;
        function checkTime(start: string, end?: string) {
          if (!end && !input.attendanceRates) return;
          const expected =
            String(
              (Number(start.slice(0, 2)) + (durationHours ?? 0)) % 24,
            ).padStart(2, '0') + start.slice(2);
          if (!end || (durationHours ? end !== expected : end <= start))
            conflict(
              'INVALID_TIME',
              'Check the end time against the start time and program duration.',
            );
        }
        checkTime(input.eventTime, input.endTime);
        for (const d of input.dates)
          checkTime(d.time ?? input.eventTime, d.endTime ?? input.endTime);
        const event = await tx.trainingEvent.create({
          data: {
            name: input.name,
            planId: input.planId,
            eventType: resolvedRates[0]!.typeId,
            price: resolvedRates[0]!.price,
            attendanceRates: { create: resolvedRates },
            endTime: input.endTime,
            eventTime: input.eventTime,
            durationHours,
            venue: eventVenue,
            meetingLink: eventMeetingLink,
            capacity: input.capacity,
            status: input.status,
            occurrences: {
              create: input.dates.map((date) => {
                const occLocations = resolvedRates.map((r) => {
                  const isVenue =
                    modeMap.get(r.typeId)!.locationKind === 'venue';
                  const override =
                    date.locations?.[r.typeId] ??
                    (isVenue
                      ? date.address
                      : date.meetingLink ||
                        (!offline ? date.address : undefined));
                  return { typeId: r.typeId, location: override || r.location };
                });
                const firstVenueLoc = occLocations.find(
                  (l) => modeMap.get(l.typeId)!.locationKind === 'venue',
                )?.location;
                const firstLinkLoc = occLocations.find(
                  (l) => modeMap.get(l.typeId)!.locationKind === 'link',
                )?.location;
                return {
                  name: input.name,
                  planId: input.planId,
                  meetupDate: new Date(`${date.date}T00:00Z`),
                  occurrenceAddress:
                    firstVenueLoc ||
                    date.address ||
                    eventVenue ||
                    firstLinkLoc ||
                    eventMeetingLink,
                  occurrenceLink: online
                    ? firstLinkLoc || eventMeetingLink
                    : null,
                  occurrenceEndTime: date.endTime ?? input.endTime,
                  occurrenceTime: date.time || input.eventTime,
                  open: input.status === 'Open',
                  locations: { create: occLocations },
                  assignments: {
                    create: input.staffIds.map((userId) => ({ userId })),
                  },
                };
              }),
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
