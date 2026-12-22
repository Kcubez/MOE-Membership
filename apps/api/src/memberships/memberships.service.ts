import { eventScope } from '../common/domain/event-access.js';
import {
  Injectable,
  Inject,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import type { Membership, Prisma } from '../generated/prisma/client.js';
import { assertWrite, audit, type Actor } from '../common/domain/access.js';
import {
  dates,
  conflict,
  membershipStatus,
  yangonToday,
} from '../common/domain/rules.js';
const include = {
  user: {
    select: {
      id: true,
      name: true,
      phone: true,
      profile: { select: { memberNumber: true } },
    },
  },
  plan: { include: { category: true } },
  occurrences: {
    include: {
      session: {
        select: {
          id: true,
          name: true,
          meetupDate: true,
          occurrenceTime: true,
          occurrenceEndTime: true,
          occurrenceAddress: true,
          occurrenceLink: true,
          locations: { select: { typeId: true, location: true } },
          trainingEvent: {
            select: {
              durationHours: true,
              venue: true,
              meetingLink: true,
              attendanceRates: { select: { typeId: true, location: true } },
            },
          },
        },
      },
    },
  },
} as const;
function includeFor(actor?: Pick<Actor, 'id' | 'role'>) {
  return {
    ...include,
    occurrences: {
      ...include.occurrences,
      ...(actor?.role === 'management_admin'
        ? { where: { session: eventScope(actor) } }
        : {}),
    },
  };
}
type Item = Prisma.MembershipGetPayload<{ include: typeof include }>;
function view(item: Item, internal = true) {
  return {
    ...item,
    ...(!internal
      ? {
          notes: undefined,
          paymentMethod: undefined,
          paymentReference: undefined,
          pricePaid: undefined,
          paymentProofId: undefined,
        }
      : {}),
    occurrenceIds: item.occurrences.map((o) => o.sessionId),
    attendanceDates: item.occurrences.map((o) => ({
      id: o.sessionId,
      name: o.session.name,
      startTime: o.session.occurrenceTime,
      endTime: o.session.occurrenceEndTime,
      durationHours: o.session.trainingEvent?.durationHours ?? null,
      location:
        o.session.locations.find((l) => l.typeId === item.attendanceType)
          ?.location ??
        o.session.trainingEvent?.attendanceRates.find(
          (r) => r.typeId === item.attendanceType,
        )?.location ??
        o.session.occurrenceLink ??
        o.session.occurrenceAddress ??
        o.session.trainingEvent?.meetingLink ??
        o.session.trainingEvent?.venue ??
        null,
      date: o.session.meetupDate.toISOString().slice(0, 10),
    })),
    startDate: item.startDate.toISOString().slice(0, 10),
    endDate: item.endDate.toISOString().slice(0, 10),
    status: membershipStatus(item),
    remainingVisits: item.totalVisits - item.usedVisits,
  };
}
function snapshot(item: Membership) {
  return {
    userId: item.userId,
    planId: item.planId,
    startDate: item.startDate.toISOString().slice(0, 10),
    endDate: item.endDate.toISOString().slice(0, 10),
    totalVisits: item.totalVisits,
    usedVisits: item.usedVisits,
    version: item.version,
    cancelledAt: item.cancelledAt?.toISOString() || null,
    cancellationReason: item.cancellationReason,
    renewedFromId: item.renewedFromId,
    programTypeSnapshot: item.programTypeSnapshot,
    bonus: item.bonus,
    pricePaid: item.pricePaid?.toString() ?? null,
    paymentMethod: item.paymentMethod,
    paymentReference: item.paymentReference,
    notes: item.notes,
    eventId: item.eventId,
    attendanceType: item.attendanceType,
    paymentProofId: item.paymentProofId,
  };
}
export type AssignInput = {
  userId: string;
  planId: string;
  planVersion: number;
  totalVisits?: number;
  startDate?: string;
  endDate?: string;
  eventId?: string;
  attendanceType?: string;
  paymentProofId?: string;
  occurrenceIds?: string[];
  bonus?: boolean;
  pricePaid?: string;
  priceChangeReason?: string;
  paymentMethod?: string;
  paymentReference?: string;
  notes?: string;
  reason: string;
  requireConfigured?: boolean;
};
@Injectable()
export class MembershipsService {
  constructor(@Inject(PrismaService) private readonly db: PrismaService) {}
  private statusWhere(status?: string): Prisma.MembershipWhereInput {
    const today = new Date(`${yangonToday()}T00:00:00.000Z`);
    const total = this.db.client.membership.fields.totalVisits;
    if (!status) return {};
    if (status === 'Cancelled') return { cancelledAt: { not: null } };
    if (status === 'Completed')
      return { cancelledAt: null, usedVisits: { gte: total } };
    const available = { cancelledAt: null, usedVisits: { lt: total } };
    return status === 'Expired'
      ? { ...available, endDate: { lt: today } }
      : status === 'Upcoming'
        ? { ...available, startDate: { gt: today } }
        : { ...available, startDate: { lte: today }, endDate: { gte: today } };
  }
  async list(
    query: {
      limit: number;
      cursor?: string;
      search?: string;
      planId?: string;
      userId?: string;
      status?: string;
    },
    owner?: string,
    operator?: Actor,
  ) {
    const items = await this.db.client.membership.findMany({
      where: {
        ...this.statusWhere(query.status),
        ...(owner || query.userId ? { userId: owner || query.userId } : {}),
        ...(query.planId ? { planId: query.planId } : {}),
        ...(query.search
          ? {
              OR: [
                {
                  user: {
                    name: {
                      contains: query.search,
                      mode: 'insensitive' as const,
                    },
                  },
                },
                { user: { phone: { contains: query.search } } },
                {
                  plan: {
                    name: {
                      contains: query.search,
                      mode: 'insensitive' as const,
                    },
                  },
                },
              ],
            }
          : {}),
      },
      include: includeFor(operator),
      orderBy: { id: 'asc' },
      take: query.limit + 1,
      ...(query.cursor ? { cursor: { id: query.cursor }, skip: 1 } : {}),
    });
    const more = items.length > query.limit;
    return {
      items: items.slice(0, query.limit).map((item) => view(item, !owner)),
      nextCursor: more ? items[query.limit - 1]!.id : null,
    };
  }
  async get(id: string, owner?: string, operator?: Actor) {
    const item = await this.db.client.membership.findFirst({
      where: { id, ...(owner ? { userId: owner } : {}) },
      include: includeFor(operator),
    });
    if (!item) throw new NotFoundException();
    return view(item, !owner);
  }
  async assign(actor: Actor, input: AssignInput, renewedFromId?: string) {
    return this.db.client.$transaction(
      async (tx) => {
        const admin = await assertWrite(tx, actor, input.userId);
        await tx.$queryRaw`SELECT id FROM plans WHERE id=${input.planId} FOR UPDATE`;
        const plan = await tx.plan.findUnique({
          where: { id: input.planId },
          include: { category: true },
        });
        const user = await tx.authUser.findUnique({
          where: { id: input.userId },
        });
        if (!plan || !user) throw new NotFoundException();
        if (user.role !== 'member')
          conflict(
            'INVALID_MEMBER_ROLE',
            'Memberships can only be assigned or renewed for member accounts.',
          );
        if (!user.enabled)
          conflict(
            'INVALID_STATE',
            'Cannot assign a membership to a disabled account.',
          );
        if (
          plan.archived ||
          plan.trashedAt ||
          plan.status !== 'Active' ||
          (plan.categoryId && !plan.category?.active)
        )
          conflict(
            'PLAN_ARCHIVED',
            'This plan is archived. Choose an available plan.',
          );
        if (plan.version !== input.planVersion)
          conflict(
            'PLAN_CHANGED',
            'The program changed. Refresh and review it before purchasing.',
          );
        const configured = plan.eligibleCount !== null;
        if (input.requireConfigured && !configured)
          conflict(
            'PROGRAM_NOT_CONFIGURED',
            'Configure the program category and eligible count before enrollment.',
          );
        if (
          !configured &&
          (!input.startDate || !input.endDate || !input.totalVisits)
        )
          throw new BadRequestException(
            'Legacy memberships require dates and visits.',
          );
        const ids = input.occurrenceIds || [];
        let selected: { id: string; meetupDate: Date }[] = [];
        let eventId = input.eventId;
        let eventPrice = plan.price;
        let attendanceType: string | null = null;
        let allowance = plan.eligibleCount;
        if (configured) {
          // Infer the parent only for existing clients explicitly sending occurrence IDs.
          if (!eventId && !input.requireConfigured && ids.length) {
            const parents = await tx.meetupSession.findMany({
              where: { id: { in: ids }, planId: plan.id, ...eventScope(admin) },
              select: { trainingEventId: true },
            });
            const parentIds = [
              ...new Set(parents.map((o) => o.trainingEventId)),
            ];
            if (parents.length === ids.length && parentIds.length === 1)
              eventId = parentIds[0] || undefined;
          }
          if (!eventId)
            conflict('EVENT_REQUIRED', 'Select an event for this program.');
          const event = await tx.trainingEvent.findFirst({
            where: {
              id: eventId,
              planId: plan.id,
              ...(admin.role === 'system_admin'
                ? {}
                : { occurrences: { some: eventScope(admin) } }),
            },
            include: {
              attendanceRates: {
                include: { type: { select: { active: true } } },
              },
              occurrences: {
                select: { id: true, meetupDate: true },
                orderBy: { meetupDate: 'asc' },
              },
            },
          });
          if (!event)
            conflict(
              'INVALID_EVENT',
              'Choose an assigned event of the selected program.',
            );
          allowance = event.durationHours === null ? plan.eligibleCount : 1;
          if (
            input.totalVisits !== undefined &&
            input.totalVisits !== allowance
          )
            conflict(
              'PROGRAM_ALLOWANCE_FIXED',
              'Attendance allowance is defined by the event schedule.',
            );
          const rates = plan.attendanceRates as { typeId: string }[];
          const chosen = input.attendanceType
            ? event.attendanceRates.find(
                (r) => r.typeId === input.attendanceType,
              )
            : event.attendanceRates.length === 1
              ? event.attendanceRates[0]
              : undefined;
          if (
            !chosen?.type.active ||
            (rates.length && !rates.some((r) => r.typeId === chosen.typeId))
          )
            conflict(
              'ATTENDANCE_TYPE_UNAVAILABLE',
              'Select an active attendance type offered by this event and program.',
            );
          attendanceType = chosen.typeId;
          eventPrice = chosen.price;
          selected = ids.length
            ? event.occurrences.filter((o) => ids.includes(o.id))
            : event.occurrences;
          if (
            !selected.length ||
            (ids.length && selected.length !== ids.length) ||
            selected.length > allowance! ||
            new Set(
              selected.map((o) => o.meetupDate.toISOString().slice(0, 10)),
            ).size !== selected.length
          )
            conflict(
              'INVALID_DATES',
              'Choose only distinct dates belonging to the selected event, within the program allowance.',
            );
          if (!input.bonus && input.paymentMethod === 'Bank Transfer') {
            if (!input.paymentProofId)
              conflict(
                'PAYMENT_PROOF_REQUIRED',
                'Upload the bank transfer screenshot.',
              );
            await tx.$queryRaw`SELECT id FROM payment_proofs WHERE id=${input.paymentProofId} FOR UPDATE`;
            const proof = await tx.paymentProof.findFirst({
              where: {
                id: input.paymentProofId,
                uploaderId: admin.id,
                membership: null,
              },
              select: { id: true },
            });
            if (!proof)
              conflict(
                'INVALID_PAYMENT_PROOF',
                'Upload your own unused payment screenshot.',
              );
          } else if (!input.bonus && input.paymentProofId)
            conflict(
              'INVALID_PAYMENT_PROOF',
              'Screenshots are only attached to Bank Transfer payments.',
            );
          const active = await tx.membership.findFirst({
            where: {
              userId: input.userId,
              planId: input.planId,
              cancelledAt: null,
              startDate: { lte: new Date(yangonToday() + 'T00:00Z') },
              endDate: { gte: new Date(yangonToday() + 'T00:00Z') },
              usedVisits: { lt: tx.membership.fields.totalVisits },
            },
          });
          if (active && active.id !== renewedFromId)
            conflict(
              'ACTIVE_ENROLLMENT_EXISTS',
              'This member already has an active enrollment for this program.',
            );
        }
        const start =
          input.startDate ||
          (input.requireConfigured
            ? yangonToday()
            : selected[0]?.meetupDate.toISOString().slice(0, 10));
        const end =
          input.endDate ||
          selected.at(-1)?.meetupDate.toISOString().slice(0, 10);
        if (!start || !end)
          conflict('DATES_REQUIRED', 'Enter validity start and end dates.');
        const period = dates(start, end);
        if (
          selected.some(
            (o) =>
              o.meetupDate < period.startDate || o.meetupDate > period.endDate,
          )
        )
          conflict(
            'DATES_OUTSIDE_VALIDITY',
            'Validity must include the selected attendance dates.',
          );
        const total = configured ? allowance : input.totalVisits;
        if (!total)
          conflict(
            'PROGRAM_NOT_CONFIGURED',
            'Configure the program allowance first.',
          );
        if (renewedFromId) {
          await tx.$queryRaw`SELECT id FROM memberships WHERE id=${renewedFromId} FOR UPDATE`;
          const original = await tx.membership.findUnique({
            where: { id: renewedFromId },
          });
          if (
            !original ||
            original.userId !== input.userId ||
            original.planId !== input.planId
          )
            throw new NotFoundException();
        }
        const pricePaid = input.bonus ? '0' : (input.pricePaid ?? eventPrice);
        const priceChanged = !eventPrice.equals(pricePaid);
        const priceChangeReason = input.priceChangeReason?.trim();
        if (priceChanged && !input.bonus && !priceChangeReason)
          conflict(
            'PRICE_CHANGE_REASON_REQUIRED',
            'Enter a reason for changing the enrollment price.',
          );
        const item = await tx.membership.create({
          data: {
            userId: input.userId,
            planId: input.planId,
            ...period,
            totalVisits: total,
            programTypeSnapshot: configured ? plan.programType : null,
            eventId: configured ? eventId : null,
            attendanceType,
            bonus: input.bonus ?? false,
            pricePaid,
            paymentProofId: input.bonus ? null : input.paymentProofId,
            paymentMethod: input.bonus ? null : input.paymentMethod,
            paymentReference: input.bonus ? null : input.paymentReference,
            notes: input.notes ?? '',
            occurrences: { create: selected.map((o) => ({ sessionId: o.id })) },
            renewedFromId: renewedFromId || null,
          },
          include: includeFor(actor),
        });
        await audit(
          tx,
          admin,
          'Membership',
          item.id,
          renewedFromId ? 'membership.renewed' : 'membership.assigned',
          input.reason,
          undefined,
          {
            ...snapshot(item),
            ...(priceChanged ? { originalPrice: eventPrice.toString() } : {}),
            ...(priceChangeReason ? { priceChangeReason } : {}),
          },
        );
        return view(item);
      },
      { maxWait: 5000, timeout: 15000 },
    );
  }
  async renew(
    actor: Actor,
    id: string,
    input: {
      startDate?: string;
      endDate?: string;
      planVersion: number;
      totalVisits?: number;
      requireConfigured?: boolean;
      eventId?: string;
      attendanceType?: string;
      paymentProofId?: string;
      occurrenceIds?: string[];
      bonus?: boolean;
      pricePaid?: string;
      priceChangeReason?: string;
      paymentMethod?: string;
      paymentReference?: string;
      notes?: string;
      reason: string;
    },
  ) {
    const original = await this.db.client.membership.findUnique({
      where: { id },
      select: { userId: true, planId: true },
    });
    if (!original) throw new NotFoundException();
    return this.assign(actor, { ...input, ...original }, id);
  }
  async update(
    actor: Actor,
    id: string,
    input: {
      startDate: string;
      endDate: string;
      totalVisits: number;
      version: number;
      reason: string;
    },
  ) {
    const period = dates(input.startDate, input.endDate);
    const reference = await this.db.client.membership.findUnique({
      where: { id },
      select: { userId: true, planId: true },
    });
    if (!reference) throw new NotFoundException();
    return this.db.client.$transaction(
      async (tx) => {
        const admin = await assertWrite(tx, actor, reference.userId);
        await tx.$queryRaw`SELECT id FROM plans WHERE id=${reference.planId} FOR UPDATE`;
        await tx.$queryRaw`SELECT id FROM memberships WHERE id=${id} FOR UPDATE`;
        const before = await tx.membership.findUnique({ where: { id } });
        if (!before) throw new NotFoundException();
        if (before.cancelledAt)
          conflict(
            'INVALID_STATE',
            'Cancelled memberships cannot be edited. Create a replacement.',
          );
        if (before.version !== input.version)
          conflict(
            'VERSION_CONFLICT',
            'This membership changed. Refresh before editing.',
          );
        if (
          before.programTypeSnapshot &&
          input.totalVisits !== before.totalVisits
        )
          conflict(
            'PROGRAM_ALLOWANCE_FIXED',
            'Enrollment allowance cannot be changed.',
          );
        const selectedOutside = await tx.enrollmentOccurrence.count({
          where: {
            membershipId: id,
            session: {
              OR: [
                { meetupDate: { lt: period.startDate } },
                { meetupDate: { gt: period.endDate } },
              ],
            },
          },
        });
        if (selectedOutside)
          conflict(
            'DATES_OUTSIDE_VALIDITY',
            'Validity must include the selected attendance dates.',
          );
        if (input.totalVisits < before.usedVisits)
          conflict(
            'QUOTA_BELOW_USED',
            'Total visits cannot be less than visits already used.',
          );
        const outside = await tx.attendance.count({
          where: {
            membershipId: id,
            cancelledAt: null,
            session: {
              OR: [
                { meetupDate: { lt: period.startDate } },
                { meetupDate: { gt: period.endDate } },
              ],
            },
          },
        });
        if (outside)
          conflict(
            'ATTENDANCE_OUTSIDE_PERIOD',
            'The period cannot exclude existing attendance.',
          );
        const after = await tx.membership.update({
          where: { id },
          data: {
            ...period,
            totalVisits: input.totalVisits,
            version: { increment: 1 },
            updatedAt: new Date(),
          },
          include: includeFor(actor),
        });
        await audit(
          tx,
          admin,
          'Membership',
          id,
          'membership.updated',
          input.reason,
          snapshot(before),
          snapshot(after),
        );
        return view(after);
      },
      { maxWait: 5000, timeout: 15000 },
    );
  }
  async cancel(
    actor: Actor,
    id: string,
    input: { version: number; reason: string },
  ) {
    const reference = await this.db.client.membership.findUnique({
      where: { id },
      select: { userId: true, planId: true },
    });
    if (!reference) throw new NotFoundException();
    return this.db.client.$transaction(
      async (tx) => {
        const admin = await assertWrite(tx, actor, reference.userId);
        await tx.$queryRaw`SELECT id FROM plans WHERE id=${reference.planId} FOR UPDATE`;
        await tx.$queryRaw`SELECT id FROM memberships WHERE id=${id} FOR UPDATE`;
        const before = await tx.membership.findUnique({
          where: { id },
          include: includeFor(actor),
        });
        if (!before) throw new NotFoundException();
        if (before.cancelledAt) return view(before);
        if (before.version !== input.version)
          conflict(
            'VERSION_CONFLICT',
            'This membership changed. Refresh before cancelling.',
          );
        const after = await tx.membership.update({
          where: { id },
          data: {
            cancelledAt: new Date(),
            cancellationReason: input.reason.trim() || 'Cancelled by admin',
            version: { increment: 1 },
            updatedAt: new Date(),
          },
          include: includeFor(actor),
        });
        await audit(
          tx,
          admin,
          'Membership',
          id,
          'membership.cancelled',
          input.reason,
          snapshot(before),
          snapshot(after),
        );
        return view(after);
      },
      { maxWait: 5000, timeout: 15000 },
    );
  }
  async history(id: string) {
    await this.get(id);
    return {
      items: await this.db.client.domainAudit.findMany({
        where: { entityType: 'Membership', entityId: id },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: 100,
      }),
    };
  }
}
