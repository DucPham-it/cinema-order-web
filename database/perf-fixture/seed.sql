-- Perf benchmark fixture (Tuần 2). Distinct IDs, does not modify demo seed.
-- Run on the Core database (cinema_core schema) for performance testing only.
BEGIN;
SET LOCAL search_path = cinema_core, extensions, public, pg_catalog;

INSERT INTO cinemas (id, name, address, status) VALUES
  ('11111111-1111-1111-1111-111111111111', 'Perf Cinema 1', 'Địa chỉ perf 1', 'active'),
  ('22222222-2222-2222-2222-222222222222', 'Perf Cinema 2', 'Địa chỉ perf 2', 'active')
ON CONFLICT DO NOTHING;

INSERT INTO auditoriums (id, cinema_id, name, status) VALUES
  ('11111111-1111-1111-1111-222222222222', '11111111-1111-1111-1111-111111111111', 'Phòng perf 1', 'active'),
  ('22222222-2222-2222-2222-111111111111', '22222222-2222-2222-2222-222222222222', 'Phòng perf 2', 'active')
ON CONFLICT DO NOTHING;

-- 60 seats per auditorium: rows A-J x seat_number 1-6
INSERT INTO seats (id, auditorium_id, row_label, seat_number, kind, x, y, is_active)
SELECT gen_random_uuid(), a.id, r.row, s.num,
  CASE WHEN s.num <= 2 THEN 'standard' WHEN s.num <= 4 THEN 'vip' ELSE 'couple' END,
  (s.num - 1) * 10, (array_position(ARRAY['A','B','C','D','E','F','G','H','I','J'], r.row) - 1) * 10, true
FROM auditoriums a
CROSS JOIN (VALUES ('A'),('B'),('C'),('D'),('E'),('F'),('G'),('H'),('I'),('J')) AS r(row)
CROSS JOIN generate_series(1, 6) AS s(num)
WHERE a.name LIKE 'Phòng perf %'
ON CONFLICT (auditorium_id, row_label, seat_number) DO NOTHING;

-- 30 movies (one fixed benchmark movie + 29 generated)
INSERT INTO movies (id, title, slug, synopsis, poster_url, trailer_url, duration_minutes, age_rating, release_date, status)
VALUES (
  '33333333-3333-3333-3333-333333333333',
  'Phim perf benchmark', 'phim-perf-benchmark', 'Synopsis perf benchmark',
  NULL, NULL, 100, 'P', '2026-12-10', 'now_showing'
)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO movies (id, title, slug, synopsis, poster_url, trailer_url, duration_minutes, age_rating, release_date, status)
SELECT gen_random_uuid(), 'Phim perf ' || g, 'phim-perf-' || g, 'Synopsis perf', NULL, NULL, 100, 'P', '2026-12-10', 'now_showing'
FROM generate_series(1, 29) AS g
ON CONFLICT (slug) DO NOTHING;

-- Price rules per cinema x format x seat kind
INSERT INTO price_rules (id, cinema_id, format, seat_kind, amount_vnd, active)
SELECT gen_random_uuid(), c.id, f.format, k.kind,
  CASE WHEN k.kind = 'standard' THEN 95000 WHEN k.kind = 'vip' THEN 130000 ELSE 170000 END, true
FROM cinemas c
CROSS JOIN (VALUES ('2D'), ('3D'), ('IMAX')) AS f(format)
CROSS JOIN (VALUES ('standard'), ('vip'), ('couple')) AS k(kind)
WHERE c.name LIKE 'Perf Cinema %'
ON CONFLICT (cinema_id, format, seat_kind) WHERE active DO NOTHING;

-- Combos
INSERT INTO combos (id, cinema_id, name, price_vnd, active)
SELECT gen_random_uuid(), c.id, 'Combo perf ' || n, 65000 + n * 5000, true
FROM cinemas c
CROSS JOIN generate_series(1, 3) AS n
WHERE c.name LIKE 'Perf Cinema %'
ON CONFLICT (cinema_id, name) DO NOTHING;

-- Benchmark showtime (fixed id): room 1, 08:00-09:40, on_sale
INSERT INTO showtimes (id, movie_id, auditorium_id, format, starts_at, ends_at, status)
VALUES (
  '44444444-4444-4444-4444-444444444444',
  '33333333-3333-3333-3333-333333333333',
  '11111111-1111-1111-1111-222222222222',
  '2D',
  TIMESTAMPTZ '2026-12-10 08:00:00+07',
  TIMESTAMPTZ '2026-12-10 09:40:00+07',
  'on_sale'
)
ON CONFLICT DO NOTHING;

-- Remaining 119 showtimes (59 room 1 from 10:00, 60 room 2 from 08:00), 100 min, every 120 min, on_sale
INSERT INTO showtimes (id, movie_id, auditorium_id, format, starts_at, ends_at, status)
SELECT gen_random_uuid(), m.id, a.id, '2D',
  (TIMESTAMPTZ '2026-12-10 08:00:00+07' + (g - 1) * INTERVAL '120 minutes'),
  (TIMESTAMPTZ '2026-12-10 08:00:00+07' + (g - 1) * INTERVAL '120 minutes' + INTERVAL '100 minutes'),
  'on_sale'
FROM auditoriums a
CROSS JOIN (SELECT id FROM movies WHERE slug = 'phim-perf-benchmark' LIMIT 1) m
CROSS JOIN generate_series(1, 60) AS g
WHERE a.name LIKE 'Phòng perf %'
  AND NOT (a.id = '11111111-1111-1111-1111-222222222222' AND g = 1)
ON CONFLICT DO NOTHING;

-- Seat snapshot for perf showtimes only (~120 x 60 = 7,200 rows)
-- Lọc chỉ suất trong phòng perf để không chạm showtimes demo khác nếu seed chạy trên DB đã có dữ liệu demo.
INSERT INTO showtime_seats (
  showtime_id, seat_id, auditorium_id, row_label, seat_number, segment_no, seat_kind, x, y, status
)
SELECT s.id, st.id, s.auditorium_id, st.row_label, st.seat_number, st.segment_no, st.kind, st.x, st.y, 'available'
FROM showtimes s
JOIN auditoriums a ON a.id = s.auditorium_id
JOIN seats st ON st.auditorium_id = s.auditorium_id AND st.is_active = true
WHERE a.name LIKE 'Phòng perf %'
ON CONFLICT (showtime_id, seat_id) DO NOTHING;

COMMIT;
