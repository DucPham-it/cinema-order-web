-- Reconstructed read-only diagnostic queries; not an exact export of original Knex SQL.
-- Production snapshot, 2026-12-28. Results change with data and NOW().
BEGIN READ ONLY;
EXPLAIN (ANALYZE, BUFFERS)
SELECT id,title,poster_url AS "posterUrl",status FROM cinema_core.movies WHERE status <> 'archived' AND status = 'now_showing' ORDER BY title,id LIMIT 100 OFFSET 0;
EXPLAIN (ANALYZE, BUFFERS)
SELECT count(*) FROM cinema_core.movies WHERE status <> 'archived' AND status = 'now_showing';
EXPLAIN (ANALYZE, BUFFERS)
SELECT id,name FROM cinema_core.genres ORDER BY name,id LIMIT 100 OFFSET 0;
EXPLAIN (ANALYZE, BUFFERS)
SELECT count(*) FROM cinema_core.genres;
-- Q5-Q7: reconstructed predicates and joins; projection may differ from original.
EXPLAIN (ANALYZE, BUFFERS)
SELECT s.* FROM cinema_core.showtimes s JOIN cinema_core.auditoriums a ON a.id=s.auditorium_id JOIN cinema_core.cinemas c ON c.id=a.cinema_id
WHERE s.status='on_sale' AND a.status='active' AND c.status='active' AND s.starts_at>NOW()
AND s.movie_id='e44d5df2-3d33-46a1-8b33-49a6efedd2fc' AND c.id='e523886c-7ce6-ed0f-8665-087f2c2c0aed'
AND s.starts_at >= TIMESTAMPTZ '2026-12-28 00:00:00+07' AND s.starts_at < TIMESTAMPTZ '2026-12-29 00:00:00+07' ORDER BY s.starts_at,s.id LIMIT 100 OFFSET 0;
EXPLAIN (ANALYZE, BUFFERS)
SELECT count(*) FROM cinema_core.showtimes s JOIN cinema_core.auditoriums a ON a.id=s.auditorium_id JOIN cinema_core.cinemas c ON c.id=a.cinema_id
WHERE s.status='on_sale' AND a.status='active' AND c.status='active' AND s.starts_at>NOW()
AND s.movie_id='e44d5df2-3d33-46a1-8b33-49a6efedd2fc' AND c.id='e523886c-7ce6-ed0f-8665-087f2c2c0aed'
AND s.starts_at >= TIMESTAMPTZ '2026-12-28 00:00:00+07' AND s.starts_at < TIMESTAMPTZ '2026-12-29 00:00:00+07';
EXPLAIN (ANALYZE, BUFFERS)
SELECT s.*,a.name FROM cinema_core.showtimes s JOIN cinema_core.auditoriums a ON a.id=s.auditorium_id JOIN cinema_core.cinemas c ON c.id=a.cinema_id
WHERE s.status='on_sale' AND a.status='active' AND c.status='active' AND s.starts_at>NOW() AND s.id='f56ce8d9-c7d1-4525-b18c-d0b9cad5f54f' LIMIT 1;
EXPLAIN (ANALYZE, BUFFERS)
SELECT stock.seat_id AS id, stock.seat_kind AS kind, stock.x, stock.y,
price.amount_vnd AS "priceVnd", stock.row_label AS "rowLabel", stock.seat_number AS "seatNumber", stock.segment_no AS "segmentNo",
CONCAT(stock.row_label, stock.seat_number) AS label,
CASE WHEN stock.status = 'held' AND stock.hold_expires_at <= NOW() THEN 'available' ELSE stock.status END AS status
FROM cinema_core.showtime_seats AS stock
LEFT JOIN cinema_core.price_rules AS price ON price.seat_kind=stock.seat_kind
AND price.cinema_id='e523886c-7ce6-ed0f-8665-087f2c2c0aed' AND price.format='2D' AND price.active=TRUE
WHERE stock.showtime_id='f56ce8d9-c7d1-4525-b18c-d0b9cad5f54f'
ORDER BY stock.row_label ASC, stock.segment_no ASC, stock.seat_number ASC;
ROLLBACK;
