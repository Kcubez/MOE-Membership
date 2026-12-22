import type { Plan } from './catalog';

export const createDefaults: {
  program?: Plan;
  event?: {
    planId: string;
    typeIds: string[];
    endTime: string;
    time: string;
    locations: Record<string, string>;
  };
  enrollment?: { planId: string; eventId: string; eventType: string };
} = {};

export function clearCreateDefaults() {
  delete createDefaults.program;
  delete createDefaults.event;
  delete createDefaults.enrollment;
}
