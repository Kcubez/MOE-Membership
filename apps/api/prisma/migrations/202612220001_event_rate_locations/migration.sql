BEGIN;
ALTER TABLE event_rates ADD COLUMN location TEXT;
UPDATE event_rates er
SET location = CASE
  WHEN at."locationKind" = 'venue' THEN te.venue
  ELSE te."meetingLink"
END
FROM training_events te, attendance_types at
WHERE er."eventId" = te.id AND er."typeId" = at.id;

CREATE TABLE occurrence_locations (
  "sessionId" TEXT NOT NULL REFERENCES meetup_sessions(id) ON DELETE CASCADE,
  "typeId" TEXT NOT NULL REFERENCES attendance_types(id) ON DELETE RESTRICT,
  location TEXT NOT NULL CHECK (length(btrim(location)) > 0),
  PRIMARY KEY ("sessionId", "typeId")
);

INSERT INTO occurrence_locations ("sessionId", "typeId", location)
SELECT
  ms.id,
  er."typeId",
  CASE
    WHEN at."locationKind" = 'venue' THEN COALESCE(NULLIF(btrim(ms."occurrenceAddress"), ''), te.venue)
    ELSE COALESCE(NULLIF(btrim(ms."occurrenceLink"), ''), CASE WHEN ms."occurrenceAddress" ~ '^https?://' THEN ms."occurrenceAddress" END, te."meetingLink")
  END
FROM meetup_sessions ms
JOIN training_events te ON te.id = ms."trainingEventId"
JOIN event_rates er ON er."eventId" = te.id
JOIN attendance_types at ON at.id = er."typeId"
WHERE (
  CASE
    WHEN at."locationKind" = 'venue' THEN COALESCE(NULLIF(btrim(ms."occurrenceAddress"), ''), te.venue)
    ELSE COALESCE(NULLIF(btrim(ms."occurrenceLink"), ''), CASE WHEN ms."occurrenceAddress" ~ '^https?://' THEN ms."occurrenceAddress" END, te."meetingLink")
  END
) IS NOT NULL;
COMMIT;
