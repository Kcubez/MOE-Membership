> Current contract: [December 5 form update](december-5-form-update.md) and [December 10 check-in API](december-10-check-in-api.md) supersede earlier rules below about event-free Membership/Advisor enrollments and date defaults.

# Categories, Programs, Training Events and Enrollments

Implemented from the owner-supplied December 2026 field-list PDF and the four owner-confirmed clarifications on 3 December 2026. The temporary `/console/field-list` preview and demo records have been removed. The actual console pages now use persistent APIs.

## Implemented behavior

- **Categories:** create and edit name/description; names trimmed and unique case-insensitively, length 2–60; optional description <=300. New categories are active; editing can deactivate/reactivate a category to support active-only program choices. No price, dates or allowance on Category.
- **Programs:** required category, name (2–100), type (`Training and Event`, `Membership`, `Advisor`), eligible count (integer 1–99), price (nonnegative, <=2 decimal places), Active/Inactive status and optional description <=500. No validity dates. Existing archive/trash/audit actions remain. Legacy benefits are retained in storage even though the new form does not edit them.
- **Training events:** active, configured Training and Event programs only; program type/count derived server-side; exactly N distinct dates >= today's Asia/Yangon date, N = program eligible count. No time fields. Online/Zoom require an HTTP(S) meeting link; Offline requires venue. Optional integer capacity is per occurrence/date. Scheduled/Open/Closed status controls all occurrences atomically. At least one enabled Admin is required. Ordinary Admin creators must assign themselves.
- **Enrollments:** active member chosen by code/name/phone; active configured program. Program count is read-only and copied into the new enrollment's `totalVisits`; later program edits do not alter that snapshot. Training enrollments select individual event occurrence IDs on 1..N distinct calendar days. Never count whole multi-date parent events. Membership/Advisor enrollments have no event selection and require explicit validity start/end. Training defaults validity to the earliest/latest selected date; overrides must still include selected dates. End >=start. An existing Active enrollment blocks another enrollment for that member/program; the existing database non-overlap constraint also retains historical/future period safety.
- **Manual payment metadata:** optional price paid defaults to program price; optional Cash/Card/Transfer and reference <=300; notes <=500. Payment metadata/notes are console-only and omitted from member-owned responses. No payment gateway is called. Currency remains unspecified by the source PDF; the UI does not invent a currency.
- **Access:** Admin sees and operates assigned occurrences only. Super Admin sees all. Scanning, backfill, cancellation and history are scoped server-side, including direct-ID and assignment-revocation races. Audit reads remain Super Admin-only.
- **Attendance:** configured training enrollments may check into selected dates only. The database enforces one effective attendance day per enrollment, including cross-event duplicates, while retaining legacy per-session history. Capacity and quota accounting are checked atomically. Cancellation retains history and refunds once. Renewal creates a new program-defined snapshot; unused days never roll over. Date extension keeps the original allowance.

## API contract and Flutter

The authoritative contract is `postman/specs/openapi.json`. Examples are in `postman/collections/programs-enrollments.postman_collection.json`.

| Route                                           | Purpose                                                             |
| ----------------------------------------------- | ------------------------------------------------------------------- |
| GET/POST `/api/v1/admin/categories`             | Search/page categories; create category                             |
| PATCH `/api/v1/admin/categories/:id`            | Edit name, description, active state with version                   |
| GET/POST `/api/v1/admin/programs`               | Program list/create with category/type/count/price/status           |
| PATCH `/api/v1/admin/programs/:id`              | Edit program with version; snapshots unchanged                      |
| GET/POST `/api/v1/admin/training-events`        | Assigned parent events; create event plus occurrences atomically    |
| PATCH `/api/v1/admin/training-events/:id/state` | Set Scheduled/Open/Closed for all dates with version/reason         |
| GET `/api/v1/sessions?planId=…`                 | Assigned occurrence picker; each row's ID is an occurrence ID       |
| GET/POST `/api/v1/admin/enrollments`            | List/create persistent enrollments                                  |
| PATCH `/api/v1/admin/enrollments/:id`           | Edit validity with original totalVisits, version, reason            |
| POST `/api/v1/admin/enrollments/:id/renew`      | New program-defined term, occurrence selection and payment metadata |
| GET `/api/v1/members/me/enrollments`            | Own enrollments, excluding internal metadata                        |

Enrollment creation uses legacy transport keys `userId`, `planId`, `planVersion`, optional `occurrenceIds`, `startDate`, `endDate`, `pricePaid`, `paymentMethod`, `paymentReference`, `notes`, and required `reason`. New clients must not supply an individual `totalVisits`. Internal tables/keys `plans`, `memberships`, `meetup_sessions`, `staffIds` remain stable to preserve existing attendance, QR and Flutter integrations. Legacy endpoints remain compatibility paths; configured programs enforce the new snapshot/selection rules through those paths too.

All normal console endpoints require live authenticated console access; browser writes require a trusted Origin. Lists use `items/nextCursor`, `search`, `limit`, `cursor`; option pickers paginate and cancel obsolete searches. Amounts use PostgreSQL numeric/Prisma Decimal, serialized as decimal strings. Dates use YYYY-MM-DD; parent-event occurrence rows currently serialize `meetupDate` as midnight-UTC ISO timestamps, while `/sessions` returns date-only values. Treat both as calendar dates, not device-local times.

## Migration and rollout

Additive migration: `apps/api/prisma/migrations/202612030001_categories_training_enrollment/migration.sql`.

1. Back up the intended database and test its restore separately.
2. Apply the migration to staging with `npm run db:deploy -w @moe/api` and generate the client with `npm run db:generate -w @moe/api`.
3. Deploy matching API/web versions and update Flutter to the new program/enrollment payloads and assigned-event scope.
4. Create categories and edit existing programs to set reviewed category, type, count, price and status before using them for new enrollments or training events. Existing programs deliberately have null category/count; the migration does not guess values. Existing member terms retain dates, quotas, usage and history. The Earlier training events section is temporarily hidden at the owner’s request. Existing sessions remain stored and available to scanner/history/legacy endpoints.
5. Review Admin assignments: unassigned admins no longer have access to those events. Super Admin can still operate legacy events.
6. Exercise create/edit/enrollment/scan/backfill/cancel on staging, including Telegram and Flutter, before production rollout.

No production migration, deployment, credential change or data cleanup was performed by this implementation. The exported schema SQL from before this change does not contain these new tables/columns; regenerate it after deploying the migration if needed.

## Verification and limits

The real PostgreSQL test covers category uniqueness, program validation, stale/invalid date selections, assigned-only list/direct-ID/write access, per-program immutable allowance, event-free Membership/Advisor, private notes, capacity races, refund idempotency and database snapshot protection. Existing auth/QR/attendance suites remain required. Browser checks are separate from live-device acceptance. Real iOS Safari/Android, Telegram delivery, Flutter client changes, production migration and backup restoration are not implied by local tests.
