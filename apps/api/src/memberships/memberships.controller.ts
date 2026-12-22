import { programFields } from '../programs/contracts.js';
import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Body,
  Query,
  Req,
  UseGuards,
  UseFilters,
  Inject,
  HttpCode,
  Header,
} from '@nestjs/common';
import { z } from 'zod';
import {
  SessionGuard,
  type AuthenticatedRequest,
} from '../auth/session.guard.js';
import { AdminGuard, SuperAdminGuard } from '../auth/roles.guard.js';
import { DomainExceptionFilter } from '../common/domain/errors.js';
import {
  parse,
  pageQuery,
  reason,
  optionalReason,
  version,
  visits,
  dateOnly,
} from '../common/domain/rules.js';
import { MembershipsService } from './memberships.service.js';
const period = {
  startDate: dateOnly,
  endDate: dateOnly,
  reason: optionalReason,
};
const enrollmentFields = {
  occurrenceIds: z
    .array(z.string().min(1).max(128))
    .max(99)
    .refine((v) => new Set(v).size === v.length)
    .optional(),
  bonus: z.boolean().default(false),
  pricePaid: programFields.price.optional(),
  priceChangeReason: reason.optional(),
  eventId: z.string().min(1).max(128).optional(),
  attendanceType: programFields.attendanceType.optional(),
  paymentProofId: z.string().uuid().optional(),
  paymentMethod: z
    .enum(['Cash', 'Card', 'Transfer', 'Bank Transfer', 'Other'])
    .optional(),
  paymentReference: z.string().trim().max(300).optional(),
  notes: z.string().trim().max(500).optional(),
};
const id = z.string().min(1).max(128);
@Controller(['admin/memberships', 'admin/enrollments'])
@UseGuards(SessionGuard, AdminGuard)
@UseFilters(DomainExceptionFilter)
export class MembershipsController {
  constructor(
    @Inject(MembershipsService) private readonly service: MembershipsService,
  ) {}
  @Get() @Header('Cache-Control', 'no-store') list(
    @Req() req: AuthenticatedRequest,
    @Query() query: unknown,
  ) {
    return this.service.list(
      parse(
        pageQuery
          .extend({
            planId: id.optional(),
            userId: id.optional(),
            status: z
              .enum(['Cancelled', 'Completed', 'Expired', 'Upcoming', 'Active'])
              .optional(),
          })
          .strict(),
        query,
      ),
      undefined,
      req.actor,
    );
  }
  @Get(':id') @Header('Cache-Control', 'no-store') get(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
  ) {
    return this.service.get(id, undefined, req.actor);
  }
  @Get(':id/audit')
  @UseGuards(SuperAdminGuard)
  @Header('Cache-Control', 'no-store')
  history(@Param('id') id: string) {
    return this.service.history(id);
  }
  @Post() @HttpCode(200) assign(
    @Req() req: AuthenticatedRequest,
    @Body() body: unknown,
  ) {
    if (req.path.includes('/enrollments'))
      parse(
        z
          .object({
            eventId: z.string().min(1),
            endDate: dateOnly,
            bonus: z.boolean().optional(),
            paymentMethod: z
              .enum(['Cash', 'Bank Transfer', 'Card', 'Other'])
              .optional(),
          })
          .passthrough()
          .refine((value) => value.bonus || value.paymentMethod, {
            path: ['paymentMethod'],
          }),
        body,
      );
    return this.service.assign(req.actor, {
      ...parse(
        z
          .object({
            ...period,
            ...enrollmentFields,
            startDate: dateOnly.optional(),
            endDate: dateOnly.optional(),
            totalVisits: visits.optional(),
            userId: id,
            planId: id,
            planVersion: version,
          })
          .strict(),
        body,
      ),
      requireConfigured: req.path.includes('/enrollments'),
    });
  }
  @Patch(':id') update(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    return this.service.update(
      req.actor,
      id,
      parse(
        z.object({ ...period, totalVisits: visits, version }).strict(),
        body,
      ),
    );
  }
  @Post(':id/renew') @HttpCode(200) renew(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    if (req.path.includes('/enrollments'))
      parse(
        z
          .object({
            eventId: z.string().min(1),
            endDate: dateOnly,
            bonus: z.boolean().optional(),
            paymentMethod: z
              .enum(['Cash', 'Bank Transfer', 'Card', 'Other'])
              .optional(),
          })
          .passthrough()
          .refine((value) => value.bonus || value.paymentMethod, {
            path: ['paymentMethod'],
          }),
        body,
      );
    return this.service.renew(req.actor, id, {
      ...parse(
        z
          .object({
            ...period,
            ...enrollmentFields,
            startDate: dateOnly.optional(),
            endDate: dateOnly.optional(),
            totalVisits: visits.optional(),
            planVersion: version,
          })
          .strict(),
        body,
      ),
      requireConfigured: req.path.includes('/enrollments'),
    });
  }
  @Post(':id/cancel') @HttpCode(200) cancel(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    return this.service.cancel(
      req.actor,
      id,
      parse(z.object({ version, reason: optionalReason }).strict(), body),
    );
  }
}
@Controller(['members/me/memberships', 'members/me/enrollments'])
@UseGuards(SessionGuard)
@UseFilters(DomainExceptionFilter)
export class MyMembershipsController {
  constructor(
    @Inject(MembershipsService) private readonly service: MembershipsService,
  ) {}
  @Get() @Header('Cache-Control', 'no-store') list(
    @Req() req: AuthenticatedRequest,
    @Query() query: unknown,
  ) {
    return this.service.list(
      parse(pageQuery.omit({ search: true }).strict(), query),
      req.actor.id,
    );
  }
  @Get(':id') @Header('Cache-Control', 'no-store') get(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
  ) {
    return this.service.get(id, req.actor.id);
  }
}
