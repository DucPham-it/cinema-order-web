BEGIN;

CREATE TABLE cinema_core.movie_ratings (
  movie_id uuid NOT NULL REFERENCES cinema_core.movies(id),
  user_id uuid NOT NULL REFERENCES cinema_core.users(id),
  rating smallint NOT NULL CHECK (rating BETWEEN 1 AND 5),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (movie_id, user_id)
);

CREATE INDEX movie_ratings_user_idx
  ON cinema_core.movie_ratings (user_id, updated_at DESC);

GRANT SELECT, INSERT, UPDATE, DELETE
  ON cinema_core.movie_ratings
  TO cinema_core_app;

COMMIT;
