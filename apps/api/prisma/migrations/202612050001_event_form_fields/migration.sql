BEGIN;
ALTER TABLE plans ADD COLUMN "attendanceType" TEXT CHECK("attendanceType" IN ('Online','Offline','Zoom'));
DROP INDEX programs_configured_name_unique;
CREATE UNIQUE INDEX programs_configured_name_unique ON plans("categoryId",lower(btrim(name))) WHERE "eligibleCount" IS NOT NULL;
ALTER TABLE training_events ADD COLUMN price NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK(price>=0), ADD COLUMN "eventTime" TEXT CHECK("eventTime" ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$');
UPDATE training_events e SET price=p.price FROM plans p WHERE p.id=e."planId";
ALTER TABLE meetup_sessions ADD COLUMN "occurrenceAddress" TEXT, ADD COLUMN "occurrenceTime" TEXT CHECK("occurrenceTime" ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$');
UPDATE meetup_sessions s SET "occurrenceAddress"=COALESCE(e.venue,e."meetingLink") FROM training_events e WHERE s."trainingEventId"=e.id;
CREATE TABLE payment_proofs (
 id TEXT PRIMARY KEY,"uploaderId" TEXT NOT NULL, "mimeType" TEXT NOT NULL CHECK("mimeType" IN ('image/png','image/jpeg','image/webp')), size INTEGER NOT NULL CHECK(size BETWEEN 1 AND 2097152), data BYTEA NOT NULL,"createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),CHECK(octet_length(data)=size)
);
CREATE INDEX "payment_proofs_uploaderId_createdAt_idx" ON payment_proofs("uploaderId","createdAt");
ALTER TABLE memberships ADD COLUMN "eventId" TEXT REFERENCES training_events(id) ON DELETE RESTRICT ON UPDATE NO ACTION, ADD COLUMN "paymentProofId" TEXT REFERENCES payment_proofs(id) ON DELETE RESTRICT ON UPDATE NO ACTION;
CREATE UNIQUE INDEX "memberships_paymentProofId_key" ON memberships("paymentProofId");
ALTER TABLE memberships DROP CONSTRAINT "memberships_paymentMethod_check";
ALTER TABLE memberships ADD CONSTRAINT "memberships_paymentMethod_check" CHECK("paymentMethod" IN ('Cash','Card','Transfer','Bank Transfer','Other'));
-- Existing enrollment terms and references stay untouched; new terms require proof through the API.
CREATE OR REPLACE FUNCTION moe_attendance_accounting() RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE m memberships; meetup_date DATE; event_capacity INTEGER;
BEGIN
 IF TG_OP='DELETE' THEN RAISE EXCEPTION 'Attendance history cannot be deleted' USING ERRCODE='23514'; END IF;
 IF TG_OP='INSERT' THEN
  IF NEW."cancelledAt" IS NOT NULL THEN RAISE EXCEPTION 'New attendance must be effective' USING ERRCODE='23514'; END IF;
  SELECT * INTO m FROM memberships WHERE id=NEW."membershipId" FOR UPDATE;
  SELECT s."meetupDate",e.capacity INTO meetup_date,event_capacity FROM meetup_sessions s LEFT JOIN training_events e ON e.id=s."trainingEventId" WHERE s.id=NEW."sessionId" FOR UPDATE OF s;
  IF m.id IS NULL OR m."cancelledAt" IS NOT NULL OR meetup_date < m."startDate" OR meetup_date > m."endDate" OR (NEW."occurredAt" AT TIME ZONE 'Asia/Yangon')::date <> meetup_date THEN
   RAISE EXCEPTION 'Attendance is outside the eligible period' USING ERRCODE='23514';
  END IF;
  IF m."programTypeSnapshot" IS NOT NULL THEN
   IF NOT EXISTS(SELECT 1 FROM enrollment_occurrences WHERE "membershipId"=m.id AND "sessionId"=NEW."sessionId") THEN
    RAISE EXCEPTION 'Date is not selected for enrollment' USING ERRCODE='23514';
   END IF;
   NEW."attendanceDay" := meetup_date;
  ELSE NEW."attendanceDay" := NULL;
  END IF;
  IF event_capacity IS NOT NULL AND (SELECT count(*) FROM attendance WHERE "sessionId"=NEW."sessionId" AND "cancelledAt" IS NULL)>=event_capacity THEN
   RAISE EXCEPTION 'Event capacity reached' USING ERRCODE='23514';
  END IF;
  UPDATE memberships SET "usedVisits"="usedVisits"+1,version=version+1,"updatedAt"=clock_timestamp() WHERE id=NEW."membershipId" AND "usedVisits"<"totalVisits";
  IF NOT FOUND THEN RAISE EXCEPTION 'No visits remaining' USING ERRCODE='23514'; END IF;
 ELSE
  IF ROW(NEW.id,NEW."userId",NEW."planId",NEW."membershipId",NEW."sessionId",NEW."occurredAt",NEW."recordedAt",NEW."recordedById",NEW.method,NEW."attendanceDay") IS DISTINCT FROM ROW(OLD.id,OLD."userId",OLD."planId",OLD."membershipId",OLD."sessionId",OLD."occurredAt",OLD."recordedAt",OLD."recordedById",OLD.method,OLD."attendanceDay") THEN RAISE EXCEPTION 'Attendance facts are immutable' USING ERRCODE='23514'; END IF;
  IF OLD."cancelledAt" IS NOT NULL AND ROW(NEW."cancelledAt",NEW."cancelledById",NEW."cancellationReason") IS DISTINCT FROM ROW(OLD."cancelledAt",OLD."cancelledById",OLD."cancellationReason") THEN RAISE EXCEPTION 'Cancellation is immutable' USING ERRCODE='23514'; END IF;
  IF OLD."cancelledAt" IS NULL AND NEW."cancelledAt" IS NOT NULL THEN UPDATE memberships SET "usedVisits"="usedVisits"-1,version=version+1,"updatedAt"=clock_timestamp() WHERE id=OLD."membershipId"; END IF;
 END IF;
 RETURN NEW;
END $$;

COMMIT;
