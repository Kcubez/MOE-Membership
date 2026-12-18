BEGIN;
ALTER TABLE training_events DROP CONSTRAINT training_event_location;
ALTER TABLE training_events ADD CONSTRAINT training_event_location CHECK (
  (venue IS NOT NULL OR "meetingLink" IS NOT NULL)
  AND (venue IS NULL OR length(btrim(venue)) > 0)
  AND ("meetingLink" IS NULL OR "meetingLink" ~ '^https?://')
);
ALTER TABLE training_events ADD COLUMN "endTime" TEXT;
ALTER TABLE meetup_sessions ADD COLUMN "occurrenceEndTime" TEXT, ADD COLUMN "occurrenceLink" TEXT;
ALTER TABLE memberships ADD COLUMN "attendanceType" TEXT;
CREATE TABLE event_rates (
  "eventId" TEXT NOT NULL REFERENCES training_events(id) ON DELETE CASCADE,
  "typeId" TEXT NOT NULL REFERENCES attendance_types(id) ON DELETE RESTRICT,
  price DECIMAL(14,2) NOT NULL CHECK (price >= 0),
  PRIMARY KEY ("eventId","typeId")
);
INSERT INTO event_rates SELECT id, "eventType", price FROM training_events;
UPDATE memberships m SET "attendanceType" = e."eventType" FROM training_events e WHERE m."eventId" = e.id;
COMMIT;
