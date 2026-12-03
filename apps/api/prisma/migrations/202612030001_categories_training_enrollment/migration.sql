BEGIN;
CREATE TABLE categories (
 id TEXT PRIMARY KEY, name TEXT NOT NULL, description TEXT NOT NULL DEFAULT '', active BOOLEAN NOT NULL DEFAULT true,
 version INTEGER NOT NULL DEFAULT 1, "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT now(), "updatedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
 CONSTRAINT category_name_length CHECK(length(btrim(name)) BETWEEN 2 AND 60), CONSTRAINT category_description_length CHECK(length(description)<=300)
);
CREATE UNIQUE INDEX categories_name_unique ON categories(lower(btrim(name)));
ALTER TABLE plans ADD COLUMN "categoryId" TEXT REFERENCES categories(id) ON DELETE RESTRICT ON UPDATE NO ACTION,
 ADD COLUMN "programType" TEXT NOT NULL DEFAULT 'Training and Event' CHECK("programType" IN ('Training and Event','Membership','Advisor')),
 ADD COLUMN "eligibleCount" INTEGER CHECK("eligibleCount" BETWEEN 1 AND 99),
 ADD COLUMN price NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK(price>=0),
 ADD COLUMN status TEXT NOT NULL DEFAULT 'Active' CHECK(status IN ('Active','Inactive'));
-- Existing rows have unknown allowances/category. Retain them for reviewed configuration, never guess entitlement.
-- Existing duplicate names remain readable; unique names are required for all configured programs.
CREATE UNIQUE INDEX programs_configured_name_unique ON plans(lower(btrim(name))) WHERE "eligibleCount" IS NOT NULL;
CREATE TABLE training_events (
 id TEXT PRIMARY KEY, name TEXT NOT NULL CHECK(length(btrim(name)) BETWEEN 2 AND 100),
 "planId" TEXT NOT NULL REFERENCES plans(id) ON DELETE RESTRICT ON UPDATE NO ACTION,
 "eventType" TEXT NOT NULL CHECK("eventType" IN ('Online','Offline','Zoom')),
 venue TEXT, "meetingLink" TEXT, capacity INTEGER CHECK(capacity>=1),
 status TEXT NOT NULL DEFAULT 'Scheduled' CHECK(status IN ('Scheduled','Open','Closed')),
 version INTEGER NOT NULL DEFAULT 1, "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT now(), "updatedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
 CONSTRAINT training_event_location CHECK(("eventType"='Offline' AND length(btrim(venue))>0 AND "meetingLink" IS NULL) OR ("eventType" IN ('Online','Zoom') AND venue IS NULL AND "meetingLink" ~ '^https?://'))
);
CREATE INDEX "training_events_planId_idx" ON training_events("planId");
ALTER TABLE meetup_sessions ADD COLUMN "trainingEventId" TEXT REFERENCES training_events(id) ON DELETE RESTRICT ON UPDATE NO ACTION;
CREATE UNIQUE INDEX training_event_date_unique ON meetup_sessions("trainingEventId","meetupDate") WHERE "trainingEventId" IS NOT NULL;
ALTER TABLE memberships ADD COLUMN "programTypeSnapshot" TEXT CHECK("programTypeSnapshot" IN ('Training and Event','Membership','Advisor')),
 ADD COLUMN "pricePaid" NUMERIC(14,2) CHECK("pricePaid">=0), ADD COLUMN "paymentMethod" TEXT CHECK("paymentMethod" IN ('Cash','Card','Transfer')),
 ADD COLUMN "paymentReference" TEXT CHECK(length("paymentReference")<=300), ADD COLUMN notes TEXT NOT NULL DEFAULT '' CHECK(length(notes)<=500);
CREATE TABLE enrollment_occurrences (
 "membershipId" TEXT NOT NULL REFERENCES memberships(id) ON DELETE RESTRICT ON UPDATE NO ACTION,
 "sessionId" TEXT NOT NULL REFERENCES meetup_sessions(id) ON DELETE RESTRICT ON UPDATE NO ACTION,
 PRIMARY KEY("membershipId","sessionId")
);
CREATE INDEX "enrollment_occurrences_sessionId_idx" ON enrollment_occurrences("sessionId");
ALTER TABLE attendance ADD COLUMN "attendanceDay" DATE;
CREATE UNIQUE INDEX attendance_one_effective_day ON attendance("membershipId","attendanceDay") WHERE "cancelledAt" IS NULL AND "attendanceDay" IS NOT NULL;
-- Existing enrollment snapshots stay untouched; new program entitlements cannot be edited per member.
CREATE FUNCTION moe_enrollment_snapshot() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
 IF OLD."programTypeSnapshot" IS NOT NULL AND ROW(NEW."totalVisits",NEW."programTypeSnapshot",NEW."planId",NEW."userId") IS DISTINCT FROM ROW(OLD."totalVisits",OLD."programTypeSnapshot",OLD."planId",OLD."userId") THEN
  RAISE EXCEPTION 'Enrollment entitlement snapshot is immutable' USING ERRCODE='23514';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER enrollment_snapshot BEFORE UPDATE ON memberships FOR EACH ROW EXECUTE FUNCTION moe_enrollment_snapshot();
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
   IF m."programTypeSnapshot" <> 'Training and Event' OR NOT EXISTS(SELECT 1 FROM enrollment_occurrences WHERE "membershipId"=m.id AND "sessionId"=NEW."sessionId") THEN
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
