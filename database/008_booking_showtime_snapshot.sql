ALTER TABLE cinema_core.bookings
  ADD COLUMN movie_title_snapshot text,
  ADD COLUMN cinema_name_snapshot text,
  ADD COLUMN auditorium_name_snapshot text,
  ADD COLUMN starts_at_snapshot timestamptz;

-- Older bookings did not store these fields. Freeze the catalog values available at migration time.
UPDATE cinema_core.bookings AS b
SET movie_title_snapshot = m.title,
    cinema_name_snapshot = c.name,
    auditorium_name_snapshot = a.name,
    starts_at_snapshot = s.starts_at
FROM cinema_core.showtimes AS s
JOIN cinema_core.movies AS m ON m.id = s.movie_id
JOIN cinema_core.auditoriums AS a ON a.id = s.auditorium_id
JOIN cinema_core.cinemas AS c ON c.id = a.cinema_id
WHERE b.showtime_id = s.id;

ALTER TABLE cinema_core.bookings
  ALTER COLUMN movie_title_snapshot SET NOT NULL,
  ALTER COLUMN cinema_name_snapshot SET NOT NULL,
  ALTER COLUMN auditorium_name_snapshot SET NOT NULL,
  ALTER COLUMN starts_at_snapshot SET NOT NULL;

CREATE FUNCTION cinema_core.capture_booking_showtime() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog
AS $$
BEGIN
  SELECT m.title, c.name, a.name, s.starts_at
    INTO STRICT NEW.movie_title_snapshot, NEW.cinema_name_snapshot,
                NEW.auditorium_name_snapshot, NEW.starts_at_snapshot
  FROM cinema_core.showtimes AS s
  JOIN cinema_core.movies AS m ON m.id = s.movie_id
  JOIN cinema_core.auditoriums AS a ON a.id = s.auditorium_id
  JOIN cinema_core.cinemas AS c ON c.id = a.cinema_id
  WHERE s.id = NEW.showtime_id;
  RETURN NEW;
END;
$$;

CREATE TRIGGER capture_booking_showtime
  BEFORE INSERT ON cinema_core.bookings
  FOR EACH ROW EXECUTE FUNCTION cinema_core.capture_booking_showtime();
