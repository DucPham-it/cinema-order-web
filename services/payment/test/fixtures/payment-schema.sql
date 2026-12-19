-- Isolated DB fixture matching Database Contract §4. Production baseline belongs to N2.
CREATE SCHEMA cinema_payment;
SET search_path TO cinema_payment, public;

CREATE TABLE payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  attempt_ref uuid NOT NULL UNIQUE,
  booking_ref uuid NOT NULL UNIQUE,
  amount_vnd bigint NOT NULL CHECK (amount_vnd BETWEEN 1 AND 9007199254740991),
  currency text NOT NULL DEFAULT 'VND' CHECK (currency = 'VND'),
  status text NOT NULL CHECK (status IN ('pending','succeeded','failed','refunded')),
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  outcome_at timestamptz
);

CREATE TABLE refunds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  refund_ref uuid NOT NULL UNIQUE,
  payment_id uuid NOT NULL UNIQUE REFERENCES payments(id),
  amount_vnd bigint NOT NULL CHECK (amount_vnd BETWEEN 1 AND 9007199254740991),
  reason text NOT NULL CHECK (reason IN ('booking_cancellation','late_payment')),
  status text NOT NULL CHECK (status IN ('pending','succeeded','failed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  next_attempt_at timestamptz NOT NULL DEFAULT now(),
  last_error_code text
);
CREATE INDEX refunds_ready ON refunds (status, next_attempt_at);

CREATE TABLE webhook_deliveries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL UNIQUE,
  payment_id uuid NOT NULL REFERENCES payments(id),
  body jsonb NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','processing','sent','failed')),
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  next_attempt_at timestamptz NOT NULL DEFAULT now(),
  delivered_at timestamptz,
  last_error_code text
);
CREATE INDEX webhook_deliveries_ready ON webhook_deliveries (status, next_attempt_at);
RESET search_path;
