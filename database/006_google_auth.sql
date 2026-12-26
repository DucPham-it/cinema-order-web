BEGIN;

ALTER TABLE cinema_core.users
  ADD COLUMN google_sub TEXT,
  ADD CONSTRAINT users_google_sub_unique
    UNIQUE (google_sub),
  ADD CONSTRAINT users_google_customer_only
    CHECK (google_sub IS NULL OR role = 'customer');

COMMIT;