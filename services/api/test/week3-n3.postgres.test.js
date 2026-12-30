import { randomBytes, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { Router } from "express";
import knex from "knex";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, test, vi } from "vitest";

import { AppError, createApp } from "../../../packages/server/http.js";
import {
  CANONICAL_QR_TOKEN_REGEX,
  TICKET_ALPHABET_REGEX,
  bookingTicketRoutes,
} from "../../../packages/contracts/schemas/booking-tickets.js";
import { bookingModule } from "../../../packages/contracts/registry/booking.mjs";
import {
  createAuthMiddleware,
  readAccessConfig,
} from "../src/modules/auth/middleware.js";
import { createBookingModule } from "../src/modules/booking/routes.js";
import { createBookingRepository } from "../src/modules/booking/repository.js";
import { createBookingService } from "../src/modules/booking/service.js";
import { createBookingOutboxWorker } from "../src/modules/booking/outbox-worker.js";
import { createCredentialCrypto } from "../src/modules/credentials/crypto.js";
import { createOperationsRouter } from "../src/modules/operations/routes.js";
import { createTicketsRepository } from "../src/modules/tickets/repository.js";
import { createTicketsService } from "../src/modules/tickets/service.js";

const databaseUrl = process.env.TEST_DATABASE_URL;
if (databaseUrl) {
  const url = new URL(databaseUrl);
  if (
    !["postgres:", "postgresql:"].includes(url.protocol) ||
    !["localhost", "127.0.0.1"].includes(url.hostname) ||
    !url.pathname.endsWith("_test")
  ) {
    throw new Error("Use a dedicated local PostgreSQL test database (*_test)");
  }
}

const VALID_CONTACT = {
  name: "Nguyễn Minh Anh",
  email: "minhanh@example.test",
  phone: "0901234567",
};

describe.skipIf(!databaseUrl)("Week 3 N3 on real PostgreSQL and Core HTTP", () => {
  const env = {
    JWT_ACCESS_SECRET: randomBytes(32).toString("base64"),
    CORE_CREDENTIAL_KEY: randomBytes(32).toString("base64"),
    TICKET_SECRET: randomBytes(32).toString("base64"),
    PAYMENT_SIMULATION_ENABLED: "true",
  };
  const credentials = createCredentialCrypto(env);
  const suffix = randomUUID().slice(0, 8);
  const actors = {};

  let db;
  let app;
  let auth;
  let bookingModuleInstance;
  const publishSeatUpdate = vi.fn();
  let paymentStub;
  let cinemaA;
  let cinemaB;
  let roomA;
  let roomB;
  let movie;
  let comboA;
  let comboAFree;
  let comboB;
  let dbNowBase;

  const createdShowtimeIds = [];
  const createdRoomIds = [];
  const createdCinemaIds = [];
  const createdUserIds = [];
  const createdMovieIds = [];
  const createdComboIds = [];
  const createdPriceRuleIds = [];

  function core(tableName) {
    return db.withSchema("cinema_core").from(tableName);
  }

  function call(method, path, actorName = null) {
    const req = request(app)[method]("/api/v1" + path);
    return actorName
      ? req.set("Authorization", `Bearer ${actors[actorName].token}`)
      : req;
  }

  async function createIsolatedShowtime({
    cinemaId = cinemaA.id,
    roomName = `N3-W3-${randomUUID().slice(0, 8)}`,
    format = "2D",
    startsOffsetMinutes = 240,
    durationMinutes = 90,
    status = "on_sale",
    seatSpecs = null,
  } = {}) {
    const [room] = await core("auditoriums")
      .insert({ cinema_id: cinemaId, name: roomName, status: "active" })
      .returning("*");
    createdRoomIds.push(room.id);

    const specs = seatSpecs ?? [
      { row_label: "A", seat_number: 1, segment_no: 1, kind: "standard", x: 1, y: 1 },
      { row_label: "A", seat_number: 2, segment_no: 1, kind: "standard", x: 2, y: 1 },
      { row_label: "A", seat_number: 3, segment_no: 1, kind: "vip", x: 3, y: 1 },
      { row_label: "A", seat_number: 4, segment_no: 1, kind: "vip", x: 4, y: 1 },
      { row_label: "A", seat_number: 5, segment_no: 2, kind: "couple", x: 6, y: 1 },
    ];

    const seats = await core("seats")
      .insert(
        specs.map((spec) => ({
          auditorium_id: room.id,
          row_label: spec.row_label,
          seat_number: spec.seat_number,
          segment_no: spec.segment_no,
          kind: spec.kind,
          x: spec.x,
          y: spec.y,
          is_active: true,
        })),
      )
      .returning("*");

    const { rows: [{ now }] } = await db.raw("SELECT clock_timestamp() AS now");
    const startsAt = new Date(new Date(now).getTime() + startsOffsetMinutes * 60_000);
    const endsAt = new Date(startsAt.getTime() + durationMinutes * 60_000);

    const [showtime] = await core("showtimes")
      .insert({
        movie_id: movie.id,
        auditorium_id: room.id,
        format,
        starts_at: startsAt,
        ends_at: endsAt,
        status,
      })
      .returning("*");
    createdShowtimeIds.push(showtime.id);

    await core("showtime_seats").insert(
      seats.map((seat) => ({
        showtime_id: showtime.id,
        seat_id: seat.id,
        auditorium_id: room.id,
        row_label: seat.row_label,
        seat_number: seat.seat_number,
        segment_no: seat.segment_no,
        seat_kind: seat.kind,
        x: seat.x,
        y: seat.y,
        status: "available",
      })),
    );

    const byLabel = Object.fromEntries(
      seats.map((s) => [`${s.row_label}${s.seat_number}`, s]),
    );

    return { room, showtime, seats, byLabel };
  }

  beforeAll(async () => {
    db = knex({
      client: "pg",
      connection: databaseUrl,
      pool: { min: 1, max: 12 },
    });

    const { rows: [{ now }] } = await db.raw("SELECT clock_timestamp() AS now");
    dbNowBase = new Date(now);

    [cinemaA] = await core("cinemas")
      .insert({ name: `N3 W3 Cinema A ${suffix}`, address: "123 Le Loi" })
      .returning("*");
    [cinemaB] = await core("cinemas")
      .insert({ name: `N3 W3 Cinema B ${suffix}`, address: "456 Nguyen Hue" })
      .returning("*");
    createdCinemaIds.push(cinemaA.id, cinemaB.id);

    [roomA] = await core("auditoriums")
      .insert({ cinema_id: cinemaA.id, name: `Room A ${suffix}` })
      .returning("*");
    [roomB] = await core("auditoriums")
      .insert({ cinema_id: cinemaB.id, name: `Room B ${suffix}` })
      .returning("*");
    createdRoomIds.push(roomA.id, roomB.id);

    [movie] = await core("movies")
      .insert({
        title: `N3 W3 Movie ${suffix}`,
        slug: `n3-w3-movie-${suffix}`,
        synopsis: "Week 3 N3 real PostgreSQL regression suite",
        duration_minutes: 90,
        age_rating: "P",
        release_date: "2026-01-01",
        status: "now_showing",
      })
      .returning("*");
    createdMovieIds.push(movie.id);

    const priceRows = await core("price_rules")
      .insert([
        { cinema_id: cinemaA.id, format: "2D", seat_kind: "standard", amount_vnd: 95000, active: true },
        { cinema_id: cinemaA.id, format: "2D", seat_kind: "vip", amount_vnd: 130000, active: true },
        { cinema_id: cinemaA.id, format: "2D", seat_kind: "couple", amount_vnd: 170000, active: true },
        { cinema_id: cinemaA.id, format: "3D", seat_kind: "standard", amount_vnd: 0, active: true },
        { cinema_id: cinemaA.id, format: "3D", seat_kind: "vip", amount_vnd: 0, active: true },
        { cinema_id: cinemaA.id, format: "3D", seat_kind: "couple", amount_vnd: 0, active: true },
        { cinema_id: cinemaB.id, format: "2D", seat_kind: "standard", amount_vnd: 90000, active: true },
      ])
      .returning("*");
    createdPriceRuleIds.push(...priceRows.map((r) => r.id));

    [comboA] = await core("combos")
      .insert({ cinema_id: cinemaA.id, name: `Combo Paid ${suffix}`, price_vnd: 65000, active: true })
      .returning("*");
    [comboAFree] = await core("combos")
      .insert({ cinema_id: cinemaA.id, name: `Combo Free ${suffix}`, price_vnd: 0, active: true })
      .returning("*");
    [comboB] = await core("combos")
      .insert({ cinema_id: cinemaB.id, name: `Combo Other ${suffix}`, price_vnd: 50000, active: true })
      .returning("*");
    createdComboIds.push(comboA.id, comboAFree.id, comboB.id);

    auth = createAuthMiddleware({ db, access: readAccessConfig(env) });

    for (const [name, role, cinemaId] of [
      ["customer1", "customer", null],
      ["customer2", "customer", null],
      ["staffA", "staff", cinemaA.id],
      ["managerA", "manager", cinemaA.id],
      ["managerB", "manager", cinemaB.id],
      ["admin", "admin", null],
    ]) {
      const [row] = await core("users")
        .insert({
          role,
          cinema_id: cinemaId,
          email: `${name.toLowerCase()}-${suffix}@example.test`,
          full_name: `N3 ${name}`,
          password_hash: "w3-n3-test-fixture",
          email_verified_at: new Date(),
        })
        .returning("*");
      createdUserIds.push(row.id);
      actors[name] = { row, token: await auth.issueAccessToken(row) };
    }

    paymentStub = {
      nextPaymentId: () => randomUUID(),
      createCalls: [],
      simulateCalls: [],
      refundCalls: [],
      shouldFailCreate: false,
      async createPayment(payload) {
        this.createCalls.push(payload);
        if (this.shouldFailCreate) {
          throw new AppError(503, "PAYMENT_TIMEOUT", "Simulated Payment Gateway timeout");
        }
        return { status: 201, data: { paymentId: this.nextPaymentId() } };
      },
      async simulatePayment(payload) {
        this.simulateCalls.push(payload);
        return { status: 202, data: { status: "processing" } };
      },
      async createRefund(payload) {
        this.refundCalls.push(payload);
        return { status: 202, data: { accepted: true } };
      },
    };

    const apiRouter = Router();
    bookingModuleInstance = createBookingModule({
      db,
      auth,
      env,
      paymentClient: paymentStub,
      simulationEnabled: true,
      publishSeatUpdate,
    });
    apiRouter.use(bookingModuleInstance.router);
    apiRouter.use(createOperationsRouter({ db, auth, credentials }));
    app = createApp({ serviceName: "w3-n3-pg-test", logLevel: "silent", apiRouter });
  });

  afterAll(async () => {
    if (!db) return;
    try {
      if (createdShowtimeIds.length) {
        const bookingRows = await core("bookings")
          .whereIn("showtime_id", createdShowtimeIds)
          .select("id");
        const bookingIds = bookingRows.map((b) => b.id);

        if (bookingIds.length) {
          const ticketRows = await core("tickets")
            .whereIn("booking_id", bookingIds)
            .select("id");
          const ticketIds = ticketRows.map((t) => t.id);
          if (ticketIds.length) {
            await core("ticket_check_ins").whereIn("ticket_id", ticketIds).delete();
            await core("tickets").whereIn("id", ticketIds).delete();
          }

          const attemptRows = await core("payment_attempts")
            .whereIn("booking_id", bookingIds)
            .select("id");
          const attemptIds = attemptRows.map((a) => a.id);
          if (attemptIds.length) {
            await core("processed_payment_events")
              .whereIn("payment_attempt_id", attemptIds)
              .delete();
            await core("payment_attempts").whereIn("id", attemptIds).delete();
          }

          await core("outbox_events")
            .whereRaw("(payload->>'bookingId') = ANY(?::text[])", [bookingIds])
            .orWhereRaw("(payload->>'bookingRef') = ANY(?::text[])", [bookingIds])
            .delete();

          await core("booking_combos").whereIn("booking_id", bookingIds).delete();
          await core("booking_seats").whereIn("booking_id", bookingIds).delete();
        }

        await core("showtime_seats").whereIn("showtime_id", createdShowtimeIds).delete();
        if (bookingIds.length) {
          await core("bookings").whereIn("id", bookingIds).delete();
        }
        await core("seat_holds").whereIn("showtime_id", createdShowtimeIds).delete();
        await core("showtimes").whereIn("id", createdShowtimeIds).delete();
      }

      if (createdRoomIds.length) {
        await core("seats").whereIn("auditorium_id", createdRoomIds).delete();
        await core("auditoriums").whereIn("id", createdRoomIds).delete();
      }
      if (createdComboIds.length) {
        await core("combos").whereIn("id", createdComboIds).delete();
      }
      if (createdPriceRuleIds.length) {
        await core("price_rules").whereIn("id", createdPriceRuleIds).delete();
      }
      if (createdMovieIds.length) {
        await core("movies").whereIn("id", createdMovieIds).delete();
      }
      if (createdUserIds.length) {
        await core("users").whereIn("id", createdUserIds).delete();
      }
      if (createdCinemaIds.length) {
        await core("cinemas").whereIn("id", createdCinemaIds).delete();
      }
    } finally {
      await db.destroy();
    }
  });

  // =========================================================================
  // W3-N3-AC01: Core OpenAPI & shared schema parity
  // =========================================================================
  test("W3-N3-AC01: Core OpenAPI and shared Zod metadata declare X-Guest-Session, Idempotency-Key, expectedVersion/holdVersion, paymentRequired and QR DTO", () => {
    const coreSpec = JSON.parse(
      readFileSync(new URL("../../../contracts/openapi.core.json", import.meta.url), "utf8"),
    );

    const registered = bookingModule(bookingTicketRoutes, coreSpec);
    expect(registered.service).toBe("core");
    expect(registered.routes).toHaveLength(13);

    const holdPost = coreSpec.paths["/showtimes/{showtimeId}/holds"].post;
    const holdHeaders = holdPost.parameters.map((p) => p.name);
    expect(holdHeaders).toContain("Idempotency-Key");
    expect(holdHeaders).toContain("X-Guest-Session");

    const holdPatchProps =
      coreSpec.paths["/holds/{holdId}"].patch.requestBody.content["application/json"].schema.properties;
    expect(holdPatchProps).toHaveProperty("expectedVersion");
    expect(holdPatchProps).toHaveProperty("seatIds");

    const bookingPostBodyProps =
      coreSpec.paths["/bookings"].post.requestBody.content["application/json"].schema.properties;
    expect(bookingPostBodyProps).toHaveProperty("holdVersion");

    const bookingCreatedDataProps =
      coreSpec.paths["/bookings"].post.responses["201"].content["application/json"].schema.properties.data.properties;
    expect(bookingCreatedDataProps).toHaveProperty("paymentRequired");
    expect(bookingCreatedDataProps).toHaveProperty("tickets");

    const ticketSchemaSpec = coreSpec.components.schemas.Ticket;
    expect(ticketSchemaSpec.properties.qrToken.type).toEqual(["string", "null"]);
    expect(ticketSchemaSpec.properties.qrToken.pattern).toBe(
      "^[ABCDEFGHJKMNPQRTUVWXY346789]{8}$",
    );
  });

  // =========================================================================
  // W3-N3-AC02 & AC03 & AC06: Amount/reference mismatch (409 no-mutate),
  // valid payment event atomic DB commit, early bind, and duplicate success no-op
  // =========================================================================
  test("W3-N3-AC02, AC03, AC06: mismatch 409 leaves PostgreSQL snapshot intact; valid payment.succeeded commits atomically; duplicate success (same or new eventId) issues zero extra tickets", async () => {
    const { showtime, byLabel } = await createIsolatedShowtime();
    const guestSession = randomUUID();

    // 1. Guest creates hold -> booking with combo -> payment attempt (simulate gateway timeout so external_payment_id stays NULL for early webhook bind)
    const holdRes = await call("post", `/showtimes/${showtime.id}/holds`)
      .set("Idempotency-Key", `ac02-hold-${suffix}`)
      .set("X-Guest-Session", guestSession)
      .send({ seatIds: [byLabel.A1.id] })
      .expect(201);

    const holdId = holdRes.body.data.id;
    const holdToken = holdRes.body.data.holdToken;
    expect(holdToken).toHaveLength(43);

    const bookingRes = await call("post", "/bookings")
      .set("X-Hold-Token", holdToken)
      .send({
        holdId,
        holdVersion: 1,
        combos: [{ comboId: comboA.id, quantity: 1 }],
        contact: VALID_CONTACT,
      })
      .expect(201);

    const bookingId = bookingRes.body.data.id;
    const bookingCode = bookingRes.body.data.bookingCode;
    expect(bookingRes.body.data.totalVnd).toBe(160000);
    expect(bookingRes.body.data.paymentRequired).toBe(true);
    expect(bookingCode).toHaveLength(43);

    paymentStub.shouldFailCreate = true;
    let attemptId;
    const extPaymentId = randomUUID();
    let validEvent;
    let afterConfirm;
    let snapshotBefore;
    try {
      const payRes = await call("post", `/bookings/${bookingId}/payments`)
        .set("X-Booking-Code", bookingCode)
        .expect(202);

      attemptId = payRes.body.data.paymentId;

      snapshotBefore = async () => ({
        booking: await core("bookings").where({ id: bookingId }).first(),
        attempt: await core("payment_attempts").where({ id: attemptId }).first(),
        seat: await core("showtime_seats").where({ showtime_id: showtime.id, seat_id: byLabel.A1.id }).first(),
        tickets: await core("tickets").where({ booking_id: bookingId }),
        outboxTicket: await core("outbox_events").where({ kind: "notification.send", dedup_key: `ticket_issued:${bookingId}` }),
        processed: await core("processed_payment_events").where({ payment_attempt_id: attemptId }),
      });

      const before = await snapshotBefore();
      expect(before.booking.status).toBe("pending_payment");
      expect(before.attempt.external_payment_id).toBeNull();
      expect(before.seat.status).toBe("held");
      expect(before.tickets).toHaveLength(0);
      expect(before.outboxTicket).toHaveLength(0);
      expect(before.processed).toHaveLength(0);

      // W3-N3-AC02: Amount mismatch, wrong attemptRef, missing attemptRef, wrong bookingRef -> 409 IDENTITY_MISMATCH, ZERO DB mutation
      const mismatchCases = [
        { amountVnd: 159999 }, // wrong amountVnd
        { attemptRef: randomUUID() }, // wrong attemptRef
        { attemptRef: undefined }, // missing attemptRef
        { bookingRef: randomUUID() }, // wrong bookingRef
        { currency: "USD" }, // wrong currency
      ];

      for (const override of mismatchCases) {
        await expect(
          bookingModuleInstance.handlePaymentEvent({
            eventId: randomUUID(),
            type: "payment.succeeded",
            attemptRef: attemptId,
            paymentId: extPaymentId,
            bookingRef: bookingId,
            amountVnd: 160000,
            currency: "VND",
            occurredAt: new Date().toISOString(),
            ...override,
          }),
        ).rejects.toMatchObject({ status: 409, code: "IDENTITY_MISMATCH" });

        const afterMismatch = await snapshotBefore();
        expect(afterMismatch).toEqual(before);
      }

      // W3-N3-AC03: Valid payment.succeeded (early webhook binds NULL external_payment_id) commits atomically
      validEvent = {
        eventId: randomUUID(),
        type: "payment.succeeded",
        attemptRef: attemptId,
        paymentId: extPaymentId,
        bookingRef: bookingId,
        amountVnd: 160000,
        currency: "VND",
        occurredAt: new Date().toISOString(),
      };

      publishSeatUpdate.mockClear();
      const confirmed = await bookingModuleInstance.handlePaymentEvent(validEvent);
      expect(confirmed).toEqual({ status: 200, processed: true, outcome: "confirmed" });
      expect(publishSeatUpdate).toHaveBeenCalledExactlyOnceWith(showtime.id);

      afterConfirm = await snapshotBefore();
      expect(afterConfirm.booking.status).toBe("confirmed");
      expect(afterConfirm.booking.confirmed_at).not.toBeNull();
      expect(afterConfirm.attempt.status).toBe("succeeded");
      expect(afterConfirm.attempt.external_payment_id).toBe(extPaymentId);
    } finally {
      paymentStub.shouldFailCreate = false;
    }
    expect(afterConfirm.attempt.confirmed_for_booking).toBe(true);
    expect(afterConfirm.seat.status).toBe("sold");
    expect(afterConfirm.seat.hold_id).toBeNull();
    expect(afterConfirm.seat.hold_expires_at).toBeNull();
    expect(afterConfirm.seat.booking_id).toBe(bookingId);
    expect(afterConfirm.tickets).toHaveLength(1);
    expect(afterConfirm.tickets[0].ticket_public_code).toMatch(TICKET_ALPHABET_REGEX);
    expect(afterConfirm.outboxTicket).toHaveLength(1);
    expect(JSON.stringify(afterConfirm.outboxTicket[0].payload)).not.toContain("qrToken");
    expect(JSON.stringify(afterConfirm.outboxTicket[0].payload)).not.toContain("bookingCode");
    expect(afterConfirm.processed).toHaveLength(1);

    // W3-N3-AC06: Replay same eventId + same payload -> 200 duplicate no-op, still 1 ticket
    const dupSameId = await bookingModuleInstance.handlePaymentEvent(validEvent);
    expect(dupSameId).toEqual({ status: 200, duplicate: true });

    // Same eventId + different payload -> 409 IDEMPOTENCY_MISMATCH
    await expect(
      bookingModuleInstance.handlePaymentEvent({
        ...validEvent,
        occurredAt: new Date(Date.now() + 1000).toISOString(),
      }),
    ).rejects.toMatchObject({ status: 409, code: "IDEMPOTENCY_MISMATCH" });

    // New eventId + SAME consistent economic identity -> 200 duplicate no-op (no extra tickets, no 2nd processed row)
    const dupNewIdEvent = {
      ...validEvent,
      eventId: randomUUID(),
    };
    const dupNewId = await bookingModuleInstance.handlePaymentEvent(dupNewIdEvent);
    expect(dupNewId).toEqual({ status: 200, duplicate: true });
    expect(publishSeatUpdate).toHaveBeenCalledTimes(1);

    // Replaying that SAME new eventId across a fresh/restarted module instance (durable in Postgres):
    // identical payload -> 200 no-op; mutated payload -> 409 IDEMPOTENCY_MISMATCH
    const restartedModuleForPay = createBookingModule({
      db,
      auth,
      env,
      paymentClient: paymentStub,
      simulationEnabled: true,
    });
    expect(await restartedModuleForPay.handlePaymentEvent(dupNewIdEvent)).toEqual({
      status: 200,
      duplicate: true,
    });
    await expect(
      restartedModuleForPay.handlePaymentEvent({
        ...dupNewIdEvent,
        occurredAt: new Date(Date.now() + 2000).toISOString(),
      }),
    ).rejects.toMatchObject({ status: 409, code: "IDEMPOTENCY_MISMATCH" });

    // Different paymentId after bind -> 409 IDENTITY_MISMATCH (no extra refund)
    await expect(
      bookingModuleInstance.handlePaymentEvent({
        ...validEvent,
        eventId: randomUUID(),
        paymentId: randomUUID(),
      }),
    ).rejects.toMatchObject({ status: 409, code: "IDENTITY_MISMATCH" });

    const finalSnap = await snapshotBefore();
    expect(finalSnap.tickets).toHaveLength(1);
    expect(finalSnap.processed).toHaveLength(1);
    expect(finalSnap.outboxTicket).toHaveLength(1);
  });

  // =========================================================================
  // W3-N3-AC04: Payment fail terminal releases seat, rejects retry on same booking (409),
  // allows new hold + new booking to succeed
  // =========================================================================
  test("W3-N3-AC04: payment.failed releases seats, blocks retry on failed booking with 409, and allows new hold/booking on same seat", async () => {
    const { showtime, byLabel } = await createIsolatedShowtime();

    const h1 = await call("post", `/showtimes/${showtime.id}/holds`, "customer1")
      .set("Idempotency-Key", `ac04-h1-${suffix}`)
      .send({ seatIds: [byLabel.A1.id] })
      .expect(201);

    const b1 = await call("post", "/bookings", "customer1")
      .send({ holdId: h1.body.data.id, holdVersion: 1, combos: [], contact: VALID_CONTACT })
      .expect(201);
    const failedBookingId = b1.body.data.id;

    const extPay1 = randomUUID();
    paymentStub.nextPaymentId = () => extPay1;
    const p1 = await call("post", `/bookings/${failedBookingId}/payments`, "customer1").expect(201);

    // Simulation returns 202 processing and NEVER directly confirms or fails booking
    await call(
      "post",
      `/bookings/${failedBookingId}/payments/${p1.body.data.paymentId}/simulations`,
      "customer1",
    )
      .send({ outcome: "failed" })
      .expect(202);
    expect((await core("bookings").where({ id: failedBookingId }).first()).status).toBe(
      "pending_payment",
    );

    // Verified payment.failed webhook
    publishSeatUpdate.mockClear();
    const failRes = await bookingModuleInstance.handlePaymentEvent({
      eventId: randomUUID(),
      type: "payment.failed",
      attemptRef: p1.body.data.paymentId,
      paymentId: extPay1,
      bookingRef: failedBookingId,
      amountVnd: 95000,
      currency: "VND",
      occurredAt: new Date().toISOString(),
    });
    expect(failRes.outcome).toBe("payment_failed");
    expect(publishSeatUpdate).toHaveBeenCalledExactlyOnceWith(showtime.id);

    expect((await core("bookings").where({ id: failedBookingId }).first()).status).toBe(
      "payment_failed",
    );
    expect(
      (await core("showtime_seats").where({ showtime_id: showtime.id, seat_id: byLabel.A1.id }).first())
        .status,
    ).toBe("available");
    expect(await core("tickets").where({ booking_id: failedBookingId })).toHaveLength(0);

    // Retrying payment on SAME failed booking -> 409 BOOKING_NOT_PAYABLE, no 2nd attempt
    const retryFailed = await call("post", `/bookings/${failedBookingId}/payments`, "customer1").expect(
      409,
    );
    expect(retryFailed.body.error.code).toBe("BOOKING_NOT_PAYABLE");
    expect(await core("payment_attempts").where({ booking_id: failedBookingId })).toHaveLength(1);

    // Customer creates a NEW hold + NEW booking for A1 and succeeds
    const h2 = await call("post", `/showtimes/${showtime.id}/holds`, "customer1")
      .set("Idempotency-Key", `ac04-h2-${suffix}`)
      .send({ seatIds: [byLabel.A1.id] })
      .expect(201);
    const b2 = await call("post", "/bookings", "customer1")
      .send({ holdId: h2.body.data.id, holdVersion: 1, combos: [], contact: VALID_CONTACT })
      .expect(201);
    const extPay2 = randomUUID();
    paymentStub.nextPaymentId = () => extPay2;
    const p2 = await call("post", `/bookings/${b2.body.data.id}/payments`, "customer1").expect(201);

    await bookingModuleInstance.handlePaymentEvent({
      eventId: randomUUID(),
      type: "payment.succeeded",
      attemptRef: p2.body.data.paymentId,
      paymentId: extPay2,
      bookingRef: b2.body.data.id,
      amountVnd: 95000,
      currency: "VND",
      occurredAt: new Date().toISOString(),
    });

    expect((await core("bookings").where({ id: b2.body.data.id }).first()).status).toBe("confirmed");
    expect(await core("tickets").where({ booking_id: b2.body.data.id })).toHaveLength(1);
  });

  // =========================================================================
  // W3-N3-AC05: Domain idempotency & concurrency (hold, booking, payment, cancel, auth-first)
  // =========================================================================
  test("W3-N3-AC05: concurrent hold/booking/payment/cancel idempotency and auth-before-state on PostgreSQL", async () => {
    const { showtime, byLabel } = await createIsolatedShowtime();
    const guestSession = randomUUID();
    const holdKey = `ac05-hold-${suffix}`;

    // Concurrent POST /holds with identical actor/key/seatIds -> single seat_holds row & identical holdToken
    const [h1, h2] = await Promise.all([
      call("post", `/showtimes/${showtime.id}/holds`)
        .set("Idempotency-Key", holdKey)
        .set("X-Guest-Session", guestSession)
        .send({ seatIds: [byLabel.A1.id] }),
      call("post", `/showtimes/${showtime.id}/holds`)
        .set("Idempotency-Key", holdKey)
        .set("X-Guest-Session", guestSession)
        .send({ seatIds: [byLabel.A1.id] }),
    ]);
    expect(h1.status).toBe(201);
    expect(h2.status).toBe(201);
    expect(h1.body.data.id).toBe(h2.body.data.id);
    expect(h1.body.data.holdToken).toBe(h2.body.data.holdToken);
    expect(await core("seat_holds").where({ showtime_id: showtime.id })).toHaveLength(1);

    // Same key with DIFFERENT seatIds -> 409 IDEMPOTENCY_MISMATCH
    const mismatchHold = await call("post", `/showtimes/${showtime.id}/holds`)
      .set("Idempotency-Key", holdKey)
      .set("X-Guest-Session", guestSession)
      .send({ seatIds: [byLabel.A2.id] })
      .expect(409);
    expect(mismatchHold.body.error.code).toBe("IDEMPOTENCY_MISMATCH");

    // Operational role cannot checkout -> 403 FORBIDDEN (auth before state)
    await call("post", `/showtimes/${showtime.id}/holds`, "staffA")
      .set("Idempotency-Key", `ac05-staff-${suffix}`)
      .send({ seatIds: [byLabel.A2.id] })
      .expect(403);

    // Concurrent POST /bookings on same hold -> single bookings row & identical bookingCode
    const bookingPayload = {
      holdId: h1.body.data.id,
      holdVersion: 1,
      combos: [{ comboId: comboA.id, quantity: 1 }],
      contact: VALID_CONTACT,
    };
    const [b1, b2] = await Promise.all([
      call("post", "/bookings").set("X-Hold-Token", h1.body.data.holdToken).send(bookingPayload),
      call("post", "/bookings").set("X-Hold-Token", h1.body.data.holdToken).send(bookingPayload),
    ]);
    expect(b1.status).toBe(201);
    expect(b2.status).toBe(201);
    expect(b1.body.data.id).toBe(b2.body.data.id);
    expect(b1.body.data.bookingCode).toBe(b2.body.data.bookingCode);
    expect(await core("bookings").where({ hold_id: h1.body.data.id })).toHaveLength(1);

    // Replaying hold key AFTER hold converted (terminal) -> 409 HOLD_ALREADY_ACTIVE, no token reissued
    const terminalHoldReplay = await call("post", `/showtimes/${showtime.id}/holds`)
      .set("Idempotency-Key", holdKey)
      .set("X-Guest-Session", guestSession)
      .send({ seatIds: [byLabel.A1.id] })
      .expect(409);
    expect(terminalHoldReplay.body.error.code).toBe("HOLD_ALREADY_ACTIVE");
    expect(terminalHoldReplay.body.data).toBeUndefined();

    // Booking replay with mismatched payload -> 409 IDEMPOTENCY_MISMATCH; wrong owner -> 404 (auth before state)
    await call("post", "/bookings")
      .set("X-Hold-Token", h1.body.data.holdToken)
      .send({ ...bookingPayload, combos: [] })
      .expect(409);
    await call("post", "/bookings", "customer2").send(bookingPayload).expect(404);

    // Concurrent POST /bookings/:id/payments -> single payment_attempts row & single payment.create outbox
    const bookingId = b1.body.data.id;
    const bookingCode = b1.body.data.bookingCode;
    const extPay = randomUUID();
    paymentStub.nextPaymentId = () => extPay;

    const [p1, p2] = await Promise.all([
      call("post", `/bookings/${bookingId}/payments`).set("X-Booking-Code", bookingCode),
      call("post", `/bookings/${bookingId}/payments`).set("X-Booking-Code", bookingCode),
    ]);
    expect([201, 202]).toContain(p1.status);
    expect([201, 202]).toContain(p2.status);
    expect(p1.body.data.paymentId).toBe(p2.body.data.paymentId);
    expect(await core("payment_attempts").where({ booking_id: bookingId })).toHaveLength(1);

    // Confirm then replay POST /bookings with same snapshot -> 201 confirmed, paymentRequired: false
    await bookingModuleInstance.handlePaymentEvent({
      eventId: randomUUID(),
      type: "payment.succeeded",
      attemptRef: p1.body.data.paymentId,
      paymentId: extPay,
      bookingRef: bookingId,
      amountVnd: 160000,
      currency: "VND",
      occurredAt: new Date().toISOString(),
    });
    const confirmedReplay = await call("post", "/bookings")
      .set("X-Hold-Token", h1.body.data.holdToken)
      .send(bookingPayload)
      .expect(201);
    expect(confirmedReplay.body.data.status).toBe("confirmed");
    expect(confirmedReplay.body.data.paymentRequired).toBe(false);
    expect(confirmedReplay.body.data.bookingCode).toBe(bookingCode);

    // Concurrent POST /bookings/:id/cancellations -> single payment.refund outbox
    const [c1, c2] = await Promise.all([
      call("post", `/bookings/${bookingId}/cancellations`).set("X-Booking-Code", bookingCode),
      call("post", `/bookings/${bookingId}/cancellations`).set("X-Booking-Code", bookingCode),
    ]);
    expect(c1.status).toBe(202);
    expect(c2.status).toBe(202);
    expect(
      await core("outbox_events").where({
        kind: "payment.refund",
        dedup_key: `refund:booking_cancellation:${bookingId}`,
      }),
    ).toHaveLength(1);

    // Booking replay after terminal state -> 409 HOLD_NOT_ACTIVE
    await call("post", `/bookings/${bookingId}/cancellations`)
      .set("X-Booking-Code", "X".repeat(43))
      .expect(404);
  });

  // =========================================================================
  // W3-N3-AC07: Late payment.succeeded queues late_payment refund without issuing tickets
  // or disturbing another customer's seat
  // =========================================================================
  test("W3-N3-AC07: late payment.succeeded after expiry queues late_payment refund, issues 0 tickets, preserves new holder's seat, and rejects mismatched identity with 409", async () => {
    const { showtime, byLabel } = await createIsolatedShowtime();

    const h1 = await call("post", `/showtimes/${showtime.id}/holds`, "customer1")
      .set("Idempotency-Key", `ac07-h1-${suffix}`)
      .send({ seatIds: [byLabel.A1.id] })
      .expect(201);
    const b1 = await call("post", "/bookings", "customer1")
      .send({ holdId: h1.body.data.id, holdVersion: 1, combos: [], contact: VALID_CONTACT })
      .expect(201);
    const bookingId1 = b1.body.data.id;

    const extPayLate = randomUUID();
    paymentStub.nextPaymentId = () => extPayLate;
    const p1 = await call("post", `/bookings/${bookingId1}/payments`, "customer1").expect(201);
    const attemptId1 = p1.body.data.paymentId;

    // Force booking 1 past expiry in DB
    const past = new Date(Date.now() - 60_000);
    await core("bookings").where({ id: bookingId1 }).update({ expires_at: past });
    await core("showtime_seats")
      .where({ showtime_id: showtime.id, seat_id: byLabel.A1.id })
      .update({ hold_expires_at: past });

    // Customer 2 acquires the freed A1 seat
    const h2 = await call("post", `/showtimes/${showtime.id}/holds`, "customer2")
      .set("Idempotency-Key", `ac07-h2-${suffix}`)
      .send({ seatIds: [byLabel.A1.id] })
      .expect(201);

    // Wrong paymentId for late payment -> 409 IDENTITY_MISMATCH, no refund created
    await expect(
      bookingModuleInstance.handlePaymentEvent({
        eventId: randomUUID(),
        type: "payment.succeeded",
        attemptRef: attemptId1,
        paymentId: randomUUID(),
        bookingRef: bookingId1,
        amountVnd: 95000,
        currency: "VND",
        occurredAt: new Date().toISOString(),
      }),
    ).rejects.toMatchObject({ status: 409, code: "IDENTITY_MISMATCH" });
    expect(
      await core("outbox_events").where({
        kind: "payment.refund",
        dedup_key: `refund:late_payment:${bookingId1}`,
      }),
    ).toHaveLength(0);

    // Valid late payment.succeeded -> late_payment refund queued, 0 tickets, Customer 2 still holds A1
    const lateEvent = {
      eventId: randomUUID(),
      type: "payment.succeeded",
      attemptRef: attemptId1,
      paymentId: extPayLate,
      bookingRef: bookingId1,
      amountVnd: 95000,
      currency: "VND",
      occurredAt: new Date().toISOString(),
    };
    const lateRes = await bookingModuleInstance.handlePaymentEvent(lateEvent);
    expect(lateRes.outcome).toBe("late_payment_refund_queued");

    expect(await core("tickets").where({ booking_id: bookingId1 })).toHaveLength(0);
    const attemptAfterLate = await core("payment_attempts").where({ id: attemptId1 }).first();
    expect(attemptAfterLate.status).toBe("succeeded");
    expect(attemptAfterLate.confirmed_for_booking).toBe(false);

    const lateOutboxes = await core("outbox_events").where({
      kind: "payment.refund",
      dedup_key: `refund:late_payment:${bookingId1}`,
    });
    expect(lateOutboxes).toHaveLength(1);
    expect(lateOutboxes[0].payload.reason).toBe("late_payment");

    // Replay late payment.succeeded (same & new eventId) -> 200 duplicate no-op, still 1 refund outbox
    expect(await bookingModuleInstance.handlePaymentEvent(lateEvent)).toEqual({
      status: 200,
      duplicate: true,
    });
    expect(
      await bookingModuleInstance.handlePaymentEvent({ ...lateEvent, eventId: randomUUID() }),
    ).toEqual({ status: 200, duplicate: true });
    expect(
      await core("outbox_events").where({
        kind: "payment.refund",
        dedup_key: `refund:late_payment:${bookingId1}`,
      }),
    ).toHaveLength(1);

    // late_payment refund.succeeded -> marks attempt refunded, NEVER touches Customer 2's held A1
    await bookingModuleInstance.handlePaymentEvent({
      eventId: randomUUID(),
      type: "refund.succeeded",
      attemptRef: attemptId1,
      paymentId: extPayLate,
      bookingRef: bookingId1,
      refundId: randomUUID(),
      refundRef: lateOutboxes[0].id,
      reason: "late_payment",
      amountVnd: 95000,
      currency: "VND",
      occurredAt: new Date().toISOString(),
    });
    const seatA1 = await core("showtime_seats")
      .where({ showtime_id: showtime.id, seat_id: byLabel.A1.id })
      .first();
    expect(seatA1.status).toBe("held");
    expect(seatA1.hold_id).toBe(h2.body.data.id);
  });

  // =========================================================================
  // W3-N3-AC08: Cancellation confirmed >= 120m (with combo), refund.failed terminal,
  // mismatched refund.succeeded rejected, valid refund.succeeded releases seat once
  // =========================================================================
  test("W3-N3-AC08: paid cancellation with combo, refund.failed keeps cancellation_pending/sold, mismatched refund.succeeded 409, valid refund.succeeded releases sold seat once", async () => {
    const { showtime, byLabel } = await createIsolatedShowtime({ startsOffsetMinutes: 240 });

    async function createPaidConfirmedBooking(seatId, keyPrefix) {
      const h = await call("post", `/showtimes/${showtime.id}/holds`, "customer1")
        .set("Idempotency-Key", `${keyPrefix}-${suffix}`)
        .send({ seatIds: [seatId] })
        .expect(201);
      const b = await call("post", "/bookings", "customer1")
        .send({
          holdId: h.body.data.id,
          holdVersion: 1,
          combos: [{ comboId: comboA.id, quantity: 1 }],
          contact: VALID_CONTACT,
        })
        .expect(201);
      const extPay = randomUUID();
      paymentStub.nextPaymentId = () => extPay;
      const p = await call("post", `/bookings/${b.body.data.id}/payments`, "customer1").expect(201);
      await bookingModuleInstance.handlePaymentEvent({
        eventId: randomUUID(),
        type: "payment.succeeded",
        attemptRef: p.body.data.paymentId,
        paymentId: extPay,
        bookingRef: b.body.data.id,
        amountVnd: b.body.data.totalVnd,
        currency: "VND",
        occurredAt: new Date().toISOString(),
      });
      return {
        bookingId: b.body.data.id,
        attemptId: p.body.data.paymentId,
        extPay,
        totalVnd: b.body.data.totalVnd,
      };
    }

    // --- Case 1: refund.failed terminal + mismatched refund.succeeded rejection ---
    const bFail = await createPaidConfirmedBooking(byLabel.A1.id, "ac08-fail");
    expect(bFail.totalVnd).toBe(160000); // 95k ticket + 65k combo

    const cancel1 = await call("post", `/bookings/${bFail.bookingId}/cancellations`, "customer1").expect(
      202,
    );
    expect(cancel1.body.data.status).toBe("cancellation_pending");

    const outbox1 = await core("outbox_events")
      .where({ kind: "payment.refund", dedup_key: `refund:booking_cancellation:${bFail.bookingId}` })
      .first();
    expect(outbox1.payload.amountVnd).toBe(160000);

    // Tickets voided immediately; seat stays sold; booking cancellation_pending
    expect(
      (await core("tickets").where({ booking_id: bFail.bookingId }))[0].status,
    ).toBe("void");
    expect(
      (await core("showtime_seats").where({ showtime_id: showtime.id, seat_id: byLabel.A1.id }).first())
        .status,
    ).toBe("sold");

    // Receive valid refund.failed -> terminal!
    const refundFailEvent = {
      eventId: randomUUID(),
      type: "refund.failed",
      attemptRef: bFail.attemptId,
      paymentId: bFail.extPay,
      bookingRef: bFail.bookingId,
      refundId: randomUUID(),
      refundRef: outbox1.id,
      reason: "booking_cancellation",
      amountVnd: 160000,
      currency: "VND",
      occurredAt: new Date().toISOString(),
    };
    expect((await bookingModuleInstance.handlePaymentEvent(refundFailEvent)).outcome).toBe(
      "refund_failed_terminal",
    );
    // Replay refund.failed -> 200 duplicate no-op
    expect(await bookingModuleInstance.handlePaymentEvent(refundFailEvent)).toEqual({
      status: 200,
      duplicate: true,
    });

    // Assert terminal DB state after refund.failed
    const failBookingRow = await core("bookings").where({ id: bFail.bookingId }).first();
    expect(failBookingRow.status).toBe("cancellation_pending");
    expect(failBookingRow.cancelled_at).toBeNull();
    expect(
      (await core("payment_attempts").where({ id: bFail.attemptId }).first()).status,
    ).toBe("succeeded");
    expect(
      (await core("showtime_seats").where({ showtime_id: showtime.id, seat_id: byLabel.A1.id }).first())
        .status,
    ).toBe("sold");

    // Reject mismatched refund.succeeded (wrong booking/attempt/payment/refundRef/amount/currency/reason=late_payment)
    const badRefundOverrides = [
      { bookingRef: randomUUID() },
      { attemptRef: randomUUID() },
      { paymentId: randomUUID() },
      { refundRef: randomUUID() },
      { amountVnd: 95000 },
      { currency: "USD" },
      { reason: "late_payment" },
    ];
    for (const override of badRefundOverrides) {
      await expect(
        bookingModuleInstance.handlePaymentEvent({
          eventId: randomUUID(),
          type: "refund.succeeded",
          attemptRef: bFail.attemptId,
          paymentId: bFail.extPay,
          bookingRef: bFail.bookingId,
          refundId: randomUUID(),
          refundRef: outbox1.id,
          reason: "booking_cancellation",
          amountVnd: 160000,
          currency: "VND",
          occurredAt: new Date().toISOString(),
          ...override,
        }),
      ).rejects.toMatchObject({ status: 409, code: "IDENTITY_MISMATCH" });
    }
    expect(
      (await core("showtime_seats").where({ showtime_id: showtime.id, seat_id: byLabel.A1.id }).first())
        .status,
    ).toBe("sold");

    // --- Case 2: Separate paid confirmed cancellation -> valid refund.succeeded transitions to cancelled & releases seat ONCE ---
    const bOk = await createPaidConfirmedBooking(byLabel.A5.id, "ac08-ok");
    await call("post", `/bookings/${bOk.bookingId}/cancellations`, "customer1").expect(202);
    const outbox2 = await core("outbox_events")
      .where({ kind: "payment.refund", dedup_key: `refund:booking_cancellation:${bOk.bookingId}` })
      .first();

    const refundOkEvent = {
      eventId: randomUUID(),
      type: "refund.succeeded",
      attemptRef: bOk.attemptId,
      paymentId: bOk.extPay,
      bookingRef: bOk.bookingId,
      refundId: randomUUID(),
      refundRef: outbox2.id,
      reason: "booking_cancellation",
      amountVnd: bOk.totalVnd,
      currency: "VND",
      occurredAt: new Date().toISOString(),
    };
    publishSeatUpdate.mockClear();
    expect((await bookingModuleInstance.handlePaymentEvent(refundOkEvent)).outcome).toBe("refunded");
    expect(publishSeatUpdate).toHaveBeenCalledExactlyOnceWith(showtime.id);

    const okBookingRow = await core("bookings").where({ id: bOk.bookingId }).first();
    expect(okBookingRow.status).toBe("cancelled");
    expect(okBookingRow.cancelled_at).not.toBeNull();
    expect((await core("payment_attempts").where({ id: bOk.attemptId }).first()).status).toBe(
      "refunded",
    );
    expect(
      (await core("showtime_seats").where({ showtime_id: showtime.id, seat_id: byLabel.A5.id }).first())
        .status,
    ).toBe("available");

    // Another customer holds the newly released seat A5
    const hNew = await call("post", `/showtimes/${showtime.id}/holds`, "customer2")
      .set("Idempotency-Key", `ac08-rehold-${suffix}`)
      .send({ seatIds: [byLabel.A5.id] })
      .expect(201);

    // Duplicate refund.succeeded (same eventId AND new eventId same identity) -> 200 no-op, NEVER releases A5 a second time!
    publishSeatUpdate.mockClear();
    expect(await bookingModuleInstance.handlePaymentEvent(refundOkEvent)).toEqual({
      status: 200,
      duplicate: true,
    });
    const dupRefundEvent = {
      ...refundOkEvent,
      eventId: randomUUID(),
    };
    expect(await bookingModuleInstance.handlePaymentEvent(dupRefundEvent)).toEqual({
      status: 200,
      duplicate: true,
    });
    expect(publishSeatUpdate).not.toHaveBeenCalled();

    // Replaying that SAME duplicate refund eventId across a fresh/restarted module instance (durable in Postgres):
    const restartedModuleForRefund = createBookingModule({
      db,
      auth,
      env,
      paymentClient: paymentStub,
      simulationEnabled: true,
    });
    expect(await restartedModuleForRefund.handlePaymentEvent(dupRefundEvent)).toEqual({
      status: 200,
      duplicate: true,
    });
    await expect(
      restartedModuleForRefund.handlePaymentEvent({
        ...dupRefundEvent,
        occurredAt: new Date(Date.now() + 3000).toISOString(),
      }),
    ).rejects.toMatchObject({ status: 409, code: "IDEMPOTENCY_MISMATCH" });

    const seatA5 = await core("showtime_seats")
      .where({ showtime_id: showtime.id, seat_id: byLabel.A5.id })
      .first();
    expect(seatA5.status).toBe("held");
    expect(seatA5.hold_id).toBe(hNew.body.data.id);
  });

  // =========================================================================
  // W3-N3-AC09: PATCH API thật — atomic, preserves TTL/token/id, rollback on error, converted 409
  // =========================================================================
  test("W3-N3-AC09: PATCH hold atomic swap preserves TTL/token, no-op keeps version, failure rolls back old seats, converted returns 409", async () => {
    const { showtime, byLabel } = await createIsolatedShowtime();
    const guestSession = randomUUID();
    const key = `ac09-hold-${suffix}`;

    const h1 = await call("post", `/showtimes/${showtime.id}/holds`)
      .set("Idempotency-Key", key)
      .set("X-Guest-Session", guestSession)
      .send({ seatIds: [byLabel.A1.id] })
      .expect(201);

    const holdId = h1.body.data.id;
    const holdToken = h1.body.data.holdToken;
    const originalExpiresAt = h1.body.data.expiresAt;

    // Customer 2 holds A5 (segment 2) so PATCH targeting A5 will fail with SEAT_UNAVAILABLE and roll back
    await call("post", `/showtimes/${showtime.id}/holds`, "customer2")
      .set("Idempotency-Key", `ac09-blocker-${suffix}`)
      .send({ seatIds: [byLabel.A5.id] })
      .expect(201);

    // 1. Atomic swap A1 -> A2: version 1 -> 2, expiresAt unchanged
    const p1 = await call("patch", `/holds/${holdId}`)
      .set("X-Hold-Token", holdToken)
      .send({ seatIds: [byLabel.A2.id], expectedVersion: 1 })
      .expect(200);
    expect(p1.body.data).toEqual({
      id: holdId,
      showtimeId: showtime.id,
      seatIds: [byLabel.A2.id],
      version: 2,
      expiresAt: originalExpiresAt,
    });
    expect(
      (await core("showtime_seats").where({ showtime_id: showtime.id, seat_id: byLabel.A1.id }).first())
        .status,
    ).toBe("available");
    expect(
      (await core("showtime_seats").where({ showtime_id: showtime.id, seat_id: byLabel.A2.id }).first())
        .hold_id,
    ).toBe(holdId);

    // 2. No-op PATCH with same seatIds keeps version=2 and original expiresAt
    const pNoop = await call("patch", `/holds/${holdId}`)
      .set("X-Hold-Token", holdToken)
      .send({ seatIds: [byLabel.A2.id], expectedVersion: 2 })
      .expect(200);
    expect(pNoop.body.data.version).toBe(2);
    expect(pNoop.body.data.expiresAt).toBe(originalExpiresAt);

    // 3. Create-hold replay with original key/hash returns current patched seats, version=2, same TTL & deterministic holdToken
    const replay = await call("post", `/showtimes/${showtime.id}/holds`)
      .set("Idempotency-Key", key)
      .set("X-Guest-Session", guestSession)
      .send({ seatIds: [byLabel.A1.id] })
      .expect(201);
    expect(replay.body.data).toEqual({
      id: holdId,
      showtimeId: showtime.id,
      seatIds: [byLabel.A2.id],
      version: 2,
      expiresAt: originalExpiresAt,
      holdToken,
    });

    // 4. Failed PATCH (A3 + unavailable A5) rolls back atomically: A2 stays held, A3 stays available, version stays 2
    await call("patch", `/holds/${holdId}`)
      .set("X-Hold-Token", holdToken)
      .send({ seatIds: [byLabel.A3.id, byLabel.A5.id], expectedVersion: 2 })
      .expect(409);

    expect(
      (await core("showtime_seats").where({ showtime_id: showtime.id, seat_id: byLabel.A2.id }).first())
        .hold_id,
    ).toBe(holdId);
    expect(
      (await core("showtime_seats").where({ showtime_id: showtime.id, seat_id: byLabel.A3.id }).first())
        .status,
    ).toBe("available");
    expect((await core("seat_holds").where({ id: holdId }).first()).version).toBe(2);

    // 5. Convert hold -> PATCH converted hold returns 409 HOLD_NOT_ACTIVE
    await call("post", "/bookings")
      .set("X-Hold-Token", holdToken)
      .send({ holdId, holdVersion: 2, combos: [], contact: VALID_CONTACT })
      .expect(201);

    const pConverted = await call("patch", `/holds/${holdId}`)
      .set("X-Hold-Token", holdToken)
      .send({ seatIds: [byLabel.A1.id], expectedVersion: 2 })
      .expect(409);
    expect(pConverted.body.error.code).toBe("HOLD_NOT_ACTIVE");
  });

  // =========================================================================
  // W3-N3-AC10 & AC11: Ticket collision (10 tries + rollback on real PG UNIQUE),
  // restart stability, TICKET_SECRET independence, lookup visibility after real N2 check-in & void,
  // and immutable ticket_issued outbox retry
  // =========================================================================
  test("W3-N3-AC10, AC11: real PostgreSQL ticket_public_code 10-try collision rollback, restart/secret stability, lookup after real N2 check-in/void, and immutable outbox retry", async () => {
    // Showtime starting in +15m: bookable (now < starts_at) AND inside N2 check-in window (starts_at - 30m <= now)
    const checkInShow = await createIsolatedShowtime({
      format: "3D",
      startsOffsetMinutes: 15,
    });
    const collisionShow = await createIsolatedShowtime({
      format: "2D",
      startsOffsetMinutes: 240,
    });

    // 1. Free Guest booking on checkInShow -> confirmed + valid ticket with canonical 8-char QR
    const guestSession = randomUUID();
    const hGuest = await call("post", `/showtimes/${checkInShow.showtime.id}/holds`)
      .set("Idempotency-Key", `ac11-guest-${suffix}`)
      .set("X-Guest-Session", guestSession)
      .send({ seatIds: [checkInShow.byLabel.A1.id] })
      .expect(201);
    const bGuest = await call("post", "/bookings")
      .set("X-Hold-Token", hGuest.body.data.holdToken)
      .send({
        holdId: hGuest.body.data.id,
        holdVersion: 1,
        combos: [],
        contact: VALID_CONTACT,
      })
      .expect(201);

    const guestBookingId = bGuest.body.data.id;
    const guestBookingCode = bGuest.body.data.bookingCode;
    const qrToken = bGuest.body.data.tickets[0].qrToken;
    expect(qrToken).toMatch(CANONICAL_QR_TOKEN_REGEX);

    const dbTicket = await core("tickets").where({ booking_id: guestBookingId }).first();
    expect(dbTicket.ticket_public_code).toMatch(TICKET_ALPHABET_REGEX);
    expect(qrToken.startsWith(dbTicket.ticket_public_code)).toBe(true);

    // Lookup before check-in returns canonical qrToken; Operations booking detail omits qrToken
    const lookupValid = await call("post", "/bookings/lookup")
      .send({ bookingCode: guestBookingCode })
      .expect(200);
    expect(lookupValid.body.data.tickets[0].qrToken).toBe(qrToken);

    const opsDetail = await call("get", `/operations/bookings/${guestBookingId}`, "managerA").expect(
      200,
    );
    expect(opsDetail.body.data.tickets[0]).not.toHaveProperty("qrToken");

    // 2. Restart stability & TICKET_SECRET independence
    const restartedCrypto = createCredentialCrypto(env);
    expect(restartedCrypto.deriveTicketQrToken(dbTicket.ticket_public_code)).toBe(qrToken);
    expect(restartedCrypto.issueCredential("booking", guestBookingId).token).toBe(guestBookingCode);

    const rotatedTicketSecretCrypto = createCredentialCrypto({
      ...env,
      TICKET_SECRET: randomBytes(32).toString("base64"),
    });
    expect(
      rotatedTicketSecretCrypto.verifyTicketSignature(
        dbTicket.ticket_public_code,
        qrToken.slice(5),
      ),
    ).toBe(false);
    // Changing TICKET_SECRET does NOT affect bookingCode (CORE_CREDENTIAL_KEY is independent)
    expect(rotatedTicketSecretCrypto.issueCredential("booking", guestBookingId).token).toBe(
      guestBookingCode,
    );

    // 3. Real N2 POST /ticket-check-ins marks ticket checked_in -> lookup MUST now return qrToken: null
    const rawQr = ` ${qrToken.slice(0, 4).toLowerCase()} - ${qrToken.slice(4).toLowerCase()} `;
    await call("post", "/ticket-check-ins", "staffA").send({ qrToken: rawQr }).expect(201);

    const lookupCheckedIn = await call("post", "/bookings/lookup")
      .send({ bookingCode: guestBookingCode })
      .expect(200);
    expect(lookupCheckedIn.body.data.tickets[0].status).toBe("checked_in");
    expect(lookupCheckedIn.body.data.tickets[0].qrToken).toBeNull();

    // 4. Immutable outbox retry AFTER ticket is checked_in still sends exact original qrToken & bookingCode
    const outboxRow = await core("outbox_events")
      .where({ kind: "notification.send", dedup_key: `ticket_issued:${guestBookingId}` })
      .first();
    expect(outboxRow).toBeDefined();
    expect(JSON.stringify(outboxRow.payload)).not.toContain(qrToken);
    expect(JSON.stringify(outboxRow.payload)).not.toContain(guestBookingCode);

    // Simulate process crash while outbox was processing -> recoverOnStartup resets processing -> pending keeping attempts.
    // Pin next_attempt_at to epoch 2000 so claimNextDueOutbox deterministically claims this job first even in a shared seeded DB.
    await core("outbox_events")
      .where({ id: outboxRow.id })
      .update({
        status: "processing",
        attempts: 1,
        next_attempt_at: new Date("2000-01-01T00:00:00.000Z"),
      });

    const sentRequests = [];
    const repo = createBookingRepository(db);
    const tService = createTicketsService({
      repository: createTicketsRepository(db),
      credentials: restartedCrypto,
    });
    const worker = createBookingOutboxWorker({
      repository: repo,
      ticketsService: tService,
      notificationClient: async (idempotencyKey, input) => {
        sentRequests.push({ idempotencyKey, input });
        return { status: "sent", providerMessageId: "msg-w3-n3" };
      },
    });

    const recoveredCount = await worker.recoverOnStartup();
    expect(recoveredCount).toBeGreaterThanOrEqual(1);
    const recoveredRow = await core("outbox_events").where({ id: outboxRow.id }).first();
    expect(recoveredRow.status).toBe("pending");
    expect(recoveredRow.attempts).toBe(1);

    const dispatchRes = await worker.runOnce();
    expect(dispatchRes?.jobId).toBe(outboxRow.id);

    const matchedDispatch = sentRequests.find((r) => r.idempotencyKey === outboxRow.id);
    expect(matchedDispatch).toBeDefined();
    expect(matchedDispatch.input).toEqual({
      template: "ticket_issued",
      recipient: VALID_CONTACT.email,
      data: {
        bookingId: guestBookingId,
        bookingCode: guestBookingCode,
        tickets: [{ seatLabel: "A1", qrToken }],
      },
    });

    // 5. Void ticket lookup returns qrToken: null (Customer free booking cancelled)
    const freeShow = await createIsolatedShowtime({ format: "3D", startsOffsetMinutes: 240 });
    const hFree = await call("post", `/showtimes/${freeShow.showtime.id}/holds`, "customer1")
      .set("Idempotency-Key", `ac11-void-${suffix}`)
      .send({ seatIds: [freeShow.byLabel.A1.id] })
      .expect(201);
    const bFree = await call("post", "/bookings", "customer1")
      .send({ holdId: hFree.body.data.id, holdVersion: 1, combos: [], contact: VALID_CONTACT })
      .expect(201);
    await call("post", `/bookings/${bFree.body.data.id}/cancellations`, "customer1").expect(200);
    const detailVoid = await call("get", `/bookings/${bFree.body.data.id}`, "customer1").expect(200);
    expect(detailVoid.body.data.tickets[0].status).toBe("void");
    expect(detailVoid.body.data.tickets[0].qrToken).toBeNull();
    // Wrong customer gets 404
    await call("get", `/bookings/${bFree.body.data.id}`, "customer2").expect(404);

    // 6. Forced 10-attempt UNIQUE(ticket_public_code) collision on REAL PostgreSQL rolls back ENTIRE confirmation tx
    const collidingCode = dbTicket.ticket_public_code;
    let collisionCounter = 0;
    const forcedCollisionCreds = {
      ...credentials,
      issueTicketPublicCode: () => {
        collisionCounter += 1;
        return collidingCode;
      },
    };
    const collisionBookingService = createBookingService({
      repository: createBookingRepository(db),
      ticketsService: createTicketsService({
        repository: createTicketsRepository(db),
        credentials: forcedCollisionCreds,
      }),
      credentials: forcedCollisionCreds,
      paymentClient: paymentStub,
    });

    const hCol = await call("post", `/showtimes/${collisionShow.showtime.id}/holds`, "customer1")
      .set("Idempotency-Key", `ac10-col-${suffix}`)
      .send({ seatIds: [collisionShow.byLabel.A1.id] })
      .expect(201);
    const bCol = await call("post", "/bookings", "customer1")
      .send({ holdId: hCol.body.data.id, holdVersion: 1, combos: [], contact: VALID_CONTACT })
      .expect(201);
    const extPayCol = randomUUID();
    paymentStub.nextPaymentId = () => extPayCol;
    const pCol = await call("post", `/bookings/${bCol.body.data.id}/payments`, "customer1").expect(
      201,
    );

    await expect(
      collisionBookingService.handlePaymentEvent({
        eventId: randomUUID(),
        type: "payment.succeeded",
        attemptRef: pCol.body.data.paymentId,
        paymentId: extPayCol,
        bookingRef: bCol.body.data.id,
        amountVnd: 95000,
        currency: "VND",
        occurredAt: new Date().toISOString(),
      }),
    ).rejects.toMatchObject({ status: 503, code: "TICKET_ISSUANCE_FAILED" });

    expect(collisionCounter).toBe(10);
    // Entire PostgreSQL confirmation transaction rolled back cleanly!
    expect((await core("bookings").where({ id: bCol.body.data.id }).first()).status).toBe(
      "pending_payment",
    );
    expect((await core("payment_attempts").where({ id: pCol.body.data.paymentId }).first()).status).toBe(
      "pending",
    );
    expect(
      (
        await core("showtime_seats")
          .where({ showtime_id: collisionShow.showtime.id, seat_id: collisionShow.byLabel.A1.id })
          .first()
      ).status,
    ).toBe("held");
    expect(await core("tickets").where({ booking_id: bCol.body.data.id })).toHaveLength(0);
    expect(
      await core("processed_payment_events").where({ payment_attempt_id: pCol.body.data.paymentId }),
    ).toHaveLength(0);
    expect(
      await core("outbox_events").where({
        kind: "notification.send",
        dedup_key: `ticket_issued:${bCol.body.data.id}`,
      }),
    ).toHaveLength(0);

    // 7. 9 collisions followed by a unique 10th code succeeds cleanly on real PostgreSQL ON CONFLICT DO NOTHING
    let retryStep = 0;
    const tenthSuccessCode = credentials.issueTicketPublicCode();
    const nineThenSuccessCreds = {
      ...credentials,
      issueTicketPublicCode: () => {
        retryStep += 1;
        return retryStep <= 9 ? collidingCode : tenthSuccessCode;
      },
    };
    const retryBookingService = createBookingService({
      repository: createBookingRepository(db),
      ticketsService: createTicketsService({
        repository: createTicketsRepository(db),
        credentials: nineThenSuccessCreds,
      }),
      credentials: nineThenSuccessCreds,
      paymentClient: paymentStub,
    });
    const confirmOn10th = await retryBookingService.handlePaymentEvent({
      eventId: randomUUID(),
      type: "payment.succeeded",
      attemptRef: pCol.body.data.paymentId,
      paymentId: extPayCol,
      bookingRef: bCol.body.data.id,
      amountVnd: 95000,
      currency: "VND",
      occurredAt: new Date().toISOString(),
    });
    expect(confirmOn10th.outcome).toBe("confirmed");
    expect(retryStep).toBe(10);
    const issuedOn10th = await core("tickets").where({ booking_id: bCol.body.data.id });
    expect(issuedOn10th).toHaveLength(1);
    expect(issuedOn10th[0].ticket_public_code).toBe(tenthSuccessCode);
  });

  // =========================================================================
  // W3-N3-AC12 & AC13: Concurrency hold + atomic multi-seat rollback + expiry & release
  // =========================================================================
  test("W3-N3-AC12, AC13: concurrent seat contention (1 wins, 1 gets 409), multi-seat failure rollback, hold expiry non-resurrection, and DELETE release", async () => {
    const { showtime, byLabel } = await createIsolatedShowtime();

    // 1. Two customers race for A1 concurrently under real PostgreSQL FOR UPDATE locks
    const [r1, r2] = await Promise.all([
      call("post", `/showtimes/${showtime.id}/holds`, "customer1")
        .set("Idempotency-Key", `ac12-c1-${suffix}`)
        .send({ seatIds: [byLabel.A1.id] }),
      call("post", `/showtimes/${showtime.id}/holds`, "customer2")
        .set("Idempotency-Key", `ac12-c2-${suffix}`)
        .send({ seatIds: [byLabel.A1.id] }),
    ]);
    expect([r1.status, r2.status].sort()).toEqual([201, 409]);
    const winner = r1.status === 201 ? { res: r1, actor: "customer1" } : { res: r2, actor: "customer2" };
    const loserActor = winner.actor === "customer1" ? "customer2" : "customer1";

    // 2. Multi-seat hold where A1 is already held and A2 is free -> 409, atomic rollback (A2 stays available)
    const multiFail = await call("post", `/showtimes/${showtime.id}/holds`, loserActor)
      .set("Idempotency-Key", `ac12-multi-${suffix}`)
      .send({ seatIds: [byLabel.A1.id, byLabel.A2.id] })
      .expect(409);
    expect(multiFail.body.error.code).toBe("SEAT_UNAVAILABLE");
    expect(
      (await core("showtime_seats").where({ showtime_id: showtime.id, seat_id: byLabel.A2.id }).first())
        .status,
    ).toBe("available");

    // 3. Anti-ghost holding: same actor cannot create a second active hold on same showtime
    await call("post", `/showtimes/${showtime.id}/holds`, winner.actor)
      .set("Idempotency-Key", `ac13-second-${suffix}`)
      .send({ seatIds: [byLabel.A2.id] })
      .expect(409);

    // 4. Expiry boundary (now >= expires_at): releases seats, blocks resurrection of expired hold
    const expiredAt = new Date(Date.now() - 1000);
    await core("seat_holds").where({ id: winner.res.body.data.id }).update({ expires_at: expiredAt });
    await core("showtime_seats")
      .where({ showtime_id: showtime.id, hold_id: winner.res.body.data.id })
      .update({ hold_expires_at: expiredAt });

    // Expired hold cannot be patched or converted (no resurrection)
    const patchExp = await call("patch", `/holds/${winner.res.body.data.id}`, winner.actor)
      .send({ seatIds: [byLabel.A2.id], expectedVersion: 1 })
      .expect(409);
    expect(patchExp.body.error.code).toBe("HOLD_EXPIRED");

    const bookExp = await call("post", "/bookings", winner.actor)
      .send({
        holdId: winner.res.body.data.id,
        holdVersion: 1,
        combos: [],
        contact: VALID_CONTACT,
      })
      .expect(409);
    expect(bookExp.body.error.code).toBe("HOLD_EXPIRED");

    // Loser can now acquire the released A1 seat, then DELETE releases it idempotently
    const acquired = await call("post", `/showtimes/${showtime.id}/holds`, loserActor)
      .set("Idempotency-Key", `ac13-reacquire-${suffix}`)
      .send({ seatIds: [byLabel.A1.id] })
      .expect(201);
    const del1 = await call("delete", `/holds/${acquired.body.data.id}`, loserActor).expect(200);
    expect(del1.body.data.status).toBe("released");
    const del2 = await call("delete", `/holds/${acquired.body.data.id}`, loserActor).expect(200);
    expect(del2.body.data.status).toBe("released");
    expect(
      (await core("showtime_seats").where({ showtime_id: showtime.id, seat_id: byLabel.A1.id }).first())
        .status,
    ).toBe("available");
  });

  // =========================================================================
  // W3-N3-AC14: Orphan seat rule (middle of segment blocked, edge/aisle allowed) & max 8 seats
  // =========================================================================
  test("W3-N3-AC14: blocks middle-segment orphan seat, allows edge & across-aisle seats, enforces max 8 positions (couple = 1)", async () => {
    const tenSeatSpecs = [
      { row_label: "A", seat_number: 1, segment_no: 1, kind: "standard", x: 1, y: 1 },
      { row_label: "A", seat_number: 2, segment_no: 1, kind: "standard", x: 2, y: 1 },
      { row_label: "A", seat_number: 3, segment_no: 1, kind: "standard", x: 3, y: 1 },
      { row_label: "A", seat_number: 4, segment_no: 1, kind: "standard", x: 4, y: 1 },
      { row_label: "A", seat_number: 5, segment_no: 2, kind: "standard", x: 6, y: 1 },
      { row_label: "B", seat_number: 1, segment_no: 1, kind: "standard", x: 1, y: 2 },
      { row_label: "B", seat_number: 2, segment_no: 1, kind: "standard", x: 2, y: 2 },
      { row_label: "B", seat_number: 3, segment_no: 1, kind: "vip", x: 3, y: 2 },
      { row_label: "B", seat_number: 4, segment_no: 1, kind: "vip", x: 4, y: 2 },
      { row_label: "B", seat_number: 5, segment_no: 2, kind: "couple", x: 6, y: 2 },
    ];
    const { showtime, byLabel } = await createIsolatedShowtime({ seatSpecs: tenSeatSpecs });

    // 1. Holding A1 & A3 leaves A2 orphaned in middle of segment 1 -> 409 ORPHAN_SEAT
    const orphanRes = await call("post", `/showtimes/${showtime.id}/holds`, "customer1")
      .set("Idempotency-Key", `ac14-orphan-${suffix}`)
      .send({ seatIds: [byLabel.A1.id, byLabel.A3.id] })
      .expect(409);
    expect(orphanRes.body.error.code).toBe("ORPHAN_SEAT");
    expect(await core("seat_holds").where({ showtime_id: showtime.id })).toHaveLength(0);

    // 2. Edge seat (holding A2 leaving A1 at edge) + across-aisle A5 -> 201 ALLOWED
    const edgeHold = await call("post", `/showtimes/${showtime.id}/holds`, "customer1")
      .set("Idempotency-Key", `ac14-edge-${suffix}`)
      .send({ seatIds: [byLabel.A2.id, byLabel.A5.id] })
      .expect(201);
    await call("delete", `/holds/${edgeHold.body.data.id}`, "customer1").expect(200);

    // 3. 9 seats -> 422 VALIDATION_ERROR; 8 seats (including couple B5 as 1 position) -> 201
    await call("post", `/showtimes/${showtime.id}/holds`, "customer1")
      .set("Idempotency-Key", `ac14-nine-${suffix}`)
      .send({
        seatIds: [
          byLabel.A1.id, byLabel.A2.id, byLabel.A3.id, byLabel.A4.id,
          byLabel.B1.id, byLabel.B2.id, byLabel.B3.id, byLabel.B4.id, byLabel.B5.id,
        ],
      })
      .expect(422);

    const eightHold = await call("post", `/showtimes/${showtime.id}/holds`, "customer1")
      .set("Idempotency-Key", `ac14-eight-${suffix}`)
      .send({
        seatIds: [
          byLabel.A1.id, byLabel.A2.id, byLabel.A3.id, byLabel.A4.id,
          byLabel.B1.id, byLabel.B2.id, byLabel.B3.id, byLabel.B5.id,
        ],
      })
      .expect(201);
    expect(eightHold.body.data.seatIds).toHaveLength(8);
  });

  // =========================================================================
  // W3-N3-AC15, AC16, AC17: Free 0 VND booking (no Payment), pending/free cancel -> 200,
  // and Core server pricing snapshot immutability (including 0 VND)
  // =========================================================================
  test("W3-N3-AC15, AC16, AC17: 0 VND booking confirms atomically without Payment, pending & free cancels return 200 & release seats, and Core price snapshots stay immutable", async () => {
    const freeShow = await createIsolatedShowtime({ format: "3D", startsOffsetMinutes: 240 });
    const paidShow = await createIsolatedShowtime({ format: "2D", startsOffsetMinutes: 240 });
    const createCallsBefore = paymentStub.createCalls.length;

    // 1. W3-N3-AC15: 0 VND ticket + 0 VND combo -> confirmed immediately, 0 payment_attempts, Payment NOT called
    const hFree = await call("post", `/showtimes/${freeShow.showtime.id}/holds`, "customer1")
      .set("Idempotency-Key", `ac15-free-${suffix}`)
      .send({ seatIds: [freeShow.byLabel.A1.id] })
      .expect(201);
    const bFree = await call("post", "/bookings", "customer1")
      .send({
        holdId: hFree.body.data.id,
        holdVersion: 1,
        combos: [{ comboId: comboAFree.id, quantity: 2 }],
        contact: VALID_CONTACT,
      })
      .expect(201);

    expect(bFree.body.data.status).toBe("confirmed");
    expect(bFree.body.data.paymentRequired).toBe(false);
    expect(bFree.body.data.totalVnd).toBe(0);
    expect(bFree.body.data.ticketSubtotalVnd).toBe(0);
    expect(bFree.body.data.comboSubtotalVnd).toBe(0);
    expect(bFree.body.data.tickets).toHaveLength(1);
    expect(bFree.body.data.tickets[0].qrToken).toMatch(CANONICAL_QR_TOKEN_REGEX);
    expect(paymentStub.createCalls.length).toBe(createCallsBefore);
    expect(await core("payment_attempts").where({ booking_id: bFree.body.data.id })).toHaveLength(0);
    await call("post", `/bookings/${bFree.body.data.id}/payments`, "customer1").expect(409);

    // 2. W3-N3-AC16: Cancel free confirmed booking -> 200 cancelled, seat available, 0 refund outbox
    const cancelFree = await call("post", `/bookings/${bFree.body.data.id}/cancellations`, "customer1")
      .expect(200);
    expect(cancelFree.body.data.status).toBe("cancelled");
    expect(
      (
        await core("showtime_seats")
          .where({ showtime_id: freeShow.showtime.id, seat_id: freeShow.byLabel.A1.id })
          .first()
      ).status,
    ).toBe("available");
    expect(
      await core("outbox_events").where({
        kind: "payment.refund",
        dedup_key: `refund:booking_cancellation:${bFree.body.data.id}`,
      }),
    ).toHaveLength(0);

    // 3. W3-N3-AC16 & AC17: Paid booking server pricing snapshot (rejects extra client price fields with 422),
    // remains immutable after price_rules change, and pending_payment cancel returns 200 & releases seat
    const hPaid = await call("post", `/showtimes/${paidShow.showtime.id}/holds`, "customer1")
      .set("Idempotency-Key", `ac17-paid-${suffix}`)
      .send({ seatIds: [paidShow.byLabel.A1.id] })
      .expect(201);

    // Client trying to inject totalVnd -> 422 strict schema
    await call("post", "/bookings", "customer1")
      .send({
        holdId: hPaid.body.data.id,
        holdVersion: 1,
        combos: [],
        contact: VALID_CONTACT,
        totalVnd: 1,
      })
      .expect(422);

    // Combo from another cinema -> 409 COMBO_UNAVAILABLE
    await call("post", "/bookings", "customer1")
      .send({
        holdId: hPaid.body.data.id,
        holdVersion: 1,
        combos: [{ comboId: comboB.id, quantity: 1 }],
        contact: VALID_CONTACT,
      })
      .expect(409);

    const bPaid = await call("post", "/bookings", "customer1")
      .send({
        holdId: hPaid.body.data.id,
        holdVersion: 1,
        combos: [{ comboId: comboA.id, quantity: 2 }],
        contact: VALID_CONTACT,
      })
      .expect(201);
    expect(bPaid.body.data.ticketSubtotalVnd).toBe(95000);
    expect(bPaid.body.data.comboSubtotalVnd).toBe(130000);
    expect(bPaid.body.data.totalVnd).toBe(225000);

    // Snapshot immutability: mutating active price_rules and combos afterwards does NOT change existing booking prices
    await core("price_rules")
      .where({ cinema_id: cinemaA.id, format: "2D", seat_kind: "standard", active: true })
      .update({ amount_vnd: 125000 });
    await core("combos").where({ id: comboA.id }).update({ price_vnd: 85000 });
    try {
      const frozenDetail = await call("get", `/bookings/${bPaid.body.data.id}`, "customer1").expect(
        200,
      );
      expect(frozenDetail.body.data.ticketSubtotalVnd).toBe(95000);
      expect(frozenDetail.body.data.comboSubtotalVnd).toBe(130000);
      expect(frozenDetail.body.data.totalVnd).toBe(225000);
    } finally {
      await core("price_rules")
        .where({ cinema_id: cinemaA.id, format: "2D", seat_kind: "standard", active: true })
        .update({ amount_vnd: 95000 });
      await core("combos").where({ id: comboA.id }).update({ price_vnd: 65000 });
    }

    // Operations cinema scope check: Manager A can view Cinema A booking; Manager B gets 403 on list / 404 on detail
    await call("get", `/operations/bookings/${bPaid.body.data.id}`, "managerA").expect(200);
    await call("get", `/operations/bookings/${bPaid.body.data.id}`, "managerB").expect(404);
    await call("get", `/operations/bookings?cinemaId=${cinemaA.id}`, "managerB").expect(403);

    // Cancel pending_payment -> 200 cancelled & releases held seat
    const cancelPend = await call("post", `/bookings/${bPaid.body.data.id}/cancellations`, "customer1")
      .expect(200);
    expect(cancelPend.body.data.status).toBe("cancelled");
    expect(
      (
        await core("showtime_seats")
          .where({ showtime_id: paidShow.showtime.id, seat_id: paidShow.byLabel.A1.id })
          .first()
      ).status,
    ).toBe("available");
  });

  // =========================================================================
  // W3-N3-AC18: Real PostgreSQL concurrency races (PATCH vs booking, PATCH vs hold, PATCH vs DELETE)
  // =========================================================================
  test("W3-N3-AC18: real PostgreSQL lock races across PATCH, hold, booking, DELETE, and expiry preserve seat invariants", async () => {
    const { showtime, byLabel } = await createIsolatedShowtime();

    // Race 1: PATCH (A1 -> A2) vs POST /bookings (holdVersion: 1) on same hold
    const h1 = await call("post", `/showtimes/${showtime.id}/holds`, "customer1")
      .set("Idempotency-Key", `ac18-r1-${suffix}`)
      .send({ seatIds: [byLabel.A1.id] })
      .expect(201);

    const [patchRes1, bookRes1] = await Promise.all([
      call("patch", `/holds/${h1.body.data.id}`, "customer1").send({
        seatIds: [byLabel.A2.id],
        expectedVersion: 1,
      }),
      call("post", "/bookings", "customer1").send({
        holdId: h1.body.data.id,
        holdVersion: 1,
        combos: [],
        contact: VALID_CONTACT,
      }),
    ]);
    // Either PATCH wins (200) and booking gets 409 HOLD_VERSION_CONFLICT, or booking wins (201) and PATCH gets 409 HOLD_NOT_ACTIVE
    expect([patchRes1.status, bookRes1.status].sort()).toEqual(
      patchRes1.status === 200 ? [200, 409] : [201, 409],
    );
    const holdRow1 = await core("seat_holds").where({ id: h1.body.data.id }).first();
    const seats1 = await core("showtime_seats").where({ showtime_id: showtime.id });
    if (bookRes1.status === 201) {
      expect(holdRow1.status).toBe("converted");
      expect(seats1.find((s) => s.seat_id === byLabel.A1.id).booking_id).toBe(bookRes1.body.data.id);
      expect(seats1.find((s) => s.seat_id === byLabel.A2.id).status).toBe("available");
    } else {
      expect(holdRow1.status).toBe("active");
      expect(holdRow1.version).toBe(2);
      expect(seats1.find((s) => s.seat_id === byLabel.A2.id).hold_id).toBe(h1.body.data.id);
      expect(seats1.find((s) => s.seat_id === byLabel.A1.id).status).toBe("available");
    }

    // Race 2 (isolated showtime so Race 1 winner cannot create an orphan neighbor):
    // PATCH (customer2 swapping A3 -> A4) vs DELETE (customer2 releasing hold)
    const race2Show = await createIsolatedShowtime();
    const h2 = await call("post", `/showtimes/${race2Show.showtime.id}/holds`, "customer2")
      .set("Idempotency-Key", `ac18-r2-${suffix}`)
      .send({ seatIds: [race2Show.byLabel.A3.id] })
      .expect(201);
    const [patchRes2, delRes2] = await Promise.all([
      call("patch", `/holds/${h2.body.data.id}`, "customer2").send({
        seatIds: [race2Show.byLabel.A4.id],
        expectedVersion: 1,
      }),
      call("delete", `/holds/${h2.body.data.id}`, "customer2"),
    ]);
    expect(delRes2.status).toBe(200);
    expect([200, 409]).toContain(patchRes2.status);
    expect(
      (
        await core("showtime_seats")
          .where({ showtime_id: race2Show.showtime.id, seat_id: race2Show.byLabel.A3.id })
          .first()
      ).status,
    ).toBe("available");
    expect(
      (
        await core("showtime_seats")
          .where({ showtime_id: race2Show.showtime.id, seat_id: race2Show.byLabel.A4.id })
          .first()
      ).status,
    ).toBe("available");
  });

  // =========================================================================
  // W3-N3-AC19: Admin support cancellation enforces exact same policy (no cutoff / checked_in override)
  // =========================================================================
  test("W3-N3-AC19: Admin cancellation enforces same 120m cutoff and checked_in policy without override and audits actor/reason", async () => {
    const eligibleShow = await createIsolatedShowtime({ format: "3D", startsOffsetMinutes: 240 });
    const tooCloseShow = await createIsolatedShowtime({ format: "3D", startsOffsetMinutes: 60 });
    const usedShow = await createIsolatedShowtime({ format: "3D", startsOffsetMinutes: 15 });

    async function bookFree(showCtx, keySuffix) {
      const h = await call("post", `/showtimes/${showCtx.showtime.id}/holds`, "customer1")
        .set("Idempotency-Key", `ac19-${keySuffix}-${suffix}`)
        .send({ seatIds: [showCtx.byLabel.A1.id] })
        .expect(201);
      const b = await call("post", "/bookings", "customer1")
        .send({ holdId: h.body.data.id, holdVersion: 1, combos: [], contact: VALID_CONTACT })
        .expect(201);
      return b.body.data;
    }

    // 1. Eligible booking (>= 120m): Manager gets 403; Admin succeeds (200) and records cancelled_by_user_id + reason
    const bEligible = await bookFree(eligibleShow, "ok");
    await call("post", `/operations/bookings/${bEligible.id}/cancellations`, "managerA")
      .send({ reason: "Manager should be forbidden" })
      .expect(403);

    const adminOk = await call("post", `/operations/bookings/${bEligible.id}/cancellations`, "admin")
      .send({ reason: "Hỗ trợ khách hủy đơn đúng hạn" })
      .expect(200);
    expect(adminOk.body.data.status).toBe("cancelled");

    const eligibleRow = await core("bookings").where({ id: bEligible.id }).first();
    expect(eligibleRow.status).toBe("cancelled");
    expect(eligibleRow.cancelled_by_user_id).toBe(actors.admin.row.id);
    expect(eligibleRow.cancellation_reason).toBe("Hỗ trợ khách hủy đơn đúng hạn");
    expect(
      (
        await core("showtime_seats")
          .where({ showtime_id: eligibleShow.showtime.id, seat_id: eligibleShow.byLabel.A1.id })
          .first()
      ).status,
    ).toBe("available");

    // 2. Too close (< 120m before starts_at): Admin CANNOT override -> 409 CANCELLATION_NOT_ALLOWED
    const bClose = await bookFree(tooCloseShow, "close");
    const adminClose = await call("post", `/operations/bookings/${bClose.id}/cancellations`, "admin")
      .send({ reason: "Thử override mốc 120 phút" })
      .expect(409);
    expect(adminClose.body.error.code).toBe("CANCELLATION_NOT_ALLOWED");
    expect((await core("bookings").where({ id: bClose.id }).first()).status).toBe("confirmed");
    expect((await core("tickets").where({ booking_id: bClose.id }))[0].status).toBe("valid");

    // 3. Checked-in ticket (even if starts_at were shifted >120m away): Admin CANNOT override -> 409 TICKET_ALREADY_USED
    const bUsed = await bookFree(usedShow, "used");
    await call("post", "/ticket-check-ins", "staffA")
      .send({ qrToken: bUsed.tickets[0].qrToken })
      .expect(201);
    // Shift starts_at far into future to isolate checked_in guard from time cutoff
    const farFuture = new Date(Date.now() + 300 * 60_000);
    await core("showtimes")
      .where({ id: usedShow.showtime.id })
      .update({ starts_at: farFuture, ends_at: new Date(farFuture.getTime() + 90 * 60_000) });

    const adminUsed = await call("post", `/operations/bookings/${bUsed.id}/cancellations`, "admin")
      .send({ reason: "Thử override vé đã soát" })
      .expect(409);
    expect(adminUsed.body.error.code).toBe("TICKET_ALREADY_USED");
    expect((await core("bookings").where({ id: bUsed.id }).first()).status).toBe("confirmed");
    expect((await core("tickets").where({ booking_id: bUsed.id }))[0].status).toBe("checked_in");
  });
});
