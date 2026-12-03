import { z } from 'zod';
import { dateOnly, reason, version } from '../common/domain/rules.js';
export const programFields = {
  categoryId: z.string().min(1).max(128),
  programType: z.enum(['Training and Event', 'Membership', 'Advisor']),
  eligibleCount: z.number().int().min(1).max(99),
  price: z
    .union([
      z.string().regex(/^\d{1,12}(\.\d{1,2})?$/),
      z.number().min(0).max(999999999999.99).multipleOf(0.01),
    ])
    .transform(String),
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
    name: z.string().trim().min(2).max(100),
    planId: z.string().min(1).max(128),
    planVersion: version,
    eventType: z.enum(['Online', 'Offline', 'Zoom']),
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
      .array(dateOnly)
      .min(1)
      .max(99)
      .refine((v) => new Set(v).size === v.length),
    reason,
  })
  .strict()
  .refine((v) =>
    v.eventType === 'Offline'
      ? Boolean(v.venue) && !v.meetingLink
      : Boolean(v.meetingLink) && !v.venue,
  );
export type TrainingInput = z.infer<typeof trainingInput>;
