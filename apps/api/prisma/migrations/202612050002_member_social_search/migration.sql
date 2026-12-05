-- Optional profile metadata for the Enrollment member picker; existing names/identities stay intact.
ALTER TABLE member_profiles ADD COLUMN "socialName" VARCHAR(120);
