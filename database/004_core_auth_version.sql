-- Run on an existing Core database as the schema owner.
BEGIN;
ALTER TABLE cinema_core.users
  ADD COLUMN IF NOT EXISTS auth_version integer NOT NULL DEFAULT 1
  CHECK (auth_version >= 1);
COMMIT;
