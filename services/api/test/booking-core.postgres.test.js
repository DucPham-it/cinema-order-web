import {
  randomBytes,
  randomUUID,
  generateKeyPairSync,
} from "node:crypto";
import { createPaymentClient }
  from "../src/modules/booking/payment-client.js";
import knex from "knex";
import request from "supertest";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { createApp } from "../../../packages/server/http.js";
import { createCoreRoutes } from "../src/app.js";
import { createAuthMiddleware, readAccessConfig } from "../src/modules/auth/middleware.js";
import { createBookingOutboxWorker } from "../src/modules/booking/outbox-worker.js";
import { createBookingRepository } from "../src/modules/booking/repository.js";

const databaseUrl = process.env.TEST_DATABASE_URL;
if (databaseUrl) {
  const url = new URL(databaseUrl);
  if (!["postgres:", "postgresql:"].includes(url.protocol)
      || !["localhost", "127.0.0.1"].includes(url.hostname)
      || !url.pathname.endsWith("_test")) {
    throw new Error("Use a dedicated local PostgreSQL test database");
  }
}

const webOrigin = "http://localhost:4180";
const ticketPrice = 80_000;
const contact = { name: "Linh Nguyen", email: "linh.nguyen@example.test", phone: "0901234567" };
const availableSeat = { status: "available", hold_id: null, hold_expires_at: null, booking_id: null };

describe.skipIf(!databaseUrl)("Booking Core on PostgreSQL", () => {
  let db;
  let fixtures;
  let showtime;
  let api;
  let customerTokens;
  let invalidToken;
  const publishSeatUpdate = vi.fn();

  let paymentFetch;
  let paymentClient;

  const paymentKeys = generateKeyPairSync("ed25519");

  const paymentEnv = {
    PAYMENT_BASE_URL: "https://payment.example.test/api/v1",
    CORE_TO_PAYMENT_API_KEY: "test-only-".repeat(5),
    SERVICE_TOKEN_ISSUER: "cinema-services",
    CORE_SERVICE_PRIVATE_KEY: paymentKeys.privateKey.export({
      type: "pkcs8",
      format: "pem",
    }),
  };

  function table(name, connection = db) {
    return connection.withSchema("cinema_core").from(name);
  }

  async function insert(trx, name, values) {
    const [row] = await table(name, trx).insert(values).returning("*");
    return row;
  }

  beforeAll(async () => {
    for (const name of ["JWT_ACCESS_SECRET", "CORE_CREDENTIAL_KEY", "CORE_OUTBOX_KEY", "TICKET_SECRET"]) {
      vi.stubEnv(name, randomBytes(32).toString("base64"));
    }
    db = knex({ client: "pg", connection: databaseUrl, pool: { min: 0, max: 6 } });
    fixtures = await db.transaction(async (trx) => {
      const suffix = randomUUID();
      const cinema = await insert(trx, "cinemas", { name: `Booking Core ${suffix}`, address: "Test" });
      const auditorium = await insert(trx, "auditoriums", { cinema_id: cinema.id, name: "Room A" });
      const movie = await insert(trx, "movies", {
        title: "Booking Core", slug: suffix, synopsis: "", duration_minutes: 90,
        age_rating: "P", release_date: "2026-01-01", status: "now_showing",
      });
      const seats = [];
      for (const [number, kind, amount] of [[1, "standard", ticketPrice], [2, "vip", 0]]) {
        seats.push(await insert(trx, "seats", {
          auditorium_id: auditorium.id, row_label: "A", seat_number: number, kind, x: number, y: 1,
        }));
        await insert(trx, "price_rules", {
          cinema_id: cinema.id, format: "2D", seat_kind: kind, amount_vnd: amount,
        });
      }
      const customers = [];
      for (const name of ["Owner", "Other"]) {
        customers.push(await insert(trx, "users", {
          role: "customer", email: `${name.toLowerCase()}-${suffix}@example.test`,
          full_name: name, password_hash: "integration-fixture", email_verified_at: new Date(),
        }));
      }
      return { cinema, auditorium, movie, seats, customers };
    });
    const auth = createAuthMiddleware({ db });
    customerTokens = await Promise.all(fixtures.customers.map((user) => auth.issueAccessToken(user)));
    const wrongAccess = readAccessConfig({ ...process.env, JWT_ACCESS_SECRET: randomBytes(32).toString("base64") });
    invalidToken = await createAuthMiddleware({ db, access: wrongAccess }).issueAccessToken(fixtures.customers[0]);
  });

  beforeEach(async () => {
    publishSeatUpdate.mockReset();
    showtime = await db.transaction(async (trx) => {
      const { auditorium, movie, seats } = fixtures;
      const show = await insert(trx, "showtimes", {
        movie_id: movie.id, auditorium_id: auditorium.id, format: "2D", status: "on_sale",
        starts_at: trx.raw("clock_timestamp() + interval '4 hours'"),
        ends_at: trx.raw("clock_timestamp() + interval '5 hours 30 minutes'"),
      });
      await table("showtime_seats", trx).insert(seats.map((seat) => ({
        showtime_id: show.id, seat_id: seat.id, auditorium_id: auditorium.id,
        row_label: seat.row_label, seat_number: seat.seat_number, segment_no: 1,
        seat_kind: seat.kind, x: seat.x, y: seat.y,
      })));
      return show;
    });
    paymentFetch = vi.fn();

  paymentClient = createPaymentClient({
    env: paymentEnv,
    fetchImpl: paymentFetch,
  });

    api = request(createApp({
      serviceName: "booking-core-test",
      logLevel: "silent",
      webOrigin,

      ...createCoreRoutes({
        db,
        config: { webOrigin },
        paymentClient,
        publishSeatUpdate,
      }),
    }));
  });

  afterEach(async () => {
    if (!showtime) return;
    const showtimeId = showtime.id;
    showtime = undefined;
    await db.transaction(async (trx) => {
      const where = { showtime_id: showtimeId };
      const bookingIds = await table("bookings", trx).where(where).pluck("id");
      await table("outbox_events", trx)
        .where({ kind: "payment.create" })
        .whereIn(
          "dedup_key",
          bookingIds.map(id => `payment_create:${id}`),
        )
        .delete();

      await table("payment_attempts", trx)
        .whereIn("booking_id", bookingIds)
        .delete();
      await table("outbox_events", trx).where({ kind: "notification.send" })
        .whereIn("dedup_key", bookingIds.map((id) => `ticket_issued:${id}`)).delete();
      await table("tickets", trx).whereIn("booking_id", bookingIds).delete();
      await table("booking_seats", trx).where(where).delete();
      await table("showtime_seats", trx).where(where).delete();
      await table("bookings", trx).where(where).delete();
      await table("seat_holds", trx).where(where).delete();
      await table("showtimes", trx).where({ id: showtimeId }).delete();
    });
  });

  afterAll(async () => {
    try {
      if (fixtures) {
        const { auditorium, cinema, movie, customers } = fixtures;
        await db.transaction(async (trx) => {
          await table("users", trx).whereIn("id", customers.map(({ id }) => id)).delete();
          await table("seats", trx).where({ auditorium_id: auditorium.id }).delete();
          await table("price_rules", trx).where({ cinema_id: cinema.id }).delete();
          await table("auditoriums", trx).where({ id: auditorium.id }).delete();
          await table("movies", trx).where({ id: movie.id }).delete();
          await table("cinemas", trx).where({ id: cinema.id }).delete();
        });
      }
    } finally {
      vi.unstubAllEnvs();
      await db?.destroy();
    }
  });

  function createHold(seatId = fixtures.seats[0].id, { token } = {}) {
    const call = api.post(`/api/v1/showtimes/${showtime.id}/holds`)
      .set("Idempotency-Key", randomUUID())
      .set("X-Guest-Session", randomUUID());
    if (token) call.set("Authorization", `Bearer ${token}`);
    return call.send({ seatIds: [seatId] });
  }

  function createBooking(hold, { token, holdToken = hold.holdToken } = {}) {
    const call = api.post("/api/v1/bookings");
    if (token) call.set("Authorization", `Bearer ${token}`);
    else call.set("X-Hold-Token", holdToken);
    return call.send({ holdId: hold.id, holdVersion: hold.version, contact });
  }

  async function bookAsGuest() {
    const { body: { data: hold } } = await createHold().expect(201);
    const { body: { data } } = await createBooking(hold).expect(201);
    return data;
  }


  function initiatePayment(booking) {
  return api
    .post(`/api/v1/bookings/${booking.id}/payments`)
    .set("X-Booking-Code", booking.bookingCode);
  }

  function mockPaymentSuccess(paymentId = randomUUID()) {
  paymentFetch.mockImplementation(async (url, options) => {
    const body = JSON.parse(options.body);

    return Response.json({
      success: true,
      statusCode: 201,
      message: "Created",
      data: {
        id: paymentId,
        attemptRef: body.attemptRef,
        bookingRef: body.bookingRef,
        amountVnd: body.amountVnd,
        currency: body.currency,
        expiresAt: body.expiresAt,
        status: "pending",
      },
    }, { status: 201 });
  });

  return paymentId;
}

function paymentOutbox(bookingId) {
  return table("outbox_events").where({
    kind: "payment.create",
    dedup_key: `payment_create:${bookingId}`,
  });
}
  function lookup(bookingCode) {
    return api.post("/api/v1/bookings/lookup").send({ bookingCode });
  }

  function seatState(seatId = fixtures.seats[0].id) {
    return table("showtime_seats").where({ showtime_id: showtime.id, seat_id: seatId }).first();
  }

  async function setHoldExpiry(holdId, interval) {
    return db.transaction(async (trx) => {
      const [{ expires_at: expiresAt }] = await table("seat_holds", trx).where({ id: holdId })
        .update({ expires_at: trx.raw("clock_timestamp() + ?::interval", [interval]) }).returning("expires_at");
      await table("showtime_seats", trx).where({ showtime_id: showtime.id, hold_id: holdId })
        .update({ hold_expires_at: expiresAt });
      return expiresAt;
    });
  }

  test("publishes once for a multi-seat hold, then once for a change and a release", async () => {
    const [first, second] = fixtures.seats;
    const key = randomUUID();
    const guest = randomUUID();
    const reserve = () => api.post(`/api/v1/showtimes/${showtime.id}/holds`)
      .set("Idempotency-Key", key).set("X-Guest-Session", guest).send({ seatIds: [first.id, second.id] });
    const committed = Promise.withResolvers();
    publishSeatUpdate.mockImplementationOnce(async () => {
      const rows = await table("showtime_seats").where({ showtime_id: showtime.id }).orderBy("seat_number");
      committed.resolve(rows.map(row => row.status));
    });

    const { body: { data: hold } } = await reserve().expect(201);
    expect(await committed.promise).toEqual(["held", "held"]);
    expect(publishSeatUpdate).toHaveBeenCalledExactlyOnceWith(showtime.id);

    publishSeatUpdate.mockClear();
    await reserve().expect(201);
    await createHold(first.id).expect(409);
    await api.get(`/api/v1/showtimes/${showtime.id}/seats`).expect(200);
    const patch = (version, seatIds) => api.patch(`/api/v1/holds/${hold.id}`)
      .set("X-Hold-Token", hold.holdToken).send({ expectedVersion: version, seatIds });
    await patch(hold.version, [first.id, second.id]).expect(200);
    expect(publishSeatUpdate).not.toHaveBeenCalled();
    await patch(hold.version, [second.id]).expect(200);
    expect(publishSeatUpdate).toHaveBeenCalledExactlyOnceWith(showtime.id);
    publishSeatUpdate.mockClear();
    await patch(hold.version, [first.id]).expect(409);
    expect(publishSeatUpdate).not.toHaveBeenCalled();
    await api.delete(`/api/v1/holds/${hold.id}`).set("X-Hold-Token", hold.holdToken).expect(200);
    expect(publishSeatUpdate).toHaveBeenCalledExactlyOnceWith(showtime.id);
  });

  test("suppresses rolled back writes and isolates publisher failures from committed releases", async () => {
    const { body: { data: hold } } = await createHold().expect(201);
    publishSeatUpdate.mockClear();
    const repository = createBookingRepository(db, { publishSeatUpdate });
    await expect(repository.withLockedShowtime(showtime.id, async ({ trx }) => {
      await repository.releaseSeatsForHold(trx, { showtimeId: showtime.id, holdId: hold.id });
      throw new Error("rollback fixture");
    })).rejects.toThrow("rollback fixture");
    expect(publishSeatUpdate).not.toHaveBeenCalled();
    expect((await seatState()).status).toBe("held");
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      publishSeatUpdate.mockImplementationOnce(() => { throw new Error("broadcast fixture"); });
      await api.delete(`/api/v1/holds/${hold.id}`).set("X-Hold-Token", hold.holdToken).expect(200);
      expect((await seatState()).status).toBe("available");
      expect(warn).toHaveBeenCalledExactlyOnceWith("Seat update publication failed after commit");
    } finally {
      warn.mockRestore();
    }
  });

  test.each(["hold", "booking"])("publishes lazy %s expiry only when it releases a row", async (kind) => {
    const { body: { data: hold } } = await createHold().expect(201);
    publishSeatUpdate.mockClear();
    if (kind === "booking") {
      const { body: { data: booking } } = await createBooking(hold).expect(201);
      expect(publishSeatUpdate).not.toHaveBeenCalled();
      await table("bookings").where({ id: booking.id }).update({
        expires_at: db.raw("clock_timestamp() - interval '1 second'"),
      });
    }
    await setHoldExpiry(hold.id, "-1 second");
    await api.get(`/api/v1/showtimes/${showtime.id}/seats`).expect(200);
    expect(publishSeatUpdate).not.toHaveBeenCalled();
    expect((await seatState()).status).toBe("held");
    const repository = createBookingRepository(db, { publishSeatUpdate });
    const expire = () => repository.withLockedShowtime(showtime.id, ({ trx, dbNow }) =>
      repository.expireStaleForShowtime(trx, showtime.id, dbNow));
    await expire();
    expect((await seatState()).status).toBe("available");
    expect(publishSeatUpdate).toHaveBeenCalledExactlyOnceWith(showtime.id);
    await expire();
    expect(publishSeatUpdate).toHaveBeenCalledTimes(1);
  });

  test.each(["guest", "customer"])(
    "uses PostgreSQL time for %s booking expiry when Core clock is behind",
    async (actor) => {
      const token =
        actor === "customer" ? customerTokens[0] : undefined;

      const { body: { data: hold } } =
        await createHold(fixtures.seats[0].id, {
          token,
        }).expect(201);

      const { body: { data: booking } } =
        await createBooking(hold, {
          token,
        }).expect(201);

      expect(booking.status).toBe("pending_payment");

      // Đặt thời hạn bằng thời gian hiện tại của PostgreSQL.
      const [updated] = await table("bookings")
        .where({ id: booking.id })
        .update({
          expires_at: db.fn.now(),
        })
        .returning("expires_at");

      // Giả lập đồng hồ Core API chậm hơn DB 30 giây.
      const clock = vi.spyOn(Date, "now").mockReturnValue(
        new Date(updated.expires_at).getTime() - 30000,
      );

      try {
        const result = actor === "guest"
          ? await lookup(booking.bookingCode).expect(200)
          : await api
              .get(`/api/v1/bookings/${booking.id}`)
              .set("Authorization", `Bearer ${token}`)
              .expect(200);

        expect(result.body.data.status).toBe("expired");

        // Kiểm tra trạng thái thực tế trong DB.
        const saved = await table("bookings")
          .where({ id: booking.id })
          .first();

        expect(saved.status).toBe("expired");

        // Ghế phải được giải phóng.
        expect(await seatState()).toMatchObject(
          availableSeat,
        );
      } finally {
        clock.mockRestore();
      }
    },
);

  test("customer history reports overdue pending bookings as expired before opening details", async () => {
    const token = customerTokens[0];
    const history = (query = {}) => api.get("/api/v1/me/bookings").query(query).set("Authorization", `Bearer ${token}`).expect(200);
    const reserve = async seat => {
      const { body: { data: hold } } = await createHold(seat.id, { token }).expect(201);
      const { body: { data: booking } } = await createBooking(hold, { token }).expect(201);
      return booking.id;
    };
    const freeId = await reserve(fixtures.seats[1]);
    const paidId = await reserve(fixtures.seats[0]);
    const before = await history();
    expect(before.body.data.items).toContainEqual(expect.objectContaining({
      id: paidId, status: "pending_payment", startsAt: new Date(showtime.starts_at).toISOString(),
      cinemaName: fixtures.cinema.name, seatLabels: ["A1"],
    }));

    await table("bookings").whereIn("id", [paidId, freeId]).update({ expires_at: db.fn.now() });
    const after = await history();
    expect(after.body.data.items).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: paidId, status: "expired" }),
      expect.objectContaining({ id: freeId, status: "confirmed" }),
    ]));
    const filtered = await history({ status: "expired", pageSize: 1 });
    expect(filtered.body.data.pagination.total).toBe(1);
    expect(filtered.body.data.items).toEqual([expect.objectContaining({ id: paidId, status: "expired" })]);
    const detail = await api.get(`/api/v1/bookings/${paidId}`).set("Authorization", `Bearer ${token}`).expect(200);
    expect(detail.body.data.status).toBe("expired");
  });

  test("booking creation, history and ticket details retain the booked showtime after catalog edits", async () => {
    const token = customerTokens[0];
    const { body: { data: hold } } = await createHold(fixtures.seats[1].id, { token }).expect(201);
    const { body: { data: booking } } = await createBooking(hold, { token }).expect(201);
    const snapshot = {
      movieTitle: fixtures.movie.title,
      cinemaName: fixtures.cinema.name,
      startsAt: new Date(showtime.starts_at).toISOString(),
    };
    expect(booking.showtime).toMatchObject({ ...snapshot, auditoriumName: fixtures.auditorium.name });
    try {
      await db.transaction(async trx => {
        await table("movies", trx).where({ id: fixtures.movie.id }).update({ title: "Edited title" });
        await table("cinemas", trx).where({ id: fixtures.cinema.id }).update({ name: "Edited cinema" });
        await table("auditoriums", trx).where({ id: fixtures.auditorium.id }).update({ name: "Edited auditorium" });
        await table("showtimes", trx).where({ id: showtime.id }).update({
          starts_at: trx.raw("starts_at + interval '1 day'"),
          ends_at: trx.raw("ends_at + interval '1 day'"),
        });
      });
      const history = await api.get("/api/v1/me/bookings").set("Authorization", `Bearer ${token}`).expect(200);
      expect(history.body.data.items).toContainEqual(expect.objectContaining({ id: booking.id, ...snapshot }));
      const detail = await api.get(`/api/v1/bookings/${booking.id}`).set("Authorization", `Bearer ${token}`).expect(200);
      expect(detail.body.data.showtime).toMatchObject({ ...snapshot, auditoriumName: fixtures.auditorium.name });
      expect(detail.body.data.tickets).toHaveLength(1);
    } finally {
      await db.transaction(async trx => {
        await table("movies", trx).where({ id: fixtures.movie.id }).update({ title: fixtures.movie.title });
        await table("cinemas", trx).where({ id: fixtures.cinema.id }).update({ name: fixtures.cinema.name });
        await table("auditoriums", trx).where({ id: fixtures.auditorium.id }).update({ name: fixtures.auditorium.name });
      });
    }
  });

  test("listCustomerBookings handles empty history, out-of-range page, and bookings with seatLabels", async () => {
    const token = customerTokens[1];
    const history = (query = {}) =>
      api.get("/api/v1/me/bookings").query(query).set("Authorization", `Bearer ${token}`).expect(200);

    // 1. Customer with zero bookings
    const emptyRes = await history();
    expect(emptyRes.body.data).toEqual({
      items: [],
      pagination: { page: 1, pageSize: 20, total: 0 },
    });

    // 2. Create two bookings (first free/confirmed so customer can create a second pending booking)
    const { body: { data: hold1 } } = await createHold(fixtures.seats[1].id, { token }).expect(201);
    const { body: { data: booking1 } } = await createBooking(hold1, { token }).expect(201);

    const { body: { data: hold2 } } = await createHold(fixtures.seats[0].id, { token }).expect(201);
    const { body: { data: booking2 } } = await createBooking(hold2, { token }).expect(201);

    // 3. Full list includes exact seatLabels, snapshot fields, and pagination.total
    const populatedRes = await history({ page: 1, pageSize: 20 });
    expect(populatedRes.body.data.pagination).toEqual({ page: 1, pageSize: 20, total: 2 });
    expect(populatedRes.body.data.items).toHaveLength(2);
    expect(populatedRes.body.data.items).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: booking1.id,
          showtimeId: showtime.id,
          status: booking1.status,
          totalVnd: booking1.totalVnd,
          movieTitle: fixtures.movie.title,
          cinemaName: fixtures.cinema.name,
          seatLabels: ["A2"],
        }),
        expect.objectContaining({
          id: booking2.id,
          showtimeId: showtime.id,
          status: booking2.status,
          totalVnd: booking2.totalVnd,
          movieTitle: fixtures.movie.title,
          cinemaName: fixtures.cinema.name,
          seatLabels: ["A1"],
        }),
      ]),
    );

    // 4. Page beyond total records returns empty items while preserving accurate pagination.total
    const beyondRes = await history({ page: 5, pageSize: 20 });
    expect(beyondRes.body.data).toEqual({
      items: [],
      pagination: { page: 5, pageSize: 20, total: 2 },
    });
  });

  test.each(["admin", "manager"])(
  "operations bookings reports overdue bookings and filters correctly for %s",
    async (role) => {
      const actor = await insert(db, "users", {
        role,
        cinema_id: role === "manager" ? fixtures.cinema.id : null,
        email: `${role}-${randomUUID()}@example.test`,
        full_name: `Test ${role}`,
        password_hash: "integration-fixture",
        email_verified_at: new Date(),
      });

      try {
        const auth = createAuthMiddleware({ db });
        const token = await auth.issueAccessToken(actor);

        const list = (params = {}) =>
          api.get("/api/v1/operations/bookings")
            .set("Authorization", `Bearer ${token}`)
            .query({
              showtimeId: showtime.id,
              ...params,
            })
            .expect(200);

        const customerToken = customerTokens[0];

        const reserve = async seat => {
          const { body: { data: hold } } =
            await createHold(seat.id, {
              token: customerToken,
            }).expect(201);

          const { body: { data: booking } } =
            await createBooking(hold, {
              token: customerToken,
            }).expect(201);

          return booking.id;
        };

        // Tạo một đơn miễn phí và một đơn chờ thanh toán.
        const freeId = await reserve(fixtures.seats[1]);
        const paidId = await reserve(fixtures.seats[0]);

        // Trước khi hết hạn.
        const before = await list({
          status: "pending_payment",
        });

        expect(before.body.data.pagination.total).toBe(1);

        expect(before.body.data.items).toContainEqual(
          expect.objectContaining({
            id: paidId,
            status: "pending_payment",
          }),
        );

        // Giả lập cả hai đơn đã qua thời hạn thanh toán.
        await table("bookings")
          .whereIn("id", [paidId, freeId])
          .update({ expires_at: db.fn.now() });

        // Danh sách không lọc trạng thái.
        const all = await list();

        expect(all.body.data.pagination.total).toBe(2);

        expect(all.body.data.items).toEqual(
          expect.arrayContaining([
            expect.objectContaining({
              id: paidId,
              status: "expired",
            }),
            expect.objectContaining({
              id: freeId,
              status: "confirmed",
            }),
          ]),
        );

        // Không còn đơn chờ thanh toán.
        const pending = await list({
          status: "pending_payment",
        });

        expect(pending.body.data.items).toEqual([]);
        expect(pending.body.data.pagination.total).toBe(0);

        // Lọc đơn hết hạn.
        const expired = await list({
          status: "expired",
          page: 1,
          pageSize: 1,
        });

        expect(expired.body.data.pagination.total).toBe(1);

        expect(expired.body.data.items).toEqual([
          expect.objectContaining({
            id: paidId,
            status: "expired",
          }),
        ]);

        // Trang thứ hai phải rỗng nhưng total vẫn đúng.
        const nextPage = await list({
          status: "expired",
          page: 2,
          pageSize: 1,
        });

        expect(nextPage.body.data.items).toEqual([]);
        expect(nextPage.body.data.pagination.total).toBe(1);

        // Đơn đã xác nhận không bị chuyển thành expired.
        const confirmed = await list({
          status: "confirmed",
        });

        expect(confirmed.body.data.pagination.total).toBe(1);

        expect(confirmed.body.data.items).toContainEqual(
          expect.objectContaining({
            id: freeId,
            status: "confirmed",
          }),
        );

        // Manager không được truy vấn rạp khác.
        if (role === "manager") {
          await api.get("/api/v1/operations/bookings")
            .set("Authorization", `Bearer ${token}`)
            .query({ cinemaId: randomUUID() })
            .expect(403);
        }
      } finally {
        await table("users").where({ id: actor.id }).delete();
      }
    },
  );

  describe("seat holds", () => {
    test("creates a guest hold and reserves the seat (201)", async () => {
      const seatId = fixtures.seats[0].id;
      const { body: { data } } = await createHold(seatId).expect(201);
      expect(data).toMatchObject({
        showtimeId: showtime.id, seatIds: [seatId], version: 1, holdToken: expect.any(String),
      });
      expect(await table("seat_holds").where({ id: data.id }).first()).toMatchObject({
        showtime_id: showtime.id, status: "active", customer_id: null, expires_at: new Date(data.expiresAt),
      });
      expect(await seatState()).toMatchObject({
        status: "held", hold_id: data.id, hold_expires_at: new Date(data.expiresAt),
      });
    });

    test("W3-N1-AC18: Hold limiter blocks request 31 without mutating DB", async () => {
      const firstSeat = fixtures.seats[0].id;
      const secondSeat = fixtures.seats[1].id;

      // Request 1: giữ ghế thành công
      const first = await createHold(firstSeat).expect(201);

      // Request 2–30: ghế đã được giữ
      for (let i = 1; i < 30; i++) {
        const conflict = await createHold(firstSeat).expect(409);
        expect(conflict.body.error.code).toBe("SEAT_UNAVAILABLE");
      }

      const before = await seatState(secondSeat);
      expect(before).toMatchObject(availableSeat);

      // Request 31: yêu cầu hợp lệ nhưng đã vượt giới hạn
      const blocked = await createHold(secondSeat).expect(429);
      expect(blocked.body.error.code).toBe("RATE_LIMITED");
      expect(Number(blocked.headers["retry-after"])).toBeGreaterThan(0);
      expect(blocked.headers["x-request-id"]).toBeTruthy();

      // Ghế thứ hai không bị thay đổi
      expect(await seatState(secondSeat)).toEqual(before);

      // Không tạo thêm Hold
      const holds = await table("seat_holds")
        .where({ showtime_id: showtime.id })
        .pluck("id");
      expect(holds).toEqual([first.body.data.id]);

      // Không tạo Booking
      const bookings = await table("bookings").where({ showtime_id: showtime.id });
      expect(bookings).toHaveLength(0);

      // Không trả credential của Hold trước đó
      expect(blocked.text).not.toContain(first.body.data.holdToken);
    }, 20000);

    test("allows only one of two guests competing for the same seat (201 and 409)", async () => {
      const responses = await Promise.all([createHold(), createHold()]);
      expect(responses.map(({ status }) => status).sort()).toEqual([201, 409]);
      const winner = responses.find(({ status }) => status === 201).body.data;
      expect(responses.find(({ status }) => status === 409).body.error.code).toBe("SEAT_UNAVAILABLE");
      expect(await table("seat_holds").where({ showtime_id: showtime.id }).pluck("id")).toEqual([winner.id]);
      expect(await seatState()).toMatchObject({ status: "held", hold_id: winner.id });
    });

    test("changes seats without extending the hold TTL", async () => {
      const { body: { data: hold } } = await createHold().expect(201);
      const expiresAt = await setHoldExpiry(hold.id, "2 minutes");
      const nextSeat = fixtures.seats[1].id;
      const { body: { data } } = await api.patch(`/api/v1/holds/${hold.id}`)
        .set("X-Hold-Token", hold.holdToken).send({ seatIds: [nextSeat], expectedVersion: hold.version }).expect(200);

      expect(data).toMatchObject({ seatIds: [nextSeat], version: 2, expiresAt: expiresAt.toISOString() });
      expect(await table("seat_holds").where({ id: hold.id }).first()).toMatchObject({ version: 2, expires_at: expiresAt });
      expect(await seatState()).toMatchObject(availableSeat);
      expect(await seatState(nextSeat)).toMatchObject({ status: "held", hold_id: hold.id, hold_expires_at: expiresAt });
    });

    test("releases a guest hold and returns the seat", async () => {
      const { body: { data: hold } } = await createHold().expect(201);
      const { body: { data } } = await api.delete(`/api/v1/holds/${hold.id}`)
        .set("X-Hold-Token", hold.holdToken).expect(200);
      expect(data).toEqual({ id: hold.id, status: "released" });
      expect(await table("seat_holds").where({ id: hold.id }).first()).toMatchObject({ status: "released" });
      expect(await seatState()).toMatchObject(availableSeat);
    });

    test("rejects checkout of an expired hold and allows the seat to be held again", async () => {
      const { body: { data: hold } } = await createHold().expect(201);
      await setHoldExpiry(hold.id, "-1 minute");

      const expired = await createBooking(hold).expect(409);
      expect(expired.body.error.code).toBe("HOLD_EXPIRED");
      expect(await table("bookings").where({ hold_id: hold.id })).toHaveLength(0);

      const { body: { data: replacement } } = await createHold().expect(201);
      expect(replacement.id).not.toBe(hold.id);
      expect(await table("seat_holds").where({ id: hold.id }).first()).toMatchObject({ status: "expired" });
      expect(await seatState()).toMatchObject({ status: "held", hold_id: replacement.id });
    });
  });

  describe("bookings", () => {
    test("creates a pending booking from a guest hold (201)", async () => {
      const { body: { data: hold } } = await createHold().expect(201);
      const { body: { data } } = await createBooking(hold).expect(201);

      expect(data).toMatchObject({
        status: "pending_payment", paymentRequired: true, totalVnd: ticketPrice, bookingCode: expect.any(String),
      });
      expect(await table("bookings").where({ id: data.id }).first()).toMatchObject({
        hold_id: hold.id, showtime_id: showtime.id, status: "pending_payment",
      });
      expect(await table("seat_holds").where({ id: hold.id }).first()).toMatchObject({ status: "converted" });
      expect(await seatState()).toMatchObject({ status: "held", booking_id: data.id });
    });

    test("replays concurrent checkout requests as a single booking", async () => {
      const { body: { data: hold } } = await createHold().expect(201);
      const [first, second] = await Promise.all([
        createBooking(hold).expect(201),
        createBooking(hold).expect(201),
      ]);
      expect(second.body.data).toEqual(first.body.data);
      const bookingId = first.body.data.id;
      expect(await table("bookings").where({ showtime_id: showtime.id }).pluck("id")).toEqual([bookingId]);
      expect(await table("booking_seats").where({ booking_id: bookingId }).pluck("seat_id")).toEqual(hold.seatIds);
    });

    test("issues a valid ticket immediately for a zero-VND booking", async () => {
      const freeSeat = fixtures.seats[1].id;
      const { body: { data: hold } } = await createHold(freeSeat).expect(201);
      publishSeatUpdate.mockClear();
      const { body: { data } } = await createBooking(hold).expect(201);
      expect(publishSeatUpdate).toHaveBeenCalledExactlyOnceWith(showtime.id);

      expect(data).toMatchObject({ status: "confirmed", totalVnd: 0, paymentRequired: false });
      expect(data.tickets).toEqual([{
        id: expect.any(String), seatLabel: "A2", status: "valid", qrToken: expect.stringMatching(/^[ABCDEFGHJKMNPQRTUVWXY346789]{8}$/),
      }]);
      expect(await table("bookings").where({ id: data.id }).first()).toMatchObject({ status: "confirmed" });
      expect(await table("tickets").where({ booking_id: data.id }).select("id", "seat_id", "status")).toEqual([
        { id: data.tickets[0].id, seat_id: freeSeat, status: "valid" },
      ]);
      expect(await table("payment_attempts").where({ booking_id: data.id })).toHaveLength(0);
      expect(await seatState(freeSeat)).toMatchObject({ status: "sold", booking_id: data.id });
    });

    test("queues one ticket_issued notification for a free booking, including checkout replay", async () => {
      const { body: { data: hold } } = await createHold(fixtures.seats[1].id).expect(201);
      const { body: { data: booking } } = await createBooking(hold).expect(201);
      expect(booking).toMatchObject({ status: "confirmed", totalVnd: 0 });
      const [ticket] = booking.tickets;

      const notifications = () => table("outbox_events")
        .where({ kind: "notification.send" }).whereRaw("payload->>'bookingId' = ?", [booking.id]);
      const queued = await notifications();
      expect(queued).toHaveLength(1);
      expect(queued[0]).toMatchObject({
        dedup_key: `ticket_issued:${booking.id}`, status: "pending", attempts: 0,
      });
      expect(queued[0].payload).toEqual({
        template: "ticket_issued", bookingId: booking.id, recipient: contact.email, isGuest: true,
        tickets: [{ ticketId: ticket.id, seatLabel: ticket.seatLabel }],
      });

      const replay = await createBooking(hold).expect(201);
      expect(replay.body.data).toEqual(booking);
      expect(await notifications()).toEqual(queued);
    });

    test("looks up the correct guest booking by bookingCode", async () => {
      const booking = await bookAsGuest();
      const { body: { data } } = await lookup(booking.bookingCode).expect(200);
      expect(data).toMatchObject({
        id: booking.id, showtimeId: showtime.id, status: booking.status, totalVnd: booking.totalVnd, seats: booking.seats,
      });
      expect((await lookup(randomUUID()).expect(404)).body.error.code).toBe("NOT_FOUND");
    });

    test("cancels an unpaid booking and makes the seat bookable again", async () => {
      const booking = await bookAsGuest();
      expect(booking.status).toBe("pending_payment");
      publishSeatUpdate.mockClear();
      const { body: { data } } = await api.post(`/api/v1/bookings/${booking.id}/cancellations`)
        .set("X-Booking-Code", booking.bookingCode).expect(200);
      expect(data).toMatchObject({ status: "cancelled" });
      expect(await table("bookings").where({ id: booking.id }).first()).toMatchObject({ status: "cancelled" });
      expect(await seatState()).toMatchObject(availableSeat);
      expect(publishSeatUpdate).toHaveBeenCalledExactlyOnceWith(showtime.id);
      await createHold().expect(201);
    });
  });

  describe("Core security", () => {

    test.each(["staff", "manager", "admin"])(
      "W3-N1-AC03: %s cannot hold seats or checkout",
      async (role) => {
        const user = await insert(db, "users", {
          role,
          cinema_id: role === "admin" ? null : fixtures.cinema.id,
          email: `${role}-ac03-${randomUUID()}@example.test`,
          full_name: `AC03 ${role}`,
          password_hash: "integration-fixture",
          email_verified_at: null,
        });

        try {
          const auth = createAuthMiddleware({ db });
          const token = await auth.issueAccessToken(user);

          // Confirm the JWT is valid.
          await api.get("/api/v1/me")
            .set("Authorization", `Bearer ${token}`)
            .expect(200);

          // Operational roles cannot hold seats.
          const deniedHold = await createHold(
            fixtures.seats[0].id,
            { token },
          ).expect(403);

          expect(deniedHold.body.error.code).toBe("FORBIDDEN");

          expect(await seatState()).toMatchObject(availableSeat);

          expect(
            await table("seat_holds")
              .where({ showtime_id: showtime.id }),
          ).toHaveLength(0);

          // Create a valid hold as a guest.
          const {
            body: { data: hold },
          } = await createHold().expect(201);

          // Operational roles cannot checkout.
          const deniedBooking = await createBooking(
            hold,
            { token },
          ).expect(403);

          expect(deniedBooking.body.error.code).toBe("FORBIDDEN");

          // Ensure denied requests do not modify booking state.
          expect(
            await table("bookings")
              .where({ hold_id: hold.id }),
          ).toHaveLength(0);

          expect(await seatState()).toMatchObject({
            status: "held",
            hold_id: hold.id,
            booking_id: null,
          });
        } finally {
          await table("users").where({ id: user.id }).delete();
        }
      },
    );

    test("W3-N1-AC18: Concurrent staff check-ins are limited per account on real Core", async () => {
      const staff = await insert(db, "users", {
        role: "staff",
        cinema_id: fixtures.cinema.id,
        email: `staff-ac18-${randomUUID()}@example.test`,
        full_name: "AC18 Staff",
        password_hash: "integration-fixture",
        email_verified_at: new Date(),
      });

      try {
        const auth = createAuthMiddleware({ db });
        const token = await auth.issueAccessToken(staff);

        const logs = [];
        const logStream = {
          write(chunk) {
            logs.push(chunk.toString());
          },
        };

        const loggedApi = request(createApp({
          serviceName: "ac18-security-test",
          logLevel: "info",
          logStream,
          webOrigin,
          ...createCoreRoutes({
            db,
            config: { webOrigin },
          }),
        }));

        const checkIn = () =>
          loggedApi
            .post("/api/v1/ticket-check-ins")
            .set("Authorization", `Bearer ${token}`)
            .send({ qrToken: "INVALID!" });

        // Gửi đồng thời 9 request
        const responses = await Promise.all(
          Array.from({ length: 9 }, () => checkIn()),
        );

        const invalid = responses.filter((res) => res.status === 422);
        const blocked = responses.filter((res) => res.status === 429);

        // Chỉ 5 request được xử lý
        expect(invalid).toHaveLength(5);
        expect(blocked).toHaveLength(4);

        for (const res of blocked) {
          expect(res.body.error.code).toBe("RATE_LIMITED");
          expect(Number(res.headers["retry-after"])).toBeGreaterThan(0);
          expect(res.headers["x-request-id"]).toBeTruthy();
          expect(res.text).not.toContain(token);
        }

        // Request tiếp theo vẫn bị chặn
        await checkIn().expect(429);

        // 1. Tạo booking miễn phí và nhận vé hợp lệ
        const freeSeat = fixtures.seats[1].id;
        const { body: { data: hold } } =
          await createHold(freeSeat).expect(201);

        const { body: { data: booking } } =
          await createBooking(hold).expect(201);

        const ticket = booking.tickets[0];
        expect(ticket.status).toBe("valid");
        expect(booking.status).toBe("confirmed");

        // 2. Đưa suất chiếu vào check-in window
        await table("showtimes")
          .where({ id: showtime.id })
          .update({
            starts_at: db.raw("clock_timestamp() + interval '15 minutes'"),
            ends_at: db.raw("clock_timestamp() + interval '105 minutes'"),
          });

        // 3. Snapshot DB trước và sau request
        async function snapshot() {
          return {
            ticket: await table("tickets").where({ id: ticket.id }).first(),
            booking: await table("bookings").where({ id: booking.id }).first(),
            checkIns: await table("ticket_check_ins").where({ ticket_id: ticket.id }),
          };
        }

        try {
          const before = await snapshot();
          expect(before.ticket.status).toBe("valid");
          expect(before.checkIns).toHaveLength(0);

          // 4. Dùng vé hợp lệ nhưng account đã bị rate limit
          const blockedCheckIn = await loggedApi
            .post("/api/v1/ticket-check-ins")
            .set("Authorization", `Bearer ${token}`)
            .send({ qrToken: ticket.qrToken })
            .expect(429);

          expect(blockedCheckIn.body.error.code).toBe("RATE_LIMITED");
          expect(blockedCheckIn.text).not.toContain(token);
          expect(blockedCheckIn.text).not.toContain(ticket.qrToken);

          // 5. Xác minh DB không thay đổi
          const after = await snapshot();
          expect(after).toEqual(before);

          // Verify that the 429 request was actually logged
          const entries = logs.flatMap((chunk) =>
            chunk.trim().split("\n").filter(Boolean).map(JSON.parse),
          );
          expect(entries.some((entry) =>
            entry.req?.id === blockedCheckIn.headers["x-request-id"] &&
            entry.res?.statusCode === 429,
          )).toBe(true);

          // Verify that sensitive data is not logged
          const output = logs.join("");
          expect(output.includes(token)).toBe(false);
          expect(output.includes(ticket.qrToken)).toBe(false);
          expect(output.includes("Bearer ")).toBe(false);

          // 6. Khởi tạo Core instance mới
          const restartedApi = request(createApp({
            serviceName: "booking-core-test",
            logLevel: "silent",
            webOrigin,
            ...createCoreRoutes({
              db,
              config: { webOrigin },
            }),
          }));

          // 7. Cùng Staff, cùng vé, Core mới phải cho phép check-in
          await restartedApi
            .post("/api/v1/ticket-check-ins")
            .set("Authorization", `Bearer ${token}`)
            .send({ qrToken: ticket.qrToken })
            .expect(201);

          const finalState = await snapshot();
          expect(finalState.ticket.status).toBe("checked_in");
          expect(finalState.checkIns).toHaveLength(1);
        } finally {
          // Cleanup để tránh lỗi foreign key
          await table("ticket_check_ins").where({ ticket_id: ticket.id }).delete();
        }
      } finally {
        await table("users").where({ id: staff.id }).delete();
      }
    });


    test("W3-N1-AC09: rejects tampered JWT payload", async () => {
      const [header, payload, signature] =
        customerTokens[0].split(".");

      const claims = JSON.parse(
        Buffer.from(payload, "base64url").toString("utf8"),
      );

      // Modify the subject without re-signing the JWT.
      claims.sub = fixtures.customers[1].id;

      const tamperedPayload = Buffer.from(
        JSON.stringify(claims),
      ).toString("base64url");

      const tamperedToken =
        `${header}.${tamperedPayload}.${signature}`;

      const response = await api.get("/api/v1/me")
        .set("Authorization", `Bearer ${tamperedToken}`)
        .expect(401);

      expect(response.body.error.code)
        .toBe("UNAUTHENTICATED");
    });

    test("W3-N1-AC09: rejects unsigned JWT with alg none", async () => {
      const [, payload] = customerTokens[0].split(".");

      const header = Buffer.from(
        JSON.stringify({
          alg: "none",
          typ: "JWT",
        }),
      ).toString("base64url");

      const unsignedToken = `${header}.${payload}.`;

      const response = await api.get("/api/v1/me")
        .set("Authorization", `Bearer ${unsignedToken}`)
        .expect(401);

      expect(response.body.error.code)
        .toBe("UNAUTHENTICATED");
    });


    test("W3-N1-AC02: real JWT role and cinema scope", async () => {
      const suffix = randomUUID();

      // Create isolated fixtures for another cinema.
      const other = await db.transaction(async (trx) => {
        const cinema = await insert(trx, "cinemas", {
          name: `AC02 Cinema B ${suffix}`,
          address: "Test",
        });

        const auditorium = await insert(trx, "auditoriums", {
          cinema_id: cinema.id,
          name: "Room B",
        });

        const show = await insert(trx, "showtimes", {
          movie_id: fixtures.movie.id,
          auditorium_id: auditorium.id,
          format: "2D",
          status: "draft",
          starts_at: trx.raw(
            "clock_timestamp() + interval '4 hours'",
          ),
          ends_at: trx.raw(
            "clock_timestamp() + interval '5 hours 30 minutes'",
          ),
        });

        const users = [];

        for (const role of ["staff", "manager"]) {
          users.push(await insert(trx, "users", {
            role,
            cinema_id: fixtures.cinema.id,
            email: `${role}-ac02-${suffix}@example.test`,
            full_name: `AC02 ${role}`,
            password_hash: "integration-fixture",
            email_verified_at: null,
          }));
        }

        return { cinema, auditorium, show, users };
      });

      try {
        const auth = createAuthMiddleware({ db });
        const path = "/api/v1/operations/showtimes";

        const before = await table("showtimes")
          .whereIn("id", [showtime.id, other.show.id])
          .orderBy("id");

        // Guest: 401.
        await api.get(path).expect(401);

        // Customer: 403.
        await api.get(path)
          .set("Authorization", `Bearer ${customerTokens[0]}`)
          .expect(403);

        const [staffToken, managerToken] = await Promise.all(
          other.users.map((user) => auth.issueAccessToken(user)),
        );

        for (const token of [staffToken, managerToken]) {
          // Default list must be scoped to Cinema A.
          const allowed = await api.get(path)
            .set("Authorization", `Bearer ${token}`)
            .expect(200);

          const items = allowed.body.data.items;

          expect(items.length).toBeGreaterThan(0);

          expect(items.some(
            (item) => item.id === showtime.id,
          )).toBe(true);

          expect(items.every(
            (item) => item.cinemaId === fixtures.cinema.id,
          )).toBe(true);

          expect(items.some(
            (item) => item.id === other.show.id,
          )).toBe(false);

          // Explicitly requesting Cinema B is forbidden.
          await api.get(path)
            .query({ cinemaId: other.cinema.id })
            .set("Authorization", `Bearer ${token}`)
            .expect(403);
        }

        const body = {
          movieId: fixtures.movie.id,
          auditoriumId: fixtures.auditorium.id,
          startsAt: new Date(
            Date.now() + 86400000,
          ).toISOString(),
          format: "2D",
        };

        // Staff cannot create or edit showtimes.
        await api.post(path)
          .set("Authorization", `Bearer ${staffToken}`)
          .send(body)
          .expect(403);

        await api.put(`${path}/${showtime.id}`)
          .set("Authorization", `Bearer ${staffToken}`)
          .send(body)
          .expect(403);

        await api.delete(`${path}/${showtime.id}`)
          .set("Authorization", `Bearer ${staffToken}`)
          .expect(403);

        await api.put(`${path}/${showtime.id}/status`)
          .set("Authorization", `Bearer ${staffToken}`)
          .send({ status: "started" })
          .expect(403);

        // Manager cannot create at Cinema B.
        await api.post(path)
          .set("Authorization", `Bearer ${managerToken}`)
          .send({
            ...body,
            auditoriumId: other.auditorium.id,
          })
          .expect(404);

        // Manager cannot move a showtime to Cinema B.
        await api.put(`${path}/${showtime.id}`)
          .set("Authorization", `Bearer ${managerToken}`)
          .send({
            ...body,
            auditoriumId: other.auditorium.id,
          })
          .expect(404);

        // Manager cannot modify another cinema's showtime.
        await api.put(`${path}/${other.show.id}`)
          .set("Authorization", `Bearer ${managerToken}`)
          .send(body)
          .expect(404);

        await api.delete(`${path}/${other.show.id}`)
          .set("Authorization", `Bearer ${managerToken}`)
          .expect(404);

        await api.put(`${path}/${other.show.id}/status`)
          .set("Authorization", `Bearer ${managerToken}`)
          .send({ status: "on_sale" })
          .expect(404);

        // Verify denied requests did not modify showtimes.
        const after = await table("showtimes")
          .whereIn("id", [showtime.id, other.show.id])
          .orderBy("id");

        expect(after).toEqual(before);
      } finally {
        await db.transaction(async (trx) => {
          await table("users", trx)
            .whereIn("id", other.users.map((user) => user.id))
            .delete();

          await table("showtimes", trx)
            .where({ auditorium_id: other.auditorium.id })
            .delete();

          await table("auditoriums", trx)
            .where({ id: other.auditorium.id })
            .delete();

          await table("cinemas", trx)
            .where({ id: other.cinema.id })
            .delete();
        });
      }
    });


    test("rejects a JWT with an invalid signature (401)", async () => {
      const response = await createHold(fixtures.seats[0].id, { token: invalidToken }).expect(401);
      expect(response.body.error.code).toBe("UNAUTHENTICATED");
      expect(await seatState()).toMatchObject(availableSeat);
      expect(await table("seat_holds").where({ showtime_id: showtime.id })).toHaveLength(0);
    });

    test("returns 404 when another customer requests the owner's booking", async () => {
      const [owner, other] = customerTokens;
      const { body: { data: hold } } = await createHold(fixtures.seats[0].id, { token: owner }).expect(201);
      const { body: { data: booking } } = await createBooking(hold, { token: owner }).expect(201);
      const path = `/api/v1/bookings/${booking.id}`;

      const allowed = await api.get(path).set("Authorization", `Bearer ${owner}`).expect(200);
      expect(allowed.body.data.id).toBe(booking.id);
      const denied = await api.get(path).set("Authorization", `Bearer ${other}`).expect(404);
      expect(denied.body.error.code).toBe("NOT_FOUND");
    });

    test("returns 404 when a guest tries to check out with the wrong holdToken", async () => {
      const { body: { data: hold } } = await createHold().expect(201);
      const denied = await createBooking(hold, { holdToken: randomUUID() }).expect(404);
      expect(denied.body.error.code).toBe("NOT_FOUND");
      expect(await table("bookings").where({ hold_id: hold.id })).toHaveLength(0);
      expect(await seatState()).toMatchObject({ status: "held", hold_id: hold.id, booking_id: null });
    });

    test("masks personal information in the guest lookup response", async () => {
      const booking = await bookAsGuest();
      const response = await lookup(booking.bookingCode).expect(200);
      expect(response.body.data.contact).toEqual({ name: "Linh N***", email: "l***@example.test", phone: "******4567" });
      for (const value of Object.values(contact)) expect(response.text).not.toContain(value);
    });

    test("rate-limits booking lookups on the Core Router (429)", async () => {
      const booking = await bookAsGuest();
      for (let count = 0; count < 10; count++) await lookup(booking.bookingCode).expect(200);

      const blocked = await lookup(booking.bookingCode).expect(429);
      expect(blocked.body.error.code).toBe("RATE_LIMITED");
      expect(Number(blocked.headers["retry-after"])).toBeGreaterThan(0);
    });
  });

  test("serves the live Booking OpenAPI contract and loads it in Swagger UI", async () => {
    const spec = await api.get("/openapi.json").expect(200).expect("Content-Type", /json/);
    expect(spec.body.servers).toContainEqual({ url: "/api/v1" });
    const operations = [
      ["/showtimes/{showtimeId}/holds", "post", "post_showtimes_showtimeId_holds", "201"],
      ["/holds/{holdId}", "patch", "patch_holds_holdId", "200"],
      ["/holds/{holdId}", "delete", "delete_holds_holdId", "200"],
      ["/bookings", "post", "post_bookings", "201"],
      ["/bookings/lookup", "post", "post_bookings_lookup", "200"],
      ["/bookings/{bookingId}", "get", "get_bookings_bookingId", "200"],
      ["/bookings/{bookingId}/cancellations", "post", "post_bookings_bookingId_cancellations", "200"],
    ];

    const docs = await api.get("/docs/").expect(200).expect("Content-Type", /html/);
    expect(docs.text).toContain('id="swagger-ui"');
    expect(docs.text).toContain('src="./swagger-ui-init.js"');
    const init = await api.get("/docs/swagger-ui-init.js").expect(200).expect("Content-Type", /javascript/);
    for (const [path, method, operationId, status] of operations) {
      const operation = spec.body.paths[path]?.[method];
      expect(operation?.operationId).toBe(operationId);
      expect(operation.responses[status]).toBeDefined();
      expect(init.text).toContain(`"operationId": "${operationId}"`);
    }
  });
  describe("Booking - Payment integration", () => {
  test("creates payment and saves external payment ID", async () => {
    const externalId = mockPaymentSuccess();

    const booking = await bookAsGuest();

    expect(paymentFetch).not.toHaveBeenCalled();

    const { body: { data } } =
      await initiatePayment(booking).expect(201);

    expect(data.status).toBe("pending");

    expect(paymentFetch).toHaveBeenCalledTimes(1);

    const [url, options] = paymentFetch.mock.calls[0];

    expect(url).toBe(
      "https://payment.example.test/api/v1/internal/payments",
    );

    expect(JSON.parse(options.body)).toMatchObject({
      bookingRef: booking.id,
      attemptRef: data.paymentId,
      amountVnd: ticketPrice,
      currency: "VND",
    });

    const attempt = await table("payment_attempts")
      .where({ booking_id: booking.id })
      .first();

    expect(attempt).toMatchObject({
      id: data.paymentId,
      external_payment_id: externalId,
      status: "pending",
    });

    const outbox = await paymentOutbox(booking.id);

    expect(outbox).toHaveLength(1);
    expect(outbox[0].status).toBe("sent");

    const savedBooking = await table("bookings")
      .where({ id: booking.id })
      .first();

    expect(savedBooking.status).toBe("pending_payment");
  });
});
test("keeps payment pending when Payment is unavailable", async () => {
  paymentFetch.mockRejectedValueOnce(
    new TypeError("Network error"),
  );

  const booking = await bookAsGuest();

  const { body: { data } } =
    await initiatePayment(booking).expect(202);

  expect(data.status).toBe("processing");

  expect(paymentFetch).toHaveBeenCalledTimes(1);

  const attempt = await table("payment_attempts")
    .where({ booking_id: booking.id })
    .first();

  expect(attempt).toMatchObject({
    id: data.paymentId,
    external_payment_id: null,
    status: "pending",
  });

  const outbox = await paymentOutbox(booking.id);

  expect(outbox).toHaveLength(1);
  expect(outbox[0].status).toBe("pending");

  expect(await seatState()).toMatchObject({
    status: "held",
    booking_id: booking.id,
  });
});
test("does not create duplicate payment on replay", async () => {
  mockPaymentSuccess();

  const booking = await bookAsGuest();

  const first = await initiatePayment(booking).expect(201);
  const second = await initiatePayment(booking).expect(201);

  expect(second.body.data).toEqual(first.body.data);

  expect(paymentFetch).toHaveBeenCalledTimes(1);

  const attempts = await table("payment_attempts")
    .where({ booking_id: booking.id });

  expect(attempts).toHaveLength(1);

  const outbox = await paymentOutbox(booking.id);

  expect(outbox).toHaveLength(1);
});
test("does not call Payment for a free booking", async () => {
  const freeSeat = fixtures.seats[1].id;

  const { body: { data: hold } } =
    await createHold(freeSeat).expect(201);

  const { body: { data: booking } } =
    await createBooking(hold).expect(201);

  expect(booking.status).toBe("confirmed");

  await initiatePayment(booking).expect(409);

  expect(paymentFetch).not.toHaveBeenCalled();

  const attempts = await table("payment_attempts")
    .where({ booking_id: booking.id });

  expect(attempts).toHaveLength(0);

  expect(await paymentOutbox(booking.id)).toHaveLength(0);
});
  test.each([
    [409, "IDEMPOTENCY_MISMATCH", 409, "PAYMENT_CONFLICT"],
    [409, "PAYMENT_EXPIRED", 409, "BOOKING_NOT_PAYABLE"],
    [401, "UNAUTHENTICATED", 502, "PAYMENT_CONFIGURATION_ERROR"],
    [403, "FORBIDDEN", 502, "PAYMENT_CONFIGURATION_ERROR"],
    [422, "VALIDATION_ERROR", 502, "PAYMENT_INVALID_REQUEST"],
  ])("ends payment creation on HTTP %i %s without downstream retry", async (status, code, publicStatus, publicCode) => {
    paymentFetch.mockImplementation(async () => Response.json({
      success: false, statusCode: status, message: "Private downstream details", error: { code },
    }, { status }));

    const booking = await bookAsGuest();
    const { body: initial } = await initiatePayment(booking).expect(publicStatus);
    const { body: replay } = await initiatePayment(booking).expect(publicStatus);
    expect(initial.error.code).toBe(publicCode);
    expect(replay.error.code).toBe(publicCode);
    expect(JSON.stringify(initial)).not.toContain("Private downstream details");
    expect(paymentFetch).toHaveBeenCalledTimes(1);
    expect(await table("payment_attempts").where({ booking_id: booking.id })).toMatchObject([
      { status: "pending", external_payment_id: null },
    ]);
    expect(await paymentOutbox(booking.id)).toMatchObject([
      { status: "failed", last_error_code: publicCode, manual_retries: 0 },
    ]);
  });

  async function exhaustPaymentWorker(booking) {
    paymentFetch.mockRejectedValue(new TypeError("Network error"));
    const { body: { data } } = await initiatePayment(booking).expect(202);
    const repository = createBookingRepository(db);
    const worker = createBookingOutboxWorker({ repository, paymentClient });
    const { id } = await paymentOutbox(booking.id).first();
    for (let count = 1; count <= 4; count += 1) {
      await paymentOutbox(booking.id).update({ next_attempt_at: new Date("2000-01-01T00:00:00Z") });
      expect(await worker.runOnce()).toMatchObject({
        jobId: id,
        outcome: count < 4 ? "retry_scheduled" : "failed",
        code: "PAYMENT_UNAVAILABLE",
      });
    }
    expect(await paymentOutbox(booking.id).first()).toMatchObject({
      status: "failed", attempts: 4, manual_retries: 0,
    });
    return { attemptId: data.paymentId, id, repository };
  }

  test("serializes manual claims, enforces cooldown and limit across requests, and keeps the same idempotency key", async () => {
    const booking = await bookAsGuest();
    const { attemptId } = await exhaustPaymentWorker(booking);
    const path = `/api/v1/bookings/${booking.id}/payments`;
    await api.post(path).expect(401);
    await api.post(path).set("X-Booking-Code", randomBytes(32).toString("base64url")).expect(404);
    await api.post(path).set("Authorization", `Bearer ${customerTokens[1]}`).expect(404);
    expect(paymentFetch).toHaveBeenCalledTimes(5);
    expect(await paymentOutbox(booking.id).first()).toMatchObject({ status: "failed", manual_retries: 0 });

    const dispatch = Promise.withResolvers();
    const failure = Promise.withResolvers();
    paymentFetch.mockImplementationOnce(() => {
      dispatch.resolve();
      return failure.promise;
    });
    const first = initiatePayment(booking).expect(503).then(res => res.body);
    await dispatch.promise;
    try {
      const duplicates = await Promise.all(Array.from({ length: 3 }, () =>
        initiatePayment(booking).expect(202)));
      expect(duplicates.map(res => res.body.data.paymentId)).toEqual(Array(3).fill(attemptId));
      expect(paymentFetch).toHaveBeenCalledTimes(6);
    } finally {
      failure.reject(new TypeError("Network error"));
      expect((await first).error.code).toBe("PAYMENT_UNAVAILABLE");
    }

    const { body: cooldown } = await initiatePayment(booking).expect(429);
    expect(cooldown.error.code).toBe("PAYMENT_RETRY_COOLDOWN");
    for (let count = 2; count <= 3; count += 1) {
      await paymentOutbox(booking.id).update({ next_attempt_at: db.raw("clock_timestamp() - interval '1 second'") });
      await initiatePayment(booking).expect(503);
      expect(await paymentOutbox(booking.id).first()).toMatchObject({
        attempts: 4, manual_retries: count, status: "failed",
      });
    }
    await paymentOutbox(booking.id).update({ next_attempt_at: db.raw("clock_timestamp() - interval '1 second'") });
    const { body: limited } = await initiatePayment(booking).expect(429);
    expect(limited.error.code).toBe("PAYMENT_RETRY_LIMIT");
    expect(paymentFetch).toHaveBeenCalledTimes(8);
    for (const [, options] of paymentFetch.mock.calls) {
      expect(options.headers["Idempotency-Key"]).toBe(attemptId);
      expect(JSON.parse(options.body)).toMatchObject({ attemptRef: attemptId, bookingRef: booking.id });
    }
    expect(await table("payment_attempts").where({ booking_id: booking.id })).toMatchObject([{ id: attemptId }]);
  });

  test("recovers an interrupted PostgreSQL claim without resetting the retry count or accepting an obsolete result", async () => {
    const booking = await bookAsGuest();
    const { attemptId, id, repository } = await exhaustPaymentWorker(booking);
    const claims = await Promise.all(Array.from({ length: 3 }, () =>
      db.transaction(trx => repository.claimFailedPaymentCreateOutbox(trx, id, "PAYMENT_UNAVAILABLE", new Date()))));
    const active = claims.filter(Boolean);
    expect(active).toHaveLength(1);

    const restarted = createBookingRepository(db);
    await restarted.recoverProcessingOutbox();
    await initiatePayment(booking).expect(202);
    expect(paymentFetch).toHaveBeenCalledTimes(5);

    await paymentOutbox(booking.id).update({
      payment_claim_until: db.raw("clock_timestamp() - interval '1 second'"),
      next_attempt_at: db.raw("clock_timestamp() - interval '1 second'"),
    });
    const externalId = mockPaymentSuccess();
    const { body } = await initiatePayment(booking).expect(201);
    expect(body.data.paymentId).toBe(attemptId);
    expect(await db.transaction(trx =>
      restarted.finishPaymentCreate(trx, id, active[0].claimUntil, { status: "failed", code: "PAYMENT_CONFLICT" })))
      .toBe(false);
    expect(await paymentOutbox(booking.id).first()).toMatchObject({
      status: "sent", attempts: 4, manual_retries: 2, payment_claim_until: null,
    });
    expect(await table("payment_attempts").where({ booking_id: booking.id })).toMatchObject([
      { id: attemptId, external_payment_id: externalId },
    ]);
  });

  test("records a conflict during manual recovery and does not send it again", async () => {
    const booking = await bookAsGuest();
    await exhaustPaymentWorker(booking);
    paymentFetch.mockResolvedValueOnce(Response.json({
      success: false, statusCode: 409, error: { code: "ATTEMPT_ALREADY_EXISTS" },
    }, { status: 409 }));

    const { body } = await initiatePayment(booking).expect(409);
    expect(body.error.code).toBe("PAYMENT_CONFLICT");
    const { body: replay } = await initiatePayment(booking).expect(409);
    expect(replay.error.code).toBe("PAYMENT_CONFLICT");
    expect(paymentFetch).toHaveBeenCalledTimes(6);
    expect(await paymentOutbox(booking.id).first()).toMatchObject({
      status: "failed", attempts: 4, manual_retries: 1, last_error_code: "PAYMENT_CONFLICT",
    });
  });

  test("checks expiry after waiting for the showtime lock before claiming a manual retry", async () => {
    const booking = await bookAsGuest();
    await exhaustPaymentWorker(booking);
    const lock = await db.transaction();
    await table("showtimes", lock).where({ id: showtime.id }).forUpdate().first("id");
    const { rows: [{ pid }] } = await lock.raw("SELECT pg_backend_pid() AS pid");
    const retry = initiatePayment(booking).then(result => result);
    try {
      await expect.poll(async () => {
        const { rows: [{ blocked }] } = await db.raw(
          "SELECT EXISTS (SELECT 1 FROM pg_stat_activity WHERE ? = ANY(pg_blocking_pids(pid))) AS blocked",
          [pid],
        );
        return blocked;
      }).toBe(true);
      await table("bookings", lock).where({ id: booking.id }).update({
        expires_at: lock.raw("date_trunc('milliseconds', clock_timestamp())"),
      });
    } finally {
      await lock.commit();
    }

    const result = await retry;
    expect(result.status).toBe(409);
    expect(result.body.error.code).toBe("BOOKING_NOT_PAYABLE");
    expect(paymentFetch).toHaveBeenCalledTimes(5);
    expect(await paymentOutbox(booking.id).first()).toMatchObject({ status: "failed", manual_retries: 0 });
  });

  test.each(["expired", "cancelled"])("rejects a late manual creation response after booking becomes %s", async terminal => {
    const booking = await bookAsGuest();
    const { attemptId } = await exhaustPaymentWorker(booking);
    const dispatch = Promise.withResolvers();
    const allowReturn = Promise.withResolvers();
    mockPaymentSuccess();
    const success = paymentFetch.getMockImplementation();
    paymentFetch.mockImplementationOnce(async (...args) => {
      dispatch.resolve();
      await allowReturn.promise;
      return success(...args);
    });
    const first = initiatePayment(booking).expect(409).then(res => res.body);
    await dispatch.promise;
    try {
      if (terminal === "expired") {
        await table("bookings").where({ id: booking.id }).update({
          expires_at: db.raw("clock_timestamp() - interval '1 second'"),
        });
      } else {
        await api.post(`/api/v1/bookings/${booking.id}/cancellations`).set("X-Booking-Code", booking.bookingCode).expect(200);
      }
    } finally {
      allowReturn.resolve();
      expect((await first).error.code).toBe("BOOKING_NOT_PAYABLE");
    }
    await initiatePayment(booking).expect(409);
    expect(paymentFetch).toHaveBeenCalledTimes(6);
    expect(await table("bookings").where({ id: booking.id }).first()).toMatchObject({ status: terminal });
    expect(await table("payment_attempts").where({ id: attemptId }).first()).toMatchObject({
      external_payment_id: null, confirmed_for_booking: false,
    });
  });
});
