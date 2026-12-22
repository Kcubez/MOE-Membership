import { call } from './client';
import type { Plan, Page } from './catalog';
export type Category = {
  id: string;
  name: string;
  description: string;
  active: boolean;
  version: number;
  locationKind?: 'venue' | 'link';
};
export type TrainingEvent = {
  id: string;
  name: string;
  planId: string;
  eventType: string;
  attendanceMode?: { name: string };
  price: string;
  attendanceRates: {
    typeId: string;
    price: string;
    location: string | null;
    type: { name: string; locationKind: string };
  }[];
  endTime: string | null;
  eventTime: string | null;
  durationHours: number | null;
  venue: string | null;
  meetingLink: string | null;
  capacity: number | null;
  status: 'Scheduled' | 'Open' | 'Closed';
  version: number;
  plan: Plan;
  occurrences: {
    id: string;
    meetupDate: string;
    occurrenceAddress: string | null;
    occurrenceEndTime: string | null;
    occurrenceLink: string | null;
    occurrenceTime: string | null;
    locations?: {
      typeId: string;
      location: string;
      type?: { name: string; locationKind: string };
    }[];
    assignments: { user: { id: string; name: string; email: string } }[];
  }[];
};
export const listCategories = (
  query: string,
  signal?: AbortSignal,
  resource = 'categories',
) => call<Page<Category>>(`/admin/${resource}?${query}`, { signal });
export const listTrainingEvents = (query: string, signal?: AbortSignal) =>
  call<Page<TrainingEvent>>(`/admin/training-events?${query}`, { signal });
export const createCategory = (body: object, resource = 'categories') =>
  call<Category>(`/admin/${resource}`, { method: 'POST', body });
export const updateCategory = (
  id: string,
  body: object,
  resource = 'categories',
) =>
  call<Category>(`/admin/${resource}/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body,
  });
export const createTrainingEvent = (body: object) =>
  call<TrainingEvent>('/admin/training-events', { method: 'POST', body });
export const setTrainingState = (id: string, body: object) =>
  call<TrainingEvent>(
    `/admin/training-events/${encodeURIComponent(id)}/state`,
    { method: 'PATCH', body },
  );

export const setTrainingAdmins = (id: string, body: object) =>
  call<TrainingEvent>(
    `/admin/training-events/${encodeURIComponent(id)}/admins`,
    { method: 'PUT', body },
  );

export function eventRange(
  start: string | null,
  end: string | null,
  hours: number | null,
) {
  if (!start) return '';
  if (!end) return start;
  const days = hours ? Math.floor((Number(start.slice(0, 2)) + hours) / 24) : 0;
  return start + ' – ' + end + (days ? ' (+' + days + 'd)' : '');
}
