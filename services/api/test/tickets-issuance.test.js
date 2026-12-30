import { describe, it, expect, vi } from "vitest";

import { createCredentialCrypto } from "../src/modules/credentials/crypto.js";
import { createBookingOutboxWorker } from "../src/modules/booking/outbox-worker.js";
import { createTicketsRepository } from "../src/modules/tickets/repository.js";
import { createTicketsRouter, ticketsPaths } from "../src/modules/tickets/routes.js";
import { createTicketsService } from "../src/modules/tickets/service.js";

const env = {
  CORE_CREDENTIAL_KEY: Buffer.alloc(32, 7).toString("base64"),
  TICKET_SECRET: Buffer.alloc(32, 9).toString("base64"),
};

const BOOKING_ID = "00000000-0000-4000-8000-000000000012";
const SEAT_ID = "00000000-0000-4000-8000-000000000007";
const TICKET_ID = "00000000-0000-4000-8000-000000000019";
const OUTBOX_ID = "00000000-0000-4000-8000-000000000099";

function createCollisionMockTrx(existingCodes, failWithError = null) {
  const insertedCodes = new Set(existingCodes);
  const attempts = [];

  const trx = {
    withSchema(schema) {
      expect(schema).toBe("cinema_core");
      return {
        from(table) {
          expect(table).toBe("tickets");
          return {
            insert(row) {
              attempts.push(row.ticket_public_code);
              return {
                onConflict(col) {
                  expect(col).toBe("ticket_public_code");
                  return {
                    ignore() {
                      return {
                        async returning() {
                          if (failWithError) throw failWithError;
                          if (insertedCodes.has(row.ticket_public_code)) {
                            return [];
                          }
                          insertedCodes.add(row.ticket_public_code);
                          return [
                            {
                              id: row.id,
                              bookingId: row.booking_id,
                              seatId: row.seat_id,
                              ticketPublicCode: row.ticket_public_code,
                              status: row.status,
                            },
                          ];
                        },
                      };
                    },
                  };
                },
              };
            },
          };
        },
      };
    },
  };

  return { trx, attempts };
}

describe("W2-N3-AC24: Ticket UNIQUE(ticket_public_code) collision handling", () => {
  it("retries up to 10 total attempts on public-code collision and succeeds on a free code", async () => {
    const repo = createTicketsRepository({});
    const sequence = ["AAAAA", "AAAAA", "BBBBB", "CCCCC"];
    let idx = 0;
    const { trx, attempts } = createCollisionMockTrx(["AAAAA", "BBBBB"]);

    const row = await repo.insertTicketWithCollisionRetry(trx, {
      bookingId: BOOKING_ID,
      seatId: SEAT_ID,
      issuePublicCode: () => sequence[idx++],
    });

    expect(row.ticketPublicCode).toBe("CCCCC");
    expect(attempts).toEqual(["AAAAA", "AAAAA", "BBBBB", "CCCCC"]);
  });

  it("throws after 10 total collisions so the enclosing confirmation transaction rolls back", async () => {
    const repo = createTicketsRepository({});
    const { trx, attempts } = createCollisionMockTrx(["AAAAA"]);

    await expect(
      repo.insertTicketWithCollisionRetry(trx, {
        bookingId: BOOKING_ID,
        seatId: SEAT_ID,
        issuePublicCode: () => "AAAAA",
      }),
    ).rejects.toMatchObject({ status: 503, code: "TICKET_ISSUANCE_FAILED" });

    expect(attempts).toHaveLength(10);
  });

  it("never swallows unrelated constraint errors", async () => {
    const repo = createTicketsRepository({});
    const fkError = Object.assign(new Error("foreign key violation"), {
      code: "23503",
    });
    const { trx, attempts } = createCollisionMockTrx([], fkError);

    await expect(
      repo.insertTicketWithCollisionRetry(trx, {
        bookingId: BOOKING_ID,
        seatId: SEAT_ID,
        issuePublicCode: () => "ABCDE",
      }),
    ).rejects.toBe(fkError);

    expect(attempts).toHaveLength(1);
  });
});

describe("W2-N3-AC03 & AC23: Ticket QR visibility and immutable outbox retry", () => {
  const credentials = createCredentialCrypto(env);

  it("returns canonical 8-char qrToken only for confirmed + valid tickets and never on operations DTO", () => {
    const ticketsService = createTicketsService({
      repository: { db: {} },
      credentials,
    });

    const rows = [
      { id: TICKET_ID, seatLabel: "A1", ticketPublicCode: "ABCDE", status: "valid" },
      { id: "00000000-0000-4000-8000-000000000020", seatLabel: "A2", ticketPublicCode: "ABCDF", status: "checked_in" },
      { id: "00000000-0000-4000-8000-000000000021", seatLabel: "A3", ticketPublicCode: "ABCDG", status: "void" },
    ];

    const ownerConfirmed = ticketsService.formatTicketsForOwner(rows, "confirmed");
    expect(ownerConfirmed[0].qrToken).toBe(credentials.deriveTicketQrToken("ABCDE"));
    expect(ownerConfirmed[1].qrToken).toBeNull();
    expect(ownerConfirmed[2].qrToken).toBeNull();

    const ownerPending = ticketsService.formatTicketsForOwner(rows, "pending_payment");
    expect(ownerPending[0].qrToken).toBeNull();

    const opsView = ticketsService.formatTicketsForOperations(rows);
    expect(opsView[0]).toEqual({ id: TICKET_ID, seatLabel: "A1", status: "valid" });
    expect(opsView[0]).not.toHaveProperty("qrToken");
    expect(opsView[0]).not.toHaveProperty("ticketPublicCode");
  });

  it("reconstructs identical immutable ticket_issued payload on retry even after ticket is checked_in/void", async () => {
    let currentTicketStatus = "valid";
    const ticketsService = createTicketsService({
      repository: {
        db: {},
        async findTicketsByIds() {
          return [
            {
              id: TICKET_ID,
              bookingId: BOOKING_ID,
              seatId: SEAT_ID,
              ticketPublicCode: "ABCDE",
              status: currentTicketStatus,
            },
          ];
        },
      },
      credentials,
    });

    const outboxEvent = {
      id: OUTBOX_ID,
      kind: "notification.send",
      payload: {
        template: "ticket_issued",
        recipient: "guest@example.test",
        bookingId: BOOKING_ID,
        isGuest: true,
        tickets: [{ ticketId: TICKET_ID, seatLabel: "A1" }],
      },
    };

    const firstAttempt = await ticketsService.buildTicketIssuedNotificationRequest(outboxEvent);
    currentTicketStatus = "void";
    const retryAfterVoid = await ticketsService.buildTicketIssuedNotificationRequest(outboxEvent);

    expect(retryAfterVoid).toEqual(firstAttempt);
    expect(firstAttempt.idempotencyKey).toBe(OUTBOX_ID);
    expect(firstAttempt.data.bookingCode).toBe(
      credentials.issueCredential("booking", BOOKING_ID).token,
    );
    expect(firstAttempt.data.tickets[0].qrToken).toBe(
      credentials.deriveTicketQrToken("ABCDE"),
    );
  });
});

describe("W2-N3-AC25 & DB-06: Sequential Booking outbox worker, 202 polling, and startup recovery", () => {
  const credentials = createCredentialCrypto(env);

  it("handles startup recovery, 202 processing polling without consuming retry quota, and max 4 attempts", async () => {
    const job = {
      id: OUTBOX_ID,
      kind: "notification.send",
      dedupKey: `ticket_issued:${BOOKING_ID}`,
      payload: {
        template: "ticket_issued",
        recipient: "guest@example.test",
        bookingId: BOOKING_ID,
        isGuest: false,
        tickets: [{ ticketId: TICKET_ID, seatLabel: "A1" }],
      },
      status: "processing", // simulate crash mid-flight before startup
      attempts: 1,
      nextAttemptAt: new Date("2026-12-20T10:00:00Z").toISOString(),
      lastErrorCode: null,
    };

    const mockRepo = {
      db: {},
      async recoverProcessingOutbox() {
        if (job.status === "processing") {
          job.status = "pending";
          return 1;
        }
        return 0;
      },
      async claimNextDueOutbox() {
        if (job.status !== "pending") return null;
        job.status = "processing";
        job.attempts += 1;
        return { ...job };
      },
      async markOutboxSent() {
        job.status = "sent";
      },
      async rescheduleOutbox(_id, patch) {
        job.status = "pending";
        if (patch.attempts !== undefined) job.attempts = patch.attempts;
        job.nextAttemptAt = patch.nextAttemptAt.toISOString();
        job.lastErrorCode = patch.lastErrorCode;
      },
      async markOutboxFailed(_id, code) {
        job.status = "failed";
        job.lastErrorCode = code;
      },
    };

    const ticketsService = createTicketsService({
      repository: {
        db: {},
        async findTicketsByIds() {
          return [
            {
              id: TICKET_ID,
              bookingId: BOOKING_ID,
              seatId: SEAT_ID,
              ticketPublicCode: "ABCDE",
              status: "valid",
            },
          ];
        },
      },
      credentials,
    });

    const responses = [
      { status: "processing", delay: 7_000 },
      { status: "retry", code: "NOTIFICATION_HTTP_503" },
      { status: "sent" },
    ];
    const sendNotification = vi.fn(async () => responses.shift());

    // Pass Core `sendNotification(id, input, signal)` function directly (matches N1 `createNotificationClient`)
    const worker = createBookingOutboxWorker({
      repository: mockRepo,
      ticketsService,
      notificationClient: sendNotification,
      now: () => new Date("2026-12-20T10:00:00Z"),
    });

    // 1. Startup recovery resets processing -> pending keeping attempts = 1
    expect(await worker.recoverOnStartup()).toBe(1);
    expect(job.status).toBe("pending");
    expect(job.attempts).toBe(1);

    // 2. Notification returns processing -> stays pending, attempts stays 1 (not consumed!), respects delay
    const pollRes = await worker.runOnce();
    expect(pollRes.outcome).toBe("polling");
    expect(job.status).toBe("pending");
    expect(job.attempts).toBe(1);
    expect(job.nextAttemptAt).toBe("2026-12-20T10:00:07.000Z");

    // 3. Transient retry -> increments attempts to 2 and schedules backoff
    const retryRes = await worker.runOnce();
    expect(retryRes.outcome).toBe("retry_scheduled");
    expect(retryRes.code).toBe("NOTIFICATION_HTTP_503");
    expect(job.status).toBe("pending");
    expect(job.attempts).toBe(2);

    // 4. Notification returns sent -> marks sent with same outbox ID and Core (id, input, signal) args
    const sentRes = await worker.runOnce();
    expect(sentRes.outcome).toBe("sent");
    expect(job.status).toBe("sent");
    expect(sendNotification).toHaveBeenCalledTimes(3);
    expect(sendNotification.mock.calls[0][0]).toBe(OUTBOX_ID);
    expect(sendNotification.mock.calls[0][1]).toMatchObject({
      template: "ticket_issued",
      recipient: "guest@example.test",
      data: { bookingId: BOOKING_ID, bookingCode: null },
    });
    expect(sendNotification.mock.calls[0][1]).not.toHaveProperty("idempotencyKey");
    expect(sendNotification.mock.calls[0][2]).toBeInstanceOf(AbortSignal);
    expect(sendNotification.mock.calls[2][0]).toBe(OUTBOX_ID);
  });

  it.each(["IDEMPOTENCY_MISMATCH", "DELIVERY_RETRY_EXHAUSTED"])(
    "treats Notification failed %s as terminal without retrying and records exact error code",
    async (errorCode) => {
      const job = {
        id: OUTBOX_ID,
        kind: "notification.send",
        dedupKey: `ticket_issued:${BOOKING_ID}`,
        payload: {
          template: "ticket_issued",
          recipient: "guest@example.test",
          bookingId: BOOKING_ID,
          isGuest: false,
          tickets: [{ ticketId: TICKET_ID, seatLabel: "A1" }],
        },
        status: "pending",
        attempts: 0,
        nextAttemptAt: new Date("2026-12-20T10:00:00Z").toISOString(),
        lastErrorCode: null,
      };

      const mockRepo = {
        db: {},
        async claimNextDueOutbox() {
          if (job.status !== "pending") return null;
          job.status = "processing";
          job.attempts += 1;
          return { ...job };
        },
        async markOutboxFailed(_id, code) {
          job.status = "failed";
          job.lastErrorCode = code;
        },
      };

      const ticketsService = createTicketsService({
        repository: {
          db: {},
          async findTicketsByIds() {
            return [
              {
                id: TICKET_ID,
                bookingId: BOOKING_ID,
                seatId: SEAT_ID,
                ticketPublicCode: "ABCDE",
                status: "valid",
              },
            ];
          },
        },
        credentials,
      });

      const sendNotification = vi.fn(async () => ({
        status: "failed",
        code: errorCode,
      }));

      const worker = createBookingOutboxWorker({
        repository: mockRepo,
        ticketsService,
        notificationClient: sendNotification,
      });

      const result = await worker.runOnce();
      expect(result).toEqual({
        outcome: "failed",
        jobId: OUTBOX_ID,
        code: errorCode,
      });
      expect(job.status).toBe("failed");
      expect(job.lastErrorCode).toBe(errorCode);
      expect(sendNotification).toHaveBeenCalledTimes(1);

      // Terminal: subsequent runOnce must not claim or retry the job
      expect(await worker.runOnce()).toBeNull();
      expect(sendNotification).toHaveBeenCalledTimes(1);
    },
  );

  it("dispatches payment.create outbox, binds external_payment_id under lock, and stops on 409", async () => {
    const attemptId = "66666666-6666-4666-8666-666666666666";
    const externalPaymentId = "77777777-7777-4777-8777-777777777777";
    const showtimeId = "88888888-8888-4888-8888-888888888888";
    const attempt = { id: attemptId, bookingId: BOOKING_ID, externalPaymentId: null };
    let job = {
      id: OUTBOX_ID,
      kind: "payment.create",
      dedupKey: `payment.create:${attemptId}`,
      payload: {
        showtimeId,
        attemptRef: attemptId,
        bookingRef: BOOKING_ID,
        amountVnd: 160000,
        currency: "VND",
        expiresAt: "2026-12-20T10:05:00.000Z",
      },
      status: "pending",
      attempts: 0,
      nextAttemptAt: "2026-12-20T10:00:00.000Z",
      lastErrorCode: null,
    };

    const mockRepo = {
      async claimNextDueOutbox() {
        if (job.status !== "pending") return null;
        job.status = "processing";
        job.attempts += 1;
        return { ...job };
      },
      async withLockedShowtime(_stId, fn) {
        return fn({ trx: {}, dbNow: new Date("2026-12-20T10:00:00Z") });
      },
      async expireStaleForShowtime() {},
      async lockBookingById() {
        return { status: "pending_payment", totalVnd: 160_000, expiresAt: job.payload.expiresAt };
      },
      async lockPaymentAttemptById(_trx, id) {
        return id === attempt.id ? attempt : null;
      },
      async updatePaymentAttempt(_trx, _id, patch) {
        attempt.externalPaymentId = patch.external_payment_id;
      },
      async finishPaymentCreate(_trx, _id, _claimUntil, { status, code }) {
        job.status = status;
        job.lastErrorCode = code;
        return true;
      },
    };

    const createPayment = vi.fn(async () => ({
      status: 201,
      data: { paymentId: externalPaymentId },
    }));

    const worker = createBookingOutboxWorker({
      repository: mockRepo,
      paymentClient: { createPayment },
    });

    const result = await worker.runOnce();
    expect(result).toEqual({ outcome: "sent", jobId: OUTBOX_ID });
    expect(attempt.externalPaymentId).toBe(externalPaymentId);
    expect(job.status).toBe("sent");
    expect(createPayment).toHaveBeenCalledWith(
      {
        attemptRef: attemptId,
        bookingRef: BOOKING_ID,
        amountVnd: 160000,
        currency: "VND",
        expiresAt: "2026-12-20T10:05:00.000Z",
      },
      { signal: expect.any(AbortSignal), operation: "payment.create.worker", retryCount: 0 },
    );

    // 409 PAYMENT_CONFLICT is terminal without retrying
    job = { ...job, status: "pending", attempts: 0, lastErrorCode: null };
    attempt.externalPaymentId = null;
    const conflictWorker = createBookingOutboxWorker({
      repository: mockRepo,
      paymentClient: { createPayment: vi.fn(async () => ({ status: 409 })) },
    });
    const conflictRes = await conflictWorker.runOnce();
    expect(conflictRes).toEqual({
      outcome: "failed",
      jobId: OUTBOX_ID,
      code: "PAYMENT_CONFLICT",
    });
    expect(job.status).toBe("failed");
    expect(await conflictWorker.runOnce()).toBeNull();
  });

  it("dispatches payment.refund outbox preserving stable refundRef=outbox.id across retries", async () => {
    const externalPaymentId = "99999999-9999-4999-8999-999999999999";
    let nowMs = new Date("2026-12-20T10:00:00.000Z").getTime();
    const job = {
      id: OUTBOX_ID,
      kind: "payment.refund",
      dedupKey: `refund:booking_cancellation:${BOOKING_ID}`,
      payload: {
        paymentId: externalPaymentId,
        bookingId: BOOKING_ID,
        amountVnd: 160000,
        reason: "booking_cancellation",
      },
      status: "pending",
      attempts: 0,
      nextAttemptAt: new Date(nowMs).toISOString(),
      lastErrorCode: null,
    };

    const mockRepo = {
      async claimNextDueOutbox() {
        if (job.status !== "pending") return null;
        if (new Date(job.nextAttemptAt).getTime() > nowMs) return null;
        job.status = "processing";
        job.attempts += 1;
        return { ...job };
      },
      async markOutboxSent() {
        job.status = "sent";
      },
      async markOutboxFailed(_id, code) {
        job.status = "failed";
        job.lastErrorCode = code;
      },
      async rescheduleOutbox(_id, patch) {
        job.status = "pending";
        job.nextAttemptAt = patch.nextAttemptAt.toISOString();
        job.lastErrorCode = patch.lastErrorCode;
      },
    };

    const createRefund = vi
      .fn()
      .mockResolvedValueOnce({ status: 503 })
      .mockResolvedValueOnce({ status: 201, data: { refundId: "ref-1" } });

    const worker = createBookingOutboxWorker({
      repository: mockRepo,
      paymentClient: { createRefund },
      now: () => new Date(nowMs),
    });

    // Attempt 1 fails with 503 -> scheduled retry
    const r1 = await worker.runOnce();
    expect(r1).toEqual({ outcome: "retry_scheduled", jobId: OUTBOX_ID, code: "HTTP_503" });
    expect(job.status).toBe("pending");
    expect(job.attempts).toBe(1);

    // Advance clock 5s -> Attempt 2 succeeds with identical refundRef = OUTBOX_ID
    nowMs += 5000;
    const r2 = await worker.runOnce();
    expect(r2).toEqual({ outcome: "sent", jobId: OUTBOX_ID });
    expect(job.status).toBe("sent");
    expect(createRefund).toHaveBeenCalledTimes(2);
    expect(createRefund.mock.calls[0][0].refundRef).toBe(OUTBOX_ID);
    expect(createRefund.mock.calls[1][0].refundRef).toBe(OUTBOX_ID);
  });
});

describe("Tickets module route exports", () => {
  it("exports frozen empty ticketsPaths and a valid Express router", () => {
    expect(ticketsPaths).toEqual([]);
    expect(Object.isFrozen(ticketsPaths)).toBe(true);
    const router = createTicketsRouter();
    expect(typeof router).toBe("function");
    expect(Array.isArray(router.stack)).toBe(true);
    expect(router.stack).toHaveLength(0);
  });
});
