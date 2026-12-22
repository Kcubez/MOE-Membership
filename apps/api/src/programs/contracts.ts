import { z } from 'zod';
import { dateOnly, optionalReason, version } from '../common/domain/rules.js';
export const attendanceType = z.string().min(1).max(128);
export const clockTime = z.string().regex(/^([01][0-9]|2[0-3]):[0-5][0-9]$/);
export const amount = z
  .union([
    z.string().regex(/^\d{1,12}(\.\d{1,2})?$/),
    z.number().min(0).max(999999999999.99).multipleOf(0.01),
  ])
  .transform(String);
export const attendanceRates = z
  .array(
    z
      .object({
        typeId: attendanceType,
        price: amount,
      })
      .strict(),
  )
  .min(1)
  .max(100)
  .refine(
    (rates) => new Set(rates.map((rate) => rate.typeId)).size === rates.length,
  );
export const eventAttendanceRates = z
  .array(
    z
      .object({
        typeId: attendanceType,
        price: amount,
        location: z.string().trim().min(1).max(2000).optional(),
      })
      .strict(),
  )
  .min(1)
  .max(100)
  .refine(
    (rates) => new Set(rates.map((rate) => rate.typeId)).size === rates.length,
  );
export const programFields = {
  categoryId: z.string().min(1).max(128),
  programType: z.enum(['Training and Event', 'Membership', 'Advisor']),
  attendanceType,
  eligibleCount: z.number().int().min(1).max(99),
  slotUnit: z.enum(['day', 'hour']).optional(),
  price: amount,
  status: z.enum(['Active', 'Inactive']),
};
export const categoryInput = z
  .object({
    name: z.string().trim().min(2).max(60),
    description: z.string().trim().max(300).default(''),
  })
  .strict();
export const trainingInput = z
  .object({
    name: z.string().trim().min(3).max(100),
    categoryId: programFields.categoryId.optional(),
    planId: z.string().min(1).max(128),
    planVersion: version,
    eventType: attendanceType.optional(),
    price: amount.optional(),
    attendanceRates: eventAttendanceRates.optional(),
    eventTime: clockTime,
    endTime: clockTime.optional(),
    venue: z.string().trim().max(300).optional(),
    meetingLink: z
      .url()
      .max(2000)
      .refine((v) => /^https?:\/\//.test(v))
      .optional(),
    capacity: z.number().int().min(1).max(1000000).optional(),
    status: z.enum(['Scheduled', 'Open', 'Closed']).default('Scheduled'),
    staffIds: z
      .array(z.string().min(1).max(128))
      .min(1)
      .max(100)
      .refine((v) => new Set(v).size === v.length),
    dates: z
      .array(
        z
          .object({
            date: dateOnly,
            address: z.string().trim().min(1).max(2000).optional(),
            time: clockTime.optional(),
            endTime: clockTime.optional(),
            meetingLink: z
              .url()
              .max(2000)
              .regex(/^https?:\/\//)
              .optional(),
            locations: z
              .record(attendanceType, z.string().trim().min(1).max(2000))
              .optional(),
          })
          .strict(),
      )
      .min(1)
      .max(99)
      .refine((v) => new Set(v.map((d) => d.date)).size === v.length),
    reason: optionalReason,
  })
  .strict();
export type TrainingInput = z.infer<typeof trainingInput>;
