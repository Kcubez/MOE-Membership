# December 10 API update for React / Flutter

All paths below use `/api/v1`. Native clients send `Authorization: Bearer <session token>` and `X-MOE-Client: mobile`. Session/account revocation, forced password changes and role guards apply. Web QR scanner now offers Scan QR / Manual check-in modes. Select an event, search its enrolled members by name/phone/code, verify the selected identity and submit a required reason. Already checked-in members and full capacity are disabled. Search supports pagination and manual refresh. Both modes share the result panel and frozen request identity for ambiguous retries. Flutter can use the same APIs. Attendance history displays the new Manual method.

## Today’s member search

```http
GET /api/v1/admin/check-in-members?event_id=<parent-event-id>&search=MOE-000001&limit=20
```

`event_id` is required: the parent TrainingEvent ID from `/admin/training-events`, not a Program or date occurrence ID. `search` is optional, max120; matches name case-insensitively, phone (09 / +959 / 959, spaces/hyphens accepted), or exact displayed member code. `limit` defaults20, max100. Pass response `nextCursor` as `cursor` for another page. Unknown query parameters are rejected.

```json
{
  "eventId": "parent-event-id",
  "sessionId": "today-occurrence-id",
  "date": "2026-12-10",
  "capacity": null,
  "capacityReached": false,
  "items": [
    {
      "userId": "member-id",
      "name": "Example Member",
      "phone": "+959123456789",
      "memberCode": "MOE-000001",
      "membershipId": "enrollment-id",
      "remainingVisits": 3,
      "checkedIn": false,
      "attendanceId": null
    }
  ],
  "nextCursor": null
}
```

Returns only enabled Member accounts with an uncancelled valid enrollment and this selected occurrence, or compatible legacy enrollment. Includes already checked-in members even at zero balance; display their checked-in state. Excludes exhausted unused enrollments and configured enrollments already used on another occurrence that day. Full events are flagged; search does not reserve capacity or visits. Does not return payment information, notes, proof IDs, passwords or QR credentials. Ordinary Admins need assignment; Super Admin can access all. No matches is200 with empty items. Inaccessible/unknown event404; no assigned occurrence today409 `NO_EVENT_TODAY`; closed occurrence409 `SESSION_CLOSED`.

## Manual live check-in

Use **sessionId from search**, not the parent event ID:

```http
POST /api/v1/sessions/<sessionId>/check-ins
Content-Type: application/json
```

```json
{
  "requestId": "62f64871-299f-4bd0-a5f9-57dd5a90284b",
  "userId": "member-id",
  "reason": "QR unavailable; member identity confirmed at reception"
}
```

`requestId` must be a UUID; `reason` is required, trimmed1–500 characters. No `qrPayload` in manual mode. Existing QR request `{requestId,qrPayload}` remains compatible. Identity, actor, date, quota and method cannot be caller-overridden. Manual requires current open occurrence on today Asia/Yangon, a currently enabled Member, valid enrolled date and available quota/capacity. A search result is not a guarantee of a subsequent check-in.

Uses the existing CheckInResult shape: `outcome`, `replayed`, `attendanceId`, `checkedInAt`, `member`, `plan`, `session`, `membership`. Existing effective attendance returns `ALREADY_CHECKED_IN` without another deduction. Preserve the same UUID and exact payload for ambiguous network retries; do not generate a new request on timeout. Changed payload with a reused UUID409 `IDEMPOTENCY_CONFLICT`. Manual/QR races charge at most once; cancellations refund once and old operations replay as CANCELLED. A new deliberate operation may re-check-in after cancellation. Committed results can be recovered after closing, provided current access/account checks still pass.

Manual writes `attendance.method=manual` and action `attendance.manual_checked_in` with supplied reason to audit. History endpoints accept `method=manual` alongside scan/backfill. Historical corrections continue to use `POST /admin/sessions/:id/attendance/backfill`.

## Category / Program / Event / Enrollment audit

Reviewed current controllers, validation, service permission checks, local OpenAPI and executable PostgreSQL integration coverage. OpenAPI descriptions that still claimed Membership/Advisor need no event or defaulted enrollment periods from dates were corrected.

| Resource       | Current shared API behavior                                                                                                                                                                                                                                                                                       |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Category       | List/create/update; unique2–60 name, description max300; update active/version; stale writes rejected.                                                                                                                                                                                                            |
| Program        | List/detail/create/update/archive/trash/audit; category + type + Attendance Type + eligibleCount + price/status; name3–100 unique within category; version/reason writes; preserves enrollment snapshots.                                                                                                         |
| Training Event | List/create/state/admin-assignment/audit; required Category + matching Program + eventTime; inherits Attendance Type; editable price, conditional venue/link; exactly eligibleCount date objects with address/time overrides; assigned-only Admin access.                                                         |
| Enrollment     | List/detail/create/edit-period/renew/cancel/audit plus member-own reads; every type requires Event; empty date selection=all event dates; today start, explicit end covering selected dates; immutable allowance; required payment method and private Bank Transfer proof; no payment/notes disclosure to member. |

Legacy `/admin/plans`, `/admin/memberships` and technical occurrence `/sessions` routes remain. Public UI labels do not rename JSON keys `planId`, `staffIds`, `sessionId`, `membershipId`. Event date occurrences are still sessions technically. An unimplemented generic event PATCH or category DELETE is not advertised.

## Rollout and evidence

Apply the additive migration and regenerate:

```bash
npm run db:deploy -w @moe/api
npm run db:generate -w @moe/api
```

Restart/deploy matching API and web, then update Flutter integration to accept the new history enum. The PostgreSQL integration suite exercises search formats/scope/paging, disabled-member exclusion, future/closed dates, manual input validation, audit, replay conflicts, manual/QR concurrency, cancellation/refund, and existing category/program/event/enrollment/payment privacy behavior. These are local tests, not live deployment or real-device acceptance. No production migration is run by this change.
