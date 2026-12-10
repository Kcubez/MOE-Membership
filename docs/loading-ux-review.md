# Loading UX review — December 10

Reviewed the console lists (accounts, categories, programs, enrollments, events and attendance), shared dialogs and dropdown lookups, manual/QR check-in, backfill/cancellation, QR replacement, member QR, auth and password forms.

Fixed premature retry warnings in backfill and cancellation: the current request now shows only its submit spinner, and retry appears only after an ambiguous failure. Exact saved retry payloads remain unchanged. Split the backfill session/member lookup errors so a failed lookup does not also report an empty list.

Shared dialog fieldsets disable native controls while saving without adding a new loading panel or replacing the form layout. Drafts remain on failure. Password visibility toggles respect disabled inputs; login, Telegram linking and password fields freeze during their request. Shared dropdown lookups start in loading state instead of briefly displaying no results.

Member QR has a distinct loading/error state: a pending QR read shows a skeleton and disables refresh; unavailable/error is displayed after failure. An initial profile failure no longer falls through to empty memberships/history. Attendance refresh uses “Refreshing…” rather than “Saving…”.

Validation uses delayed mocked API responses in Chromium at phone and desktop widths for six console lists, disabled dialog fields, one submit spinner, no duplicate submission, draft retention, QR pending/error, backfill/cancellation retry payloads and enrollment regression. Separate backend tests were already completed for check-in accounting. This review does not claim live network/device or production deployment verification.
