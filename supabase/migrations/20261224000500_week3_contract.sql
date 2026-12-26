BEGIN;
-- Apply after 001–004 to a fresh test database, before loading business fixtures.
-- Existing starter bookings/payments require an explicit data migration and ticket reissue.

LOCK TABLE cinema_core.seat_holds, cinema_core.bookings, cinema_core.payment_attempts,
  cinema_core.processed_payment_events, cinema_core.outbox_events, cinema_core.tickets,
  cinema_payment.payments, cinema_payment.refunds IN ACCESS EXCLUSIVE MODE;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM cinema_core.seat_holds)
    OR EXISTS (SELECT 1 FROM cinema_core.outbox_events)
    OR EXISTS (SELECT 1 FROM cinema_payment.payments) THEN
    RAISE EXCEPTION 'Starter business data requires a data migration before applying 005';
  END IF;
END $$;

ALTER TABLE cinema_core.seats
  ADD CHECK (x >= 0 AND y >= 0), ADD UNIQUE (auditorium_id, x, y);
CREATE INDEX email_tokens_user_purpose_expiry ON cinema_core.email_tokens (user_id, purpose, expires_at);

ALTER TABLE cinema_core.seat_holds
  ADD COLUMN guest_session_hash text,
  ADD COLUMN version integer NOT NULL DEFAULT 1 CHECK (version >= 1),
  ADD COLUMN actor_key text NOT NULL,
  ADD COLUMN create_key text NOT NULL CHECK (create_key ~ '^[A-Za-z0-9._:-]{1,128}$'),
  ADD COLUMN create_hash text NOT NULL CHECK (create_hash ~ '^[a-f0-9]{64}$'),
  ADD CHECK ((guest_session_hash IS NOT NULL) = (customer_id IS NULL)),
  ADD CHECK (guest_session_hash ~ '^[a-f0-9]{64}$'),
  ADD CHECK (guest_secret_hash ~ '^[a-f0-9]{64}$'),
  ADD UNIQUE (actor_key, showtime_id, create_key);
CREATE INDEX seat_holds_actor_status ON cinema_core.seat_holds (showtime_id, actor_key, status, expires_at);

ALTER TABLE cinema_core.bookings
  ALTER COLUMN booking_code_hash DROP NOT NULL,
  ALTER COLUMN contact_phone SET NOT NULL,
  ADD COLUMN failure_reason text,
  ADD COLUMN cancellation_requested_at timestamptz,
  ADD COLUMN cancellation_reason text,
  ADD COLUMN cancelled_by_user_id uuid REFERENCES cinema_core.users,
  ADD CHECK ((booking_code_hash IS NOT NULL) = (user_id IS NULL)),
  ADD CHECK (booking_code_hash ~ '^[a-f0-9]{64}$'),
  DROP CONSTRAINT bookings_status_check,
  ADD CHECK (status IN ('pending_payment','confirmed','expired','payment_failed','cancellation_pending','cancelled'));
CREATE INDEX showtime_seats_layout ON cinema_core.showtime_seats (showtime_id, row_label, segment_no, seat_number);

ALTER TABLE cinema_core.payment_attempts
  DROP CONSTRAINT payment_attempts_amount_vnd_check,
  ADD CHECK (amount_vnd > 0),
  ADD UNIQUE (booking_id),
  ADD COLUMN confirmed_for_booking boolean NOT NULL DEFAULT false;
DROP INDEX cinema_core.payment_attempts_booking;
ALTER TABLE cinema_core.processed_payment_events
  ADD COLUMN payload_hash text NOT NULL,
  ADD COLUMN payment_id uuid NOT NULL,
  ADD COLUMN refund_id uuid,
  ADD COLUMN refund_ref uuid,
  ADD COLUMN reason text CHECK (reason IN ('booking_cancellation', 'late_payment')),
  ADD COLUMN amount_vnd bigint NOT NULL CHECK (amount_vnd > 0),
  ADD COLUMN currency text NOT NULL DEFAULT 'VND' CHECK (currency = 'VND'),
  ADD COLUMN occurred_at timestamptz NOT NULL,
  ADD CHECK (CASE WHEN kind IN ('refund.succeeded', 'refund.failed')
    THEN refund_id IS NOT NULL AND refund_ref IS NOT NULL AND reason IS NOT NULL
    ELSE refund_id IS NULL AND refund_ref IS NULL AND reason IS NULL END);
CREATE UNIQUE INDEX processed_payment_success_identity ON cinema_core.processed_payment_events (payment_id)
  WHERE kind = 'payment.succeeded';
CREATE UNIQUE INDEX processed_refund_success_identity ON cinema_core.processed_payment_events (refund_id)
  WHERE kind = 'refund.succeeded';
CREATE INDEX processed_events_attempt_kind ON cinema_core.processed_payment_events (payment_attempt_id, kind);

ALTER TABLE cinema_core.outbox_events
  ADD COLUMN dedup_key text NOT NULL,
  ADD COLUMN last_error_code text,
  ADD UNIQUE (kind, dedup_key),
  ADD CHECK (kind IN ('payment.create', 'payment.refund', 'notification.send'));
CREATE INDEX outbox_events_status_ready ON cinema_core.outbox_events (status, next_attempt_at);
ALTER TABLE cinema_core.tickets
  DROP COLUMN qr_token_hash,
  ADD COLUMN ticket_public_code char(5) NOT NULL UNIQUE CHECK (ticket_public_code ~ '^[ABCDEFGHJKMNPQRTUVWXY346789]{5}$');

ALTER TABLE cinema_payment.payments
  DROP COLUMN idempotency_key,
  DROP CONSTRAINT payments_amount_vnd_check,
  ADD CHECK (amount_vnd > 0),
  ADD UNIQUE (booking_ref),
  ADD COLUMN attempt_ref uuid NOT NULL UNIQUE,
  ADD COLUMN outcome_at timestamptz;
DROP INDEX cinema_payment.payments_booking;
ALTER TABLE cinema_payment.refunds
  DROP COLUMN idempotency_key,
  ADD UNIQUE (payment_id),
  ADD COLUMN refund_ref uuid NOT NULL UNIQUE,
  ADD COLUMN attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  ADD COLUMN next_attempt_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN last_error_code text,
  ADD CHECK (reason IN ('booking_cancellation', 'late_payment'));
DROP INDEX cinema_payment.refunds_payment;
CREATE INDEX refunds_status_ready ON cinema_payment.refunds (status, next_attempt_at);
ALTER TABLE cinema_payment.webhook_deliveries ADD COLUMN last_error_code text;
CREATE INDEX webhook_deliveries_status_ready ON cinema_payment.webhook_deliveries (status, next_attempt_at);
ALTER TABLE cinema_notification.notification_jobs ADD COLUMN last_error_code text;
CREATE INDEX notification_jobs_status_ready ON cinema_notification.notification_jobs (status, next_attempt_at);

COMMIT;
