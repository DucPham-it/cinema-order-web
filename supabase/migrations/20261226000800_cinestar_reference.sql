-- External schedules are observations, never inventory for our checkout.
CREATE TABLE cinema_core.cinestar_movies (
  movie_id uuid PRIMARY KEY REFERENCES cinema_core.movies(id) ON DELETE CASCADE,
  source_id uuid NOT NULL UNIQUE,
  original_title text,
  director text,
  actors text,
  country text,
  language text,
  format text,
  observed_at timestamptz NOT NULL
);
CREATE TABLE cinema_core.cinestar_showtimes (
  source_id uuid PRIMARY KEY,
  movie_id uuid NOT NULL REFERENCES cinema_core.cinestar_movies(movie_id) ON DELETE CASCADE,
  cinema_name text NOT NULL,
  address text NOT NULL,
  room text NOT NULL,
  starts_at timestamptz NOT NULL,
  observed_at timestamptz NOT NULL,
  seats_observed_at timestamptz,
  prices_vnd jsonb,
  available_seats text[],
  booked_seats text[]
);
GRANT SELECT, INSERT ON cinema_core.cinestar_movies, cinema_core.cinestar_showtimes TO cinema_core_app;
