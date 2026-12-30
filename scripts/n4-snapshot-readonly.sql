-- Run against Core with a role that can read the bookings and migration ledger.
-- Snapshot values may legitimately differ from today's catalog.
BEGIN READ ONLY;
SET LOCAL statement_timeout = '15s';

SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_schema = 'cinema_core' AND table_name = 'bookings'
  AND column_name IN ('movie_title_snapshot', 'cinema_name_snapshot',
                      'auditorium_name_snapshot', 'starts_at_snapshot')
ORDER BY column_name;

SELECT t.tgenabled, pg_get_triggerdef(t.oid) AS trigger_definition,
       pg_get_functiondef(t.tgfoid) AS function_definition
FROM pg_trigger AS t
JOIN pg_class AS c ON c.oid = t.tgrelid
JOIN pg_namespace AS n ON n.oid = c.relnamespace
WHERE n.nspname = 'cinema_core' AND c.relname = 'bookings'
  AND t.tgname = 'capture_booking_showtime' AND NOT t.tgisinternal;

SELECT count(*) AS bookings,
       count(*) FILTER (WHERE movie_title_snapshot IS NULL
                          OR cinema_name_snapshot IS NULL
                          OR auditorium_name_snapshot IS NULL
                          OR starts_at_snapshot IS NULL) AS missing_snapshots
FROM cinema_core.bookings;

SELECT version
FROM supabase_migrations.schema_migrations
WHERE version = '20261227000900';

ROLLBACK;
