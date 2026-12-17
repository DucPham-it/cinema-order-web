// The event projection contains only events accepted by the Booking receiver.
// Aggregate money, tickets and capacity independently before joining by showtime.
const SALES_SQL = `
  WITH params AS (
    SELECT ?::date AS from_date, ?::date AS to_date, ?::uuid AS cinema_id,
           ?::uuid AS movie_id, ?::text AS grouping
  ), eligible AS (
    SELECT s.id,
      CASE p.grouping WHEN 'movie' THEN s.movie_id::text WHEN 'cinema' THEN a.cinema_id::text
        ELSE to_char(s.starts_at AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD') END AS group_key,
      CASE p.grouping WHEN 'movie' THEN m.title WHEN 'cinema' THEN c.name
        ELSE to_char(s.starts_at AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD') END AS label
    FROM cinema_core.showtimes s
    JOIN cinema_core.auditoriums a ON a.id = s.auditorium_id
    JOIN cinema_core.movies m ON m.id = s.movie_id
    JOIN cinema_core.cinemas c ON c.id = a.cinema_id
    CROSS JOIN params p
    WHERE s.status IN ('on_sale', 'started', 'completed')
      AND s.starts_at >= (p.from_date::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh')
      AND s.starts_at < ((p.to_date + 1)::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh')
      AND (p.cinema_id IS NULL OR a.cinema_id = p.cinema_id)
      AND (p.movie_id IS NULL OR s.movie_id = p.movie_id)
  ), selected_bookings AS (
    SELECT b.id, b.showtime_id, b.total_vnd
    FROM cinema_core.bookings b JOIN eligible s ON s.id = b.showtime_id
  ), economic_events AS (
    SELECT DISTINCT b.id AS booking_id, e.payment_id, e.refund_id, e.kind
    FROM selected_bookings b
    JOIN cinema_core.payment_attempts a ON a.booking_id = b.id
    JOIN cinema_core.processed_payment_events e ON e.payment_attempt_id = a.id
    WHERE e.kind IN ('payment.succeeded', 'refund.succeeded')
      AND e.payment_id = a.external_payment_id AND e.currency = 'VND'
      AND e.amount_vnd = a.amount_vnd AND e.amount_vnd = b.total_vnd
  ), event_net AS (
    SELECT booking_id, sum(CASE kind WHEN 'payment.succeeded' THEN 1 ELSE -1 END) AS factor
    FROM economic_events GROUP BY booking_id
  ), seat_prices AS (
    SELECT s.booking_id, sum(s.price_vnd) AS amount FROM cinema_core.booking_seats s
    JOIN event_net e ON e.booking_id = s.booking_id GROUP BY s.booking_id
  ), combo_prices AS (
    SELECT c.booking_id, sum(c.unit_price_vnd::numeric * c.quantity) AS amount FROM cinema_core.booking_combos c
    JOIN event_net e ON e.booking_id = c.booking_id GROUP BY c.booking_id
  ), revenue AS (
    SELECT b.showtime_id, sum(coalesce(s.amount, 0) * e.factor) AS tickets,
           sum(coalesce(c.amount, 0) * e.factor) AS combos
    FROM event_net e JOIN selected_bookings b ON b.id = e.booking_id
    LEFT JOIN seat_prices s ON s.booking_id = b.id
    LEFT JOIN combo_prices c ON c.booking_id = b.id
    WHERE coalesce(s.amount, 0) + coalesce(c.amount, 0) = b.total_vnd
    GROUP BY b.showtime_id
  ), ticket_counts AS (
    SELECT b.showtime_id, count(*) AS issued, count(*) FILTER (WHERE t.status = 'void') AS cancelled,
           count(*) FILTER (WHERE t.status IN ('valid', 'checked_in')) AS active
    FROM selected_bookings b JOIN cinema_core.tickets t ON t.booking_id = b.id
    GROUP BY b.showtime_id
  ), capacity AS (
    SELECT ss.showtime_id, count(*) AS capacity
    FROM cinema_core.showtime_seats ss JOIN eligible s ON s.id = ss.showtime_id
    GROUP BY ss.showtime_id
  ), metrics AS (
    SELECT s.group_key, s.label, r.tickets, r.combos, t.issued, t.cancelled, t.active, cap.capacity
    FROM eligible s JOIN capacity cap ON cap.showtime_id = s.id
    LEFT JOIN revenue r ON r.showtime_id = s.id
    LEFT JOIN ticket_counts t ON t.showtime_id = s.id
  ), grouped AS (
    SELECT group_key, left(max(label), 200) AS label, sum(tickets) AS tickets, sum(combos) AS combos,
           sum(issued) AS issued, sum(cancelled) AS cancelled, sum(active) AS active, sum(capacity) AS capacity
    FROM metrics GROUP BY GROUPING SETS ((group_key), ())
  )
  SELECT *, (SELECT count(*) FROM grouped WHERE group_key IS NOT NULL) AS group_count
  FROM grouped WHERE group_key IS NULL
  UNION ALL
  SELECT * FROM (
    SELECT *, NULL::bigint AS group_count FROM grouped WHERE group_key IS NOT NULL
    ORDER BY group_key LIMIT ? OFFSET ?
  ) page
  ORDER BY group_key NULLS FIRST
`;

export function createReportingRepository(db) {
  return {
    async readSales({ fromDate, toDate, cinemaId, movieId, groupBy, page, pageSize }) {
      const { rows: [summary, ...groups] } = await db.raw(SALES_SQL, [
        fromDate, toDate, cinemaId ?? null, movieId ?? null, groupBy, pageSize, (page - 1) * pageSize,
      ]);
      return { summary, groups };
    },
  };
}
