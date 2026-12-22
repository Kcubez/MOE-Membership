import {
  Controller,
  Get,
  Post,
  Patch,
  Put,
  Body,
  Param,
  Query,
  Req,
  UseGuards,
  UseFilters,
  Inject,
  Header,
  HttpCode,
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
  version,
  optionalReason,
} from '../common/domain/rules.js';
import { categoryInput, trainingInput } from './contracts.js';
import { ProgramsService } from './programs.service.js';
@Controller('admin/categories')
@UseGuards(SessionGuard, AdminGuard)
@UseFilters(DomainExceptionFilter)
export class CategoriesController {
  constructor(
    @Inject(ProgramsService) private readonly service: ProgramsService,
  ) {}
  @Get() @Header('Cache-Control', 'no-store') list(@Query() q: unknown) {
    return this.service.categories(
      parse(
        pageQuery
          .extend({
            active: z
              .enum(['true', 'false'])
              .optional()
              .transform((v) => (v === undefined ? undefined : v === 'true')),
          })
          .strict(),
        q,
      ),
    );
  }
  @Post() @HttpCode(200) create(
    @Req() req: AuthenticatedRequest,
    @Body() body: unknown,
  ) {
    return this.service.category(req.actor, parse(categoryInput, body));
  }
  @Patch(':id') update(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    const v = parse(
      categoryInput.extend({ version, active: z.boolean() }).strict(),
      body,
    );
    return this.service.category(req.actor, v, id, v.version, v.active);
  }
}
const attendanceTypeInput = categoryInput.extend({
  locationKind: z.enum(['venue', 'link']),
});
@Controller('admin/attendance-types')
@UseGuards(SessionGuard, AdminGuard)
@UseFilters(DomainExceptionFilter)
export class AttendanceTypesController {
  constructor(
    @Inject(ProgramsService) private readonly service: ProgramsService,
  ) {}
  @Get() @Header('Cache-Control', 'no-store') list(@Query() q: unknown) {
    return this.service.attendanceTypes(
      parse(
        pageQuery
          .extend({
            active: z
              .enum(['true', 'false'])
              .optional()
              .transform((v) => (v === undefined ? undefined : v === 'true')),
          })
          .strict(),
        q,
      ),
    );
  }
  @Post() @UseGuards(SuperAdminGuard) @HttpCode(200) create(
    @Req() req: AuthenticatedRequest,
    @Body() body: unknown,
  ) {
    return this.service.attendanceType(
      req.actor,
      parse(attendanceTypeInput, body),
    );
  }
  @Patch(':id') @UseGuards(SuperAdminGuard) update(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    const v = parse(
      attendanceTypeInput.extend({ version, active: z.boolean() }).strict(),
      body,
    );
    return this.service.attendanceType(req.actor, v, id, v.version, v.active);
  }
}
@Controller('admin/training-events')
@UseGuards(SessionGuard, AdminGuard)
@UseFilters(DomainExceptionFilter)
export class TrainingEventsController {
  constructor(
    @Inject(ProgramsService) private readonly service: ProgramsService,
  ) {}
  @Get() @Header('Cache-Control', 'no-store') list(
    @Req() req: AuthenticatedRequest,
    @Query() q: unknown,
  ) {
    return this.service.events(
      req.actor,
      parse(
        pageQuery
          .extend({
            planId: z.string().min(1).optional(),
            eventType: z.string().min(1).max(128).optional(),
          })
          .strict(),
        q,
      ),
    );
  }
  @Post() @HttpCode(200) create(
    @Req() req: AuthenticatedRequest,
    @Body() body: unknown,
  ) {
    return this.service.createEvent(req.actor, parse(trainingInput, body));
  }
  @Patch(':id/state') state(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    return this.service.eventState(
      req.actor,
      id,
      parse(
        z
          .object({
            version,
            status: z.enum(['Scheduled', 'Open', 'Closed']),
            reason: optionalReason,
          })
          .strict(),
        body,
      ),
    );
  }
  @Put(':id/admins') admins(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    return this.service.replaceAdmins(
      req.actor,
      id,
      parse(
        z
          .object({
            staffIds: z
              .array(z.string().min(1).max(128))
              .min(1)
              .max(100)
              .refine((v) => new Set(v).size === v.length),
            version,
            reason: optionalReason,
          })
          .strict(),
        body,
      ),
    );
  }
  @Get(':id/audit')
  @UseGuards(SuperAdminGuard)
  @Header('Cache-Control', 'no-store')
  history(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.service.history(req.actor, id);
  }
}
