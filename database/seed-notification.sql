-- Demo/test fixtures for the Notification schema after the Database Contract baseline.
BEGIN;

INSERT INTO cinema_notification.notification_jobs (
  idempotency_key,
  template,
  recipient,
  data,
  status,
  attempts,
  created_at,
  next_attempt_at,
  sent_at,
  last_error_code
) VALUES
  (
    md5('cinema-demo:n1:outbox:verify_email')::uuid::text,
    'verify_email',
    'user@cinema.example',
    '{}'::jsonb,
    'sent',
    1,
    TIMESTAMPTZ '2025-01-01 00:00:00+00',
    TIMESTAMPTZ '2025-01-01 00:00:00+00',
    TIMESTAMPTZ '2025-01-01 00:00:00+00',
    NULL
  ),
  (
    md5('cinema-demo:n1:outbox:reset_password')::uuid::text,
    'reset_password',
    'user@cinema.example',
    '{}'::jsonb,
    'failed',
    4,
    TIMESTAMPTZ '2025-01-01 00:00:00+00',
    TIMESTAMPTZ '2025-01-01 00:00:00+00' + INTERVAL '155 seconds',
    NULL,
    'MAIL_DELIVERY_FAILED'
  ),
  (
    md5('cinema-demo:outbox:1')::uuid::text,
    'ticket_issued',
    'user@cinema.example',
    jsonb_build_object(
      'bookingId', md5('cinema-demo:booking:1')::uuid,
      'seatLabels', jsonb_build_array('A1')
    ),
    'sent',
    1,
    TIMESTAMPTZ '2025-01-01 00:00:00+00',
    TIMESTAMPTZ '2025-01-01 00:00:00+00',
    TIMESTAMPTZ '2025-01-01 00:00:00+00',
    NULL
  )
ON CONFLICT (idempotency_key) DO NOTHING;

COMMIT;
