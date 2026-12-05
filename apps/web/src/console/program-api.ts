import { call } from './client';
import type { Plan, Page } from './catalog';
export type Category = {
  id: string;
  name: string;
  description: string;
  active: boolean;
  version: number;
};
export type TrainingEvent = {
  id: string;
  name: string;
  planId: string;
  eventType: string;
  price: string;
  eventTime: string | null;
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
    occurrenceTime: string | null;
    assignments: { user: { id: string; name: string; email: string } }[];
  }[];
};
export const listCategories = (query: string, signal?: AbortSignal) =>
  call<Page<Category>>(`/admin/categories?${query}`, { signal });
export const listTrainingEvents = (query: string, signal?: AbortSignal) =>
  call<Page<TrainingEvent>>(`/admin/training-events?${query}`, { signal });
export const createCategory = (body: object) =>
  call<Category>('/admin/categories', { method: 'POST', body });
export const updateCategory = (id: string, body: object) =>
  call<Category>(`/admin/categories/${encodeURIComponent(id)}`, {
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
