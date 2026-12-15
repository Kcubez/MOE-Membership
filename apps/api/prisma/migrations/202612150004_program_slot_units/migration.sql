BEGIN;
ALTER TABLE plans ADD COLUMN "slotUnit" TEXT NOT NULL DEFAULT 'day'
  CHECK ("slotUnit" IN ('day', 'hour'));
ALTER TABLE training_events ADD COLUMN "durationHours" INTEGER
  CHECK ("durationHours" BETWEEN 1 AND 99);
COMMIT;
