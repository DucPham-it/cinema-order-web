BEGIN;

CREATE TABLE cinema_core.google_login_challenges (
  nonce_hash TEXT PRIMARY KEY
    CHECK (nonce_hash ~ '^[a-f0-9]{64}$'),

  expires_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX google_login_challenges_expiry
ON cinema_core.google_login_challenges (expires_at);

GRANT SELECT, INSERT, DELETE
ON cinema_core.google_login_challenges
TO cinema_core_app;

COMMIT;