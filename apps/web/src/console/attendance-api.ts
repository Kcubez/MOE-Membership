import { call } from './client';
export type AttendanceResult = {
  outcome: 'CHECKED_IN' | 'ALREADY_CHECKED_IN' | 'CANCELLED';
  replayed: boolean;
  attendanceId: string;
  checkedInAt: string;
  member: { name: string; memberNumber: string };
  plan: { id: string; name: string };
  session: { id: string; name: string; meetupDate: string };
  membership: {
    id: string;
    totalVisits: number;
    usedVisits: number;
    remainingVisits: number;
  };
};
export type BackfillInput = {
  requestId: string;
  userId: string;
  occurredAt: string;
  reason: string;
};
export type CancellationResult = {
  outcome: 'CANCELLED' | 'ALREADY_CANCELLED';
  attendanceId: string;
  refundApplied: boolean;
  cancellation: {
    at: string;
    reason: string;
    by: { id: string; name: string };
  };
  membership: {
    id: string;
    totalVisits: number;
    usedVisits: number;
    remainingVisits: number;
  };
};
export type LiveCheckInInput =
  | { requestId: string; qrPayload: string }
  | { requestId: string; userId: string; reason: string };
export type CheckInMember = {
  userId: string;
  name: string;
  phone: string | null;
  memberCode: string;
  membershipId: string;
  remainingVisits: number;
  checkedIn: boolean;
  attendanceId: string | null;
};
export type CheckInMemberPage = {
  eventId: string;
  sessionId: string;
  date: string;
  capacity: number | null;
  capacityReached: boolean;
  items: CheckInMember[];
  nextCursor: string | null;
};
export const attendanceApi = {
  searchMembers: (
    eventId: string,
    search: string,
    cursor?: string,
    signal?: AbortSignal,
  ) => {
    const q = new URLSearchParams({ event_id: eventId, search, limit: '20' });
    if (cursor) q.set('cursor', cursor);
    return call<CheckInMemberPage>('/admin/check-in-members?' + q, { signal });
  },
  checkIn: (sessionId: string, body: LiveCheckInInput, signal?: AbortSignal) =>
    call<AttendanceResult>(
      `/sessions/${encodeURIComponent(sessionId)}/check-ins`,
      { method: 'POST', body, signal },
    ),
  cancel: (id: string, reason: string, signal?: AbortSignal) =>
    call<CancellationResult>(
      `/admin/attendance/${encodeURIComponent(id)}/cancel`,
      { method: 'POST', body: { reason }, signal },
    ),
  backfill: (id: string, body: BackfillInput, signal?: AbortSignal) =>
    call<AttendanceResult>(
      `/admin/sessions/${encodeURIComponent(id)}/attendance/backfill`,
      { method: 'POST', body, signal },
    ),
};

export type AttendanceRecord = {
  id: string;
  membershipId: string;
  occurredAt: string;
  recordedAt: string;
  method: 'scan' | 'backfill' | 'manual';
  status: 'effective' | 'cancelled';
  member: { id: string; name: string; memberNumber: string };
  plan: { id: string; name: string };
  session: { id: string; name: string; meetupDate: string };
  recordedBy: { id: string; name: string };
  cancellation: {
    at: string;
    reason: string;
    by: { id: string; name: string };
  } | null;
};
