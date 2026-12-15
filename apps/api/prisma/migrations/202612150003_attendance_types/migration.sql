BEGIN;
CREATE TABLE attendance_types (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, description TEXT NOT NULL DEFAULT '',
  active BOOLEAN NOT NULL DEFAULT true, version INTEGER NOT NULL DEFAULT 1,
  "locationKind" TEXT NOT NULL DEFAULT 'link' CHECK ("locationKind" IN ('venue', 'link')),
  "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  "updatedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX attendance_types_name_unique ON attendance_types(lower(btrim(name)));
INSERT INTO attendance_types (id, name, "locationKind") VALUES
  ('Online', 'Online', 'link'), ('Offline', 'Offline', 'venue'), ('Zoom', 'Zoom', 'link');
ALTER TABLE plans ADD COLUMN "attendanceRates" JSONB NOT NULL DEFAULT '[]';
ALTER TABLE plans DROP CONSTRAINT "plans_attendanceType_check";
ALTER TABLE plans ADD CONSTRAINT "plans_attendanceType_fkey" FOREIGN KEY ("attendanceType") REFERENCES attendance_types(id) ON DELETE RESTRICT ON UPDATE NO ACTION;
ALTER TABLE training_events DROP CONSTRAINT "training_events_eventType_check", DROP CONSTRAINT training_event_location;
ALTER TABLE training_events ADD CONSTRAINT "training_events_eventType_fkey" FOREIGN KEY ("eventType") REFERENCES attendance_types(id) ON DELETE RESTRICT ON UPDATE NO ACTION;
ALTER TABLE training_events ADD CONSTRAINT training_event_location CHECK (
  (venue IS NOT NULL AND length(btrim(venue)) > 0 AND "meetingLink" IS NULL)
  OR (venue IS NULL AND "meetingLink" IS NOT NULL AND "meetingLink" ~ '^https?://')
);
COMMIT;
