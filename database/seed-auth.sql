-- Demo/test only. Run after seed-users.sql and the Core Database Contract baseline.
BEGIN;

SET LOCAL search_path = pg_catalog, extensions, public;
SET LOCAL TIME ZONE 'UTC';

-- Historical rotation: the old token was used and both tokens share the revoked family's deadline.
INSERT INTO cinema_core.refresh_sessions (id, user_id, family_id, token_hash, expires_at, used_at, revoked_at)
SELECT
  md5('cinema-demo:n1:refresh:' || fixture.generation)::uuid,
  md5('cinema-demo:user:2')::uuid,
  md5('cinema-demo:n1:refresh-family:customer')::uuid,
  encode(sha256(convert_to(translate(rtrim(encode(gen_random_bytes(32), 'base64'), '='), '+/', '-_'), 'UTF8')), 'hex'),
  TIMESTAMPTZ '2025-01-01 00:00:00+00' + INTERVAL '7 days',
  fixture.used_at,
  TIMESTAMPTZ '2025-01-01 00:10:00+00'
FROM (VALUES
  ('initial', TIMESTAMPTZ '2025-01-01 00:05:00+00'),
  ('rotated', NULL)
) AS fixture(generation, used_at)
ON CONFLICT (id) DO NOTHING;

-- Keep these historical event IDs and outcomes in sync with seed-notification.sql.
WITH fixtures AS (
  SELECT
    md5('cinema-demo:n1:token:' || entry.template)::uuid AS token_id,
    md5('cinema-demo:n1:outbox:' || entry.template)::uuid AS event_id,
    TIMESTAMPTZ '2025-01-01 00:00:00+00' AS issued_at,
    entry.*
  FROM (VALUES
    ('verify_email', INTERVAL '24 hours', TIMESTAMPTZ '2025-01-01 00:01:00+00', 'sent',   1, INTERVAL '0 seconds',   NULL),
    ('reset_password', INTERVAL '30 minutes', NULL,                             'failed', 4, INTERVAL '155 seconds', 'NOTIFICATION_HTTP_503')
  ) AS entry(template, ttl, used_at, status, attempts, retry_delay, last_error_code)
),
seeded_tokens AS (
  INSERT INTO cinema_core.email_tokens (id, user_id, purpose, token_hash, expires_at, used_at)
  SELECT
    token_id,
    md5('cinema-demo:user:2')::uuid,
    template,
    encode(sha256(convert_to(translate(rtrim(encode(gen_random_bytes(32), 'base64'), '='), '+/', '-_'), 'UTF8')), 'hex'),
    issued_at + ttl,
    used_at
  FROM fixtures
  ON CONFLICT (id) DO NOTHING
)
INSERT INTO cinema_core.outbox_events (
  id, kind, dedup_key, payload, status, attempts, next_attempt_at, created_at, last_error_code
)
SELECT
  event_id,
  'notification.send',
  token_id::text,
  jsonb_build_object(
    'template', template,
    'recipient', 'user@cinema.example',
    'emailTokenId', token_id,
    'expiresAt', issued_at + ttl
  ),
  status,
  attempts,
  issued_at + retry_delay,
  issued_at,
  last_error_code
FROM fixtures
ON CONFLICT (kind, dedup_key) DO NOTHING;

COMMIT;
