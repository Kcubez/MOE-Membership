ALTER TABLE memberships
  ADD COLUMN bonus BOOLEAN NOT NULL DEFAULT false,
  ADD CONSTRAINT memberships_bonus_is_free CHECK (
    NOT bonus OR ("pricePaid" IS NOT NULL AND "pricePaid" = 0
      AND "paymentMethod" IS NULL AND "paymentReference" IS NULL AND "paymentProofId" IS NULL)
  );
