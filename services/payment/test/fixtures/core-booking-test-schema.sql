-- Add only the columns needed by Booking to the starter Core schema in an empty W3 test database.
-- The deployable PostgreSQL 17 baseline and migrations remain separate.
ALTER TABLE cinema_core.seat_holds
  ADD COLUMN guest_session_hash text,
  ADD COLUMN version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  ADD COLUMN actor_key text NOT NULL,
  ADD COLUMN create_key text NOT NULL,
  ADD COLUMN create_hash text NOT NULL,
  ADD UNIQUE (actor_key, showtime_id, create_key);

ALTER TABLE cinema_core.bookings
  ALTER COLUMN booking_code_hash DROP NOT NULL,
  DROP CONSTRAINT bookings_status_check,
  ADD CHECK (status IN ('pending_payment','confirmed','expired','cancellation_pending','cancelled','payment_failed')),
  ADD COLUMN failure_reason text,
  ADD COLUMN cancellation_requested_at timestamptz,
  ADD COLUMN cancellation_reason text,
  ADD COLUMN cancelled_by_user_id uuid REFERENCES cinema_core.users(id);

ALTER TABLE cinema_core.payment_attempts
  ADD UNIQUE (booking_id),
  ADD COLUMN confirmed_for_booking boolean NOT NULL DEFAULT false;

ALTER TABLE cinema_core.processed_payment_events
  ADD COLUMN payload_hash text NOT NULL,
  ADD COLUMN payment_id uuid NOT NULL,
  ADD COLUMN refund_id uuid,
  ADD COLUMN refund_ref uuid,
  ADD COLUMN reason text,
  ADD COLUMN amount_vnd bigint NOT NULL,
  ADD COLUMN currency text NOT NULL CHECK (currency = 'VND'),
  ADD COLUMN occurred_at timestamptz NOT NULL;

ALTER TABLE cinema_core.outbox_events
  ADD COLUMN dedup_key text NOT NULL,
  ADD COLUMN last_error_code text,
  ADD UNIQUE (kind, dedup_key);

ALTER TABLE cinema_core.tickets
  DROP COLUMN qr_token_hash,
  ADD COLUMN ticket_public_code text NOT NULL UNIQUE;
