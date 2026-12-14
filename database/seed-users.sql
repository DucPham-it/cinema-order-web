-- Demo/test only. Run after Catalog seeds demo cinemas 1 and 2.
-- Provide a bcrypt hash via the session setting cinema_seed.user_password_hash.
BEGIN;

DO $$
DECLARE
  demo_password_hash text := current_setting('cinema_seed.user_password_hash', true);
BEGIN
  IF demo_password_hash IS NULL
     OR demo_password_hash !~ '^\$2[ab]\$(0[4-9]|[12][0-9]|3[01])\$[./A-Za-z0-9]{53}$'
  THEN
    RAISE EXCEPTION 'Set cinema_seed.user_password_hash to a bcrypt hash for the demo accounts';
  END IF;
END
$$;

INSERT INTO cinema_core.users (
  id, email, password_hash, full_name, role, cinema_id, email_verified_at, auth_version, created_at
)
SELECT
  md5('cinema-demo:user:' || fixture.number)::uuid,
  fixture.email,
  current_setting('cinema_seed.user_password_hash'),
  fixture.full_name,
  fixture.role,
  md5('cinema-demo:cinema:' || fixture.cinema)::uuid,
  fixture.email_verified_at,
  1,
  TIMESTAMPTZ '2025-01-01 00:00:00+00'
FROM (VALUES
  (1, 'admin@cinema.example',      'Demo Admin',       'admin',    NULL, NULL),
  (2, 'user@cinema.example',       'Demo Customer',    'customer', NULL, TIMESTAMPTZ '2025-01-01 00:01:00+00'),
  (3, 'staff@cinema.example',      'Demo Staff 1',     'staff',    1,    NULL),
  (4, 'manager@cinema.example',    'Demo Manager 1',   'manager',  1,    NULL),
  (5, 'customer02@cinema.example', 'Demo Customer 02', 'customer', NULL, NULL),
  (6, 'staff02@cinema.example',    'Demo Staff 2',     'staff',    2,    NULL),
  (7, 'manager02@cinema.example',  'Demo Manager 2',   'manager',  2,    NULL)
) AS fixture(number, email, full_name, role, cinema, email_verified_at)
ON CONFLICT (id) DO NOTHING;

COMMIT;
