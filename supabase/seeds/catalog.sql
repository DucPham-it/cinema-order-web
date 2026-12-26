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
-- Posters via TMDB and trailers from the official YouTube uploads.
INSERT INTO movies (id, title, slug, synopsis, poster_url, trailer_url, duration_minutes, age_rating, release_date, status) VALUES
  (md5('cinema-demo:movie:1')::uuid, 'Up', 'phim-demo-1', 'Carl buộc bóng bay vào căn nhà để đến Thác Thiên Đường. Cậu hướng đạo sinh Russell vô tình trở thành bạn đồng hành.', 'https://image.tmdb.org/t/p/w500/vpbaStTMt8qqXaEgnOR2EE4DNJk.jpg', 'https://www.youtube.com/watch?v=HWEW_qTLSEE', 96, 'P', '2009-05-29', 'now_showing'),
  (md5('cinema-demo:movie:2')::uuid, 'Incredibles 2', 'phim-demo-2', 'Khi Helen trở lại làm siêu anh hùng, Bob ở nhà chăm các con và khám phá những năng lực khó kiểm soát của bé Jack-Jack.', 'https://image.tmdb.org/t/p/w500/9lFKBtaVIhP7E2Pk0IY1CwTKTMZ.jpg', 'https://www.youtube.com/watch?v=i5qOzqD9Rms', 118, 'P', '2018-06-15', 'now_showing'),
  (md5('cinema-demo:movie:3')::uuid, 'Ratatouille', 'phim-demo-3', 'Chú chuột Rémy hợp tác với một phụ bếp vụng về để theo đuổi ước mơ nấu ăn trong một nhà hàng ở Paris.', 'https://image.tmdb.org/t/p/w500/t3vaWRPSf6WjDSamIkKDs1iQWna.jpg', 'https://www.youtube.com/watch?v=c3sBBRxDAqk', 111, 'P', '2007-06-29', 'now_showing'),
  (md5('cinema-demo:movie:4')::uuid, 'Inside Out', 'phim-demo-4', 'Riley chuyển đến thành phố mới. Bên trong tâm trí cô bé, Niềm Vui và Nỗi Buồn tìm cách giúp cô thích nghi với cuộc sống xa nhà.', 'https://image.tmdb.org/t/p/w500/2H1TmgdfNtsKlU9jKdeNyYL5y8T.jpg', 'https://www.youtube.com/watch?v=yRUAzGQ3nSY', 95, 'P', '2015-06-19', 'now_showing'),
  (md5('cinema-demo:movie:5')::uuid, 'Toy Story 4', 'phim-demo-5', 'Trong chuyến đi cùng gia đình Bonnie, Woody phải đưa món đồ chơi Forky trở về và bất ngờ gặp lại một người bạn cũ.', 'https://image.tmdb.org/t/p/w500/w9kR8qbmQ01HwnvK4alvnQ2ca0L.jpg', 'https://www.youtube.com/watch?v=wmiIUN-7qhE', 100, 'P', '2019-06-21', 'now_showing')
ON CONFLICT (id) DO UPDATE SET title = EXCLUDED.title, synopsis = EXCLUDED.synopsis,
  poster_url = EXCLUDED.poster_url, trailer_url = EXCLUDED.trailer_url, duration_minutes = EXCLUDED.duration_minutes,
  age_rating = EXCLUDED.age_rating, release_date = EXCLUDED.release_date
WHERE movies.slug = EXCLUDED.slug AND movies.synopsis = 'Phim minh họa' AND movies.poster_url IS NULL;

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
  (md5('cinema-demo:show:1')::uuid, md5('cinema-demo:movie:1')::uuid, md5('cinema-demo:room:1')::uuid, '2D', now() - interval '15 minutes', now() + interval '81 minutes', 'started'),
  (md5('cinema-demo:show:2')::uuid, md5('cinema-demo:movie:2')::uuid, md5('cinema-demo:room:1')::uuid, '2D', now() + interval '2 days', now() + interval '2 days 118 minutes', 'on_sale'),
  (md5('cinema-demo:show:3')::uuid, md5('cinema-demo:movie:3')::uuid, md5('cinema-demo:room:3')::uuid, '2D', now() + interval '3 days', now() + interval '3 days 111 minutes', 'draft'),
  (md5('cinema-demo:show:4')::uuid, md5('cinema-demo:movie:4')::uuid, md5('cinema-demo:room:4')::uuid, '3D', now() + interval '4 days', now() + interval '4 days 95 minutes', 'draft'),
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
