-- Run manually after importing cinestar_showtimes. Independent demo inventory.
BEGIN;
SET LOCAL search_path = cinema_core, pg_catalog;
CREATE TEMP TABLE demo_schedule ON COMMIT DROP AS
SELECT s.source_id AS id, s.movie_id, s.cinema_name, s.address, s.room,
       md5('cinestar-demo:' || s.cinema_name)::uuid AS cinema_id,
       md5('cinestar-demo:' || s.cinema_name || ':' || s.room)::uuid AS room_id,
       s.starts_at, s.starts_at + make_interval(mins => m.duration_minutes) AS ends_at
FROM cinestar_showtimes s
JOIN movies m ON m.id = s.movie_id AND m.status = 'now_showing'
JOIN cinestar_movies cm ON cm.movie_id = m.id AND cm.format = '2D'
WHERE s.starts_at > now();

INSERT INTO cinemas (id,name,address)
SELECT DISTINCT cinema_id, cinema_name || ' · Demo', address FROM demo_schedule
ON CONFLICT (id) DO NOTHING;

INSERT INTO auditoriums (id,cinema_id,name)
SELECT DISTINCT room_id,cinema_id,'Phòng ' || room FROM demo_schedule
ON CONFLICT (id) DO NOTHING;

-- Reuse observed seat labels only. Unobserved rooms have ten rows of twelve.
WITH layouts AS (
  SELECT DISTINCT ON (cinema_name,room) cinema_name, room, available_seats || booked_seats AS labels
  FROM cinestar_showtimes WHERE seats_observed_at IS NOT NULL
  ORDER BY cinema_name,room,seats_observed_at DESC
), positions AS (
  SELECT r.room_id, r.cinema_name, r.room, left(label,1) AS row_label, substr(label,2)::integer AS n
  FROM (SELECT DISTINCT room_id, cinema_name, room FROM demo_schedule) r
  LEFT JOIN layouts USING (cinema_name,room)
  CROSS JOIN LATERAL unnest(coalesce(labels, ARRAY(
    SELECT chr(65+i) || j::text FROM generate_series(0,9) i CROSS JOIN generate_series(1,12) j
  ))) AS label
)
INSERT INTO seats (auditorium_id,row_label,seat_number,segment_no,kind,x,y)
SELECT room_id,row_label,n,
       CASE WHEN room='05' AND row_label='L' AND n>=7 THEN 2 ELSE 1 END,
       CASE WHEN cinema_name LIKE 'Cinestar Satra%' AND
                   ((room='01' AND row_label='N') OR (room='03' AND row_label='O')) THEN 'couple'
            WHEN cinema_name LIKE 'Cinestar Hiệp Phú%' AND room='05'
                 AND row_label BETWEEN 'E' AND 'I' AND n BETWEEN 5 AND 11 THEN 'vip'
            ELSE 'standard' END,
       n-1,ascii(row_label)-65
FROM positions ON CONFLICT (auditorium_id,row_label,seat_number) DO NOTHING;

INSERT INTO price_rules (cinema_id,format,seat_kind,amount_vnd)
SELECT DISTINCT d.cinema_id,'2D',s.kind,79000
FROM demo_schedule d JOIN seats s ON s.auditorium_id=d.room_id
ON CONFLICT (cinema_id,format,seat_kind) WHERE active DO NOTHING;

INSERT INTO combos (cinema_id,name,price_vnd)
SELECT DISTINCT d.cinema_id,c.name,c.price
FROM demo_schedule d CROSS JOIN (VALUES
 ('Combo Gấu · 1 bắp phô mai, 1 Coke 22oz, 1 snack Thái',134000),
 ('Combo Có Gấu · 1 bắp phô mai caramel, 2 Coke 22oz, 1 snack Thái',144000),
 ('Combo Nhà Gấu · 2 bắp phô mai caramel, 4 Coke 22oz, 1 snack Thái',274000)
) c(name,price)
ON CONFLICT (cinema_id,name) DO NOTHING;

WITH added AS (
  INSERT INTO showtimes (id,movie_id,auditorium_id,format,starts_at,ends_at,status)
  SELECT id,movie_id,room_id,'2D',starts_at,ends_at,'on_sale' FROM demo_schedule
  ON CONFLICT (id) DO NOTHING RETURNING id,auditorium_id
)
INSERT INTO showtime_seats (showtime_id,seat_id,auditorium_id,row_label,seat_number,segment_no,seat_kind,x,y)
SELECT a.id,s.id,s.auditorium_id,s.row_label,s.seat_number,s.segment_no,s.kind,s.x,s.y
FROM added a JOIN seats s ON s.auditorium_id=a.auditorium_id AND s.is_active;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM demo_schedule d
    LEFT JOIN showtime_seats ss ON ss.showtime_id=d.id
    LEFT JOIN price_rules p ON p.cinema_id=d.cinema_id AND p.format='2D'
      AND p.seat_kind=ss.seat_kind AND p.active
    WHERE ss.seat_id IS NULL OR p.amount_vnd IS DISTINCT FROM 79000
  ) THEN RAISE EXCEPTION 'Missing seat inventory or unexpected demo price'; END IF;
END $$;
COMMIT;
