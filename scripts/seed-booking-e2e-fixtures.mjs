import { randomUUID } from "node:crypto";
import bcrypt from "bcrypt";
import knex from "knex";

const url = new URL(process.env.DATABASE_URL);
if (process.env.NODE_ENV !== "test" || !["postgresql:", "postgres:"].includes(url.protocol) ||
    !["db", "localhost", "127.0.0.1"].includes(url.hostname) || !url.pathname.endsWith("_test") ||
    url.search || url.hash) {
  throw new Error("N4 fixtures require an isolated PostgreSQL test database");
}
const password = process.env.TEST_SEED_PASSWORD;
if (!password || password.length < 8 || Buffer.byteLength(password) > 72) {
  throw new Error("Set TEST_SEED_PASSWORD for the disposable Customer accounts");
}
const passwordHash = await bcrypt.hash(password, 10);
const db = knex({ client: "pg", connection: url.href });

try {
  const env = await db.transaction(async trx => {
    const suffix = randomUUID();
    const now = (await trx.raw("SELECT now() AS now")).rows[0].now;
    const table = name => trx.withSchema("cinema_core").table(name);
    const customerEmail = `booking-customer-${suffix}@example.test`;
    const otherEmail = `booking-other-${suffix}@example.test`;
    await table("users").insert([customerEmail, otherEmail].map(email => ({
      email, role: "customer", full_name: "N4 Customer", password_hash: passwordHash, email_verified_at: now,
    })));
    const [cinema] = await table("cinemas").insert({ name: `W3 N4 ${suffix}`, address: "Test" }).returning("id");
    const [room] = await table("auditoriums").insert({ cinema_id: cinema.id, name: "E2E" }).returning("id");
    const [movie] = await table("movies").insert({
      title: "Booking E2E", slug: `booking-e2e-${suffix}`, synopsis: "", duration_minutes: 90,
      age_rating: "P", release_date: "2026-01-01", status: "now_showing",
    }).returning("id");
    const seats = await table("seats").insert([1, 2, 3, 4].map(number => ({
      auditorium_id: room.id, row_label: "A", seat_number: number, kind: "standard", x: number, y: 1,
    }))).returning(["id", "seat_number"]);
    await table("price_rules").insert([["2D", 95_000], ["3D", 0]].map(([format, amount]) => ({
      cinema_id: cinema.id, format, seat_kind: "standard", amount_vnd: amount,
    })));
    const fixtures = [["GUEST", "2D"], ["FREE", "3D"], ["CUSTOMER_PAID", "2D"], ["CUSTOMER_CANCEL", "2D"], ["CUSTOMER_PATCH", "2D"], ["CUSTOMER_FAILED", "2D"]];
    const settings = { E2E_BOOKING_CUSTOMER_EMAIL: customerEmail, E2E_BOOKING_OTHER_EMAIL: otherEmail };
    for (const [index, [name, format]] of fixtures.entries()) {
      const starts = new Date(now.getTime() + (48 + index * 4) * 3_600_000);
      const [showtime] = await table("showtimes").insert({
        movie_id: movie.id, auditorium_id: room.id, format, starts_at: starts,
        ends_at: new Date(starts.getTime() + 90 * 60_000), status: "on_sale",
      }).returning("id");
      await table("showtime_seats").insert(seats.map(seat => ({
        showtime_id: showtime.id, seat_id: seat.id, auditorium_id: room.id, row_label: "A",
        seat_number: seat.seat_number, segment_no: 1, seat_kind: "standard", x: seat.seat_number, y: 1,
      })));
      settings[`E2E_BOOKING_${name}_SHOWTIME_ID`] = showtime.id;
      settings[`E2E_BOOKING_${name}_SEAT`] = "A1";
      if (name === "CUSTOMER_PATCH") settings.E2E_BOOKING_CUSTOMER_PATCH_COMPETING_SEAT_ID = seats.find(seat => seat.seat_number === 4).id;
    }
    return settings;
  });
  for (const [key, value] of Object.entries(env)) console.log(`${key}=${value}`);
} finally {
  await db.destroy();
}
