BEGIN;
SET LOCAL search_path = cinema_core, extensions, pg_catalog;
-- CATALOG VENUES BEGIN
INSERT INTO cinemas (id, name, address) VALUES
  (md5('cinema-demo:cinema:1')::uuid, 'Cinema Demo 1', 'Địa chỉ mẫu 1, TP HCM'),
  (md5('cinema-demo:cinema:2')::uuid, 'Cinema Demo 2', 'Địa chỉ mẫu 2, TP HCM'),
  (md5('cinema-demo:cinema:3')::uuid, 'Cinema Demo 3', 'Địa chỉ mẫu 3, TP HCM'),
  (md5('cinema-demo:cinema:4')::uuid, 'Cinema Demo 4', 'Địa chỉ mẫu 4, TP HCM'),
  (md5('cinema-demo:cinema:5')::uuid, 'Cinema Demo 5', 'Địa chỉ mẫu 5, TP HCM')
ON CONFLICT DO NOTHING;

INSERT INTO auditoriums (id, cinema_id, name) VALUES
  (md5('cinema-demo:room:1')::uuid, md5('cinema-demo:cinema:1')::uuid, 'Phòng 1'),
  (md5('cinema-demo:room:2')::uuid, md5('cinema-demo:cinema:2')::uuid, 'Phòng 1'),
  (md5('cinema-demo:room:3')::uuid, md5('cinema-demo:cinema:3')::uuid, 'Phòng 1'),
  (md5('cinema-demo:room:4')::uuid, md5('cinema-demo:cinema:4')::uuid, 'Phòng 1'),
  (md5('cinema-demo:room:5')::uuid, md5('cinema-demo:cinema:5')::uuid, 'Phòng 1')
ON CONFLICT DO NOTHING;

INSERT INTO seats (id, auditorium_id, row_label, seat_number, kind, x, y) VALUES
  (md5('cinema-demo:seat:1')::uuid, md5('cinema-demo:room:1')::uuid, 'A', 1, 'standard', 1, 1),
  (md5('cinema-demo:seat:2')::uuid, md5('cinema-demo:room:1')::uuid, 'A', 2, 'standard', 2, 1),
  (md5('cinema-demo:seat:3')::uuid, md5('cinema-demo:room:1')::uuid, 'A', 3, 'vip', 3, 1),
  (md5('cinema-demo:seat:4')::uuid, md5('cinema-demo:room:1')::uuid, 'A', 4, 'vip', 4, 1),
  (md5('cinema-demo:seat:5')::uuid, md5('cinema-demo:room:1')::uuid, 'A', 5, 'couple', 5, 1)
ON CONFLICT DO NOTHING;

-- CATALOG VENUES END
-- CATALOG SCHEDULE BEGIN
INSERT INTO movies (id, title, slug, synopsis, poster_url, trailer_url, duration_minutes, age_rating, release_date, status) VALUES
  (md5('cinema-demo:movie:1')::uuid, 'Mặt Trời', 'phim-demo-1', 'Phim minh họa', NULL, 'https://www.youtube.com/watch?v=DEMO_VIDEO1', 100, 'P', current_date - 7, 'now_showing'),
  (md5('cinema-demo:movie:2')::uuid, 'Đêm Mưa', 'phim-demo-2', 'Phim minh họa', NULL, NULL, 100, 'P', current_date - 7, 'now_showing'),
  (md5('cinema-demo:movie:3')::uuid, 'Đường Về', 'phim-demo-3', 'Phim minh họa', NULL, NULL, 100, 'P', current_date - 7, 'now_showing'),
  (md5('cinema-demo:movie:4')::uuid, 'Phía Chân Trời', 'phim-demo-4', 'Phim minh họa', NULL, NULL, 100, 'P', current_date - 7, 'now_showing'),
  (md5('cinema-demo:movie:5')::uuid, 'Ký Ức Mùa Hạ', 'phim-demo-5', 'Phim minh họa', NULL, NULL, 100, 'T13', current_date - 7, 'now_showing')
ON CONFLICT DO NOTHING;

INSERT INTO genres (id, name) VALUES
  (md5('cinema-demo:genre:1')::uuid, 'Phiêu lưu'),
  (md5('cinema-demo:genre:2')::uuid, 'Hành động'),
  (md5('cinema-demo:genre:3')::uuid, 'Hài'),
  (md5('cinema-demo:genre:4')::uuid, 'Tâm lý'),
  (md5('cinema-demo:genre:5')::uuid, 'Gia đình')
ON CONFLICT DO NOTHING;

INSERT INTO movie_genres (movie_id, genre_id) VALUES
  (md5('cinema-demo:movie:1')::uuid, md5('cinema-demo:genre:1')::uuid),
  (md5('cinema-demo:movie:2')::uuid, md5('cinema-demo:genre:2')::uuid),
  (md5('cinema-demo:movie:3')::uuid, md5('cinema-demo:genre:3')::uuid),
  (md5('cinema-demo:movie:4')::uuid, md5('cinema-demo:genre:4')::uuid),
  (md5('cinema-demo:movie:5')::uuid, md5('cinema-demo:genre:5')::uuid)
ON CONFLICT DO NOTHING;

INSERT INTO showtimes (id, movie_id, auditorium_id, format, starts_at, ends_at, status) VALUES
  (md5('cinema-demo:show:1')::uuid, md5('cinema-demo:movie:1')::uuid, md5('cinema-demo:room:1')::uuid, '2D', now() - interval '15 minutes', now() + interval '85 minutes', 'started'),
  (md5('cinema-demo:show:2')::uuid, md5('cinema-demo:movie:2')::uuid, md5('cinema-demo:room:1')::uuid, '2D', now() + interval '2 days', now() + interval '2 days 100 minutes', 'on_sale'),
  (md5('cinema-demo:show:3')::uuid, md5('cinema-demo:movie:3')::uuid, md5('cinema-demo:room:3')::uuid, '2D', now() + interval '3 days', now() + interval '3 days 100 minutes', 'draft'),
  (md5('cinema-demo:show:4')::uuid, md5('cinema-demo:movie:4')::uuid, md5('cinema-demo:room:4')::uuid, '3D', now() + interval '4 days', now() + interval '4 days 100 minutes', 'draft'),
  (md5('cinema-demo:show:5')::uuid, md5('cinema-demo:movie:5')::uuid, md5('cinema-demo:room:5')::uuid, 'IMAX', now() + interval '5 days', now() + interval '5 days 100 minutes', 'draft')
ON CONFLICT DO NOTHING;

INSERT INTO price_rules (id, cinema_id, format, seat_kind, amount_vnd) VALUES
  (md5('cinema-demo:price:1')::uuid, md5('cinema-demo:cinema:1')::uuid,  '2D', 'standard', 95000),
  (md5('cinema-demo:price:2')::uuid, md5('cinema-demo:cinema:1')::uuid,  '2D', 'vip', 130000),
  (md5('cinema-demo:price:3')::uuid, md5('cinema-demo:cinema:1')::uuid,  '2D', 'couple', 170000),
  (md5('cinema-demo:price:4')::uuid, md5('cinema-demo:cinema:4')::uuid,  '2D', 'standard', 90000),
  (md5('cinema-demo:price:5')::uuid, md5('cinema-demo:cinema:5')::uuid,  '2D', 'standard', 100000)
ON CONFLICT DO NOTHING;

INSERT INTO combos (id, cinema_id, name, price_vnd) VALUES
  (md5('cinema-demo:combo:1')::uuid, md5('cinema-demo:cinema:1')::uuid, 'Combo Bắp Nước 1', 65000),
  (md5('cinema-demo:combo:2')::uuid, md5('cinema-demo:cinema:1')::uuid, 'Combo Bắp Nước 2', 70000),
  (md5('cinema-demo:combo:3')::uuid, md5('cinema-demo:cinema:1')::uuid, 'Combo Bắp Nước 3', 75000),
  (md5('cinema-demo:combo:4')::uuid, md5('cinema-demo:cinema:1')::uuid, 'Combo Bắp Nước 4', 80000),
  (md5('cinema-demo:combo:5')::uuid, md5('cinema-demo:cinema:1')::uuid, 'Combo Bắp Nước 5', 85000)
ON CONFLICT DO NOTHING;

-- Initialize seats for demo showtimes
INSERT INTO showtime_seats (
    showtime_id,
    seat_id,
    auditorium_id,
    row_label,
    seat_number,
    segment_no,
    seat_kind,
    x,
    y,
    status
)
SELECT
    st.id,
    s.id,
    s.auditorium_id,
    s.row_label,
    s.seat_number,
    s.segment_no,
    s.kind,
    s.x,
    s.y,
    'available'
FROM showtimes st
JOIN seats s
    ON st.auditorium_id = s.auditorium_id
WHERE st.id IN (
    SELECT md5('cinema-demo:show:' || i)::uuid
    FROM generate_series(1, 5) AS i
)
ON CONFLICT (showtime_id, seat_id) DO NOTHING;
-- CATALOG SCHEDULE END
COMMIT;
