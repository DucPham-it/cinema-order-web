BEGIN;

ALTER TABLE cinema_core.outbox_events
  ADD COLUMN manual_retries integer NOT NULL DEFAULT 0 CHECK (manual_retries >= 0),
  ADD COLUMN payment_claim_until timestamptz;

CREATE INDEX payment_create_claim_expiry
  ON cinema_core.outbox_events (payment_claim_until)
  WHERE kind = 'payment.create' AND status = 'processing' AND payment_claim_until IS NOT NULL;

COMMIT;
