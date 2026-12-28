import { describe, expect, it, vi } from "vitest";
import { AppError } from "../../../packages/server/http.js";
import { createBookingService } from "../src/modules/booking/service.js";
import { createBookingOutboxWorker } from "../src/modules/booking/outbox-worker.js";

const SHOWTIME_ID = "88888888-8888-4888-8888-888888888888";
const BOOKING_ID = "11111111-1111-4111-8111-111111111111";
const USER_ID = "22222222-2222-4222-8222-222222222222";
const EXTERNAL_PAYMENT_ID = "77777777-7777-4777-8777-777777777777";

describe("payment.create failed outbox recovery", () => {
  it("returns 503 while Payment stays down after 4 worker failures, then recovers with 201 and the same attemptRef without duplicate attempts", async () => {
    const now = new Date("2026-12-28T04:00:00.000Z");
    const expiresAt = "2026-12-28T04:15:00.000Z";
    const booking = {
      id: BOOKING_ID,
      userId: USER_ID,
      showtimeId: SHOWTIME_ID,
      status: "pending_payment",
      totalVnd: 160_000,
      expiresAt,
      bookingCodeHash: null,
    };

    const attempts = [];
    const outboxJobs = [];

    const repository = {
      async findBookingShowtimeId(id) {
        return id === BOOKING_ID ? SHOWTIME_ID : null;
      },
      async withLockedShowtime(_showtimeId, fn) {
        return fn({ trx: {}, dbNow: now });
      },
      async lockBookingById(_trx, id) {
        return id === BOOKING_ID ? booking : null;
      },
      async expireStaleForShowtime() {},
      async lockPaymentAttemptByBookingId(_trx, id) {
        return attempts.find(a => a.bookingId === id) ?? null;
      },
      async lockPaymentAttemptById(_trx, id) {
        return attempts.find(a => a.id === id) ?? null;
      },
      async insertPaymentAttempt(_trx, row) {
        attempts.push({ ...row });
      },
      async updatePaymentAttempt(_trx, id, patch) {
        const found = attempts.find(a => a.id === id);
        if (found && patch.external_payment_id) {
          found.externalPaymentId = patch.external_payment_id;
        }
      },
      async insertOutboxEvent(_trx, event) {
        const job = {
          id: "outbox-payment-create-1",
          kind: event.kind,
          dedupKey: event.dedupKey,
          payload: event.payload,
          status: "pending",
          attempts: 0,
          nextAttemptAt: event.now,
          lastErrorCode: null,
        };
        outboxJobs.push(job);
        return job;
      },
      async findPaymentCreateOutboxByBookingId(_trx, id) {
        return outboxJobs.find(
          j => j.kind === "payment.create" && j.dedupKey === `payment_create:${id}`,
        ) ?? null;
      },
      async claimFailedPaymentCreateOutbox(_trx, id) {
        const job = outboxJobs.find(j => j.id === id && j.status === "failed");
        if (!job) return false;
        job.status = "processing";
        return true;
      },
      async claimNextDueOutbox() {
        const job = outboxJobs.find(j => j.status === "pending");
        if (!job) return null;
        job.status = "processing";
        job.attempts += 1;
        return { ...job };
      },
      async rescheduleOutbox(id, { nextAttemptAt, lastErrorCode }) {
        const job = outboxJobs.find(j => j.id === id);
        if (job) {
          job.status = "pending";
          job.nextAttemptAt = nextAttemptAt;
          job.lastErrorCode = lastErrorCode;
        }
      },
      async markOutboxFailed(id, lastErrorCode) {
        const job = outboxJobs.find(j => j.id === id);
        if (job) {
          job.status = "failed";
          job.lastErrorCode = lastErrorCode;
        }
      },
      async markOutboxSent(id) {
        const job = outboxJobs.find(j => j.id === id);
        if (job) {
          job.status = "sent";
          job.lastErrorCode = null;
        }
      },
    };

    let paymentAvailable = false;
    const createPayment = vi.fn(async () => {
      if (!paymentAvailable) {
        throw new AppError(503, "PAYMENT_UNAVAILABLE", "Payment Service unavailable");
      }
      return { status: 201, data: { paymentId: EXTERNAL_PAYMENT_ID } };
    });

    const service = createBookingService({
      repository,
      ticketsService: {},
      credentials: {},
      paymentClient: { createPayment },
    });
    const worker = createBookingOutboxWorker({
      repository,
      paymentClient: { createPayment },
    });

    const actor = { id: USER_ID, role: "customer" };

    // 1. Initial call while Payment is down -> 202 processing (1 direct call)
    const initial = await service.initiatePayment({ actor, bookingId: BOOKING_ID });
    expect(initial.statusCode).toBe(202);
    expect(initial.data.status).toBe("processing");
    expect(attempts).toHaveLength(1);
    const attemptRef = initial.data.paymentId;

    // 2. Worker exhausts all 4 attempts -> outbox job becomes failed
    for (let i = 0; i < 4; i += 1) {
      await worker.runOnce();
    }
    expect(outboxJobs[0].status).toBe("failed");
    expect(createPayment).toHaveBeenCalledTimes(5);

    // 3. While Payment is still down, checking payment returns 503 instead of 202
    await expect(
      service.initiatePayment({ actor, bookingId: BOOKING_ID }),
    ).rejects.toMatchObject({ status: 503, code: "PAYMENT_UNAVAILABLE" });
    expect(attempts).toHaveLength(1);
    expect(createPayment).toHaveBeenCalledTimes(6);

    // 4. Payment recovers -> checking payment retries with the SAME attemptRef and returns 201
    paymentAvailable = true;
    const recovered = await service.initiatePayment({ actor, bookingId: BOOKING_ID });
    expect(recovered.statusCode).toBe(201);
    expect(recovered.data).toMatchObject({
      paymentId: attemptRef,
      status: "pending",
      checkoutPath: `/api/v1/bookings/${BOOKING_ID}/payments/${attemptRef}/simulations`,
    });
    expect(attempts).toHaveLength(1);
    expect(attempts[0].externalPaymentId).toBe(EXTERNAL_PAYMENT_ID);
    expect(outboxJobs[0].status).toBe("sent");
    expect(createPayment).toHaveBeenCalledTimes(7);
    expect(createPayment).toHaveBeenLastCalledWith(
      expect.objectContaining({ attemptRef, bookingRef: BOOKING_ID }),
    );

    // 5. Subsequent call returns 201 immediately without calling Payment again
    const replay = await service.initiatePayment({ actor, bookingId: BOOKING_ID });
    expect(replay.statusCode).toBe(201);
    expect(replay.data.paymentId).toBe(attemptRef);
    expect(createPayment).toHaveBeenCalledTimes(7);
  });

  it("prevents concurrent downstream calls while a failed outbox retry is already in-flight", async () => {
    const now = new Date("2026-12-28T04:00:00.000Z");
    const expiresAt = "2026-12-28T04:15:00.000Z";
    const attemptId = "66666666-6666-4666-8666-666666666666";
    const booking = {
      id: BOOKING_ID,
      userId: USER_ID,
      showtimeId: SHOWTIME_ID,
      status: "pending_payment",
      totalVnd: 160_000,
      expiresAt,
      bookingCodeHash: null,
    };
    const attempt = {
      id: attemptId,
      bookingId: BOOKING_ID,
      externalPaymentId: null,
      amountVnd: 160_000,
      status: "pending",
    };
    const outboxJob = {
      id: "outbox-payment-create-1",
      kind: "payment.create",
      dedupKey: `payment_create:${BOOKING_ID}`,
      status: "failed",
      attempts: 4,
      lastErrorCode: "PAYMENT_UNAVAILABLE",
    };

    const repository = {
      async findBookingShowtimeId(id) {
        return id === BOOKING_ID ? SHOWTIME_ID : null;
      },
      async withLockedShowtime(_showtimeId, fn) {
        return fn({ trx: {}, dbNow: now });
      },
      async lockBookingById(_trx, id) {
        return id === BOOKING_ID ? booking : null;
      },
      async expireStaleForShowtime() {},
      async lockPaymentAttemptByBookingId(_trx, id) {
        return id === BOOKING_ID ? attempt : null;
      },
      async lockPaymentAttemptById(_trx, id) {
        return id === attemptId ? attempt : null;
      },
      async updatePaymentAttempt(_trx, _id, patch) {
        if (patch.external_payment_id) {
          attempt.externalPaymentId = patch.external_payment_id;
        }
      },
      async findPaymentCreateOutboxByBookingId(_trx, id) {
        return id === BOOKING_ID ? { ...outboxJob } : null;
      },
      async claimFailedPaymentCreateOutbox(_trx, id) {
        if (outboxJob.id !== id || outboxJob.status !== "failed") return false;
        outboxJob.status = "processing";
        return true;
      },
      async markOutboxFailed(id, lastErrorCode) {
        if (outboxJob.id === id) {
          outboxJob.status = "failed";
          outboxJob.lastErrorCode = lastErrorCode;
        }
      },
      async markOutboxSent(id) {
        if (outboxJob.id === id) {
          outboxJob.status = "sent";
          outboxJob.lastErrorCode = null;
        }
      },
    };

    let finishFirstCall;
    const createPayment = vi.fn(
      () => new Promise((resolve, reject) => {
        finishFirstCall = { resolve, reject };
      }),
    );

    const service = createBookingService({
      repository,
      ticketsService: {},
      credentials: {},
      paymentClient: { createPayment },
    });
    const actor = { id: USER_ID, role: "customer" };

    const first = service.initiatePayment({ actor, bookingId: BOOKING_ID });
    await Promise.resolve();
    const second = await service.initiatePayment({ actor, bookingId: BOOKING_ID });

    // Second concurrent call sees processing and returns 202 without calling Payment
    expect(second.statusCode).toBe(202);
    expect(second.data.status).toBe("processing");
    expect(createPayment).toHaveBeenCalledTimes(1);

    // If first call fails, outbox returns to failed so a later retry can succeed
    finishFirstCall.reject(new AppError(503, "PAYMENT_UNAVAILABLE", "down"));
    await expect(first).rejects.toMatchObject({ status: 503, code: "PAYMENT_UNAVAILABLE" });
    expect(outboxJob.status).toBe("failed");

    createPayment.mockResolvedValueOnce({ status: 201, data: { paymentId: EXTERNAL_PAYMENT_ID } });
    const third = await service.initiatePayment({ actor, bookingId: BOOKING_ID });
    expect(third.statusCode).toBe(201);
    expect(outboxJob.status).toBe("sent");
    expect(createPayment).toHaveBeenCalledTimes(2);
  });
});
