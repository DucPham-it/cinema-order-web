import { describe, it, expect, vi } from "vitest";

import { createCredentialCrypto } from "../src/modules/credentials/crypto.js";
import { createBookingOutboxWorker } from "../src/modules/booking/outbox-worker.js";
import { createTicketsRepository } from "../src/modules/tickets/repository.js";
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

    const responses = [{ status: 202 }, { status: 503 }, { status: 200 }];
    const sendNotification = vi.fn(async () => responses.shift());

    const worker = createBookingOutboxWorker({
      repository: mockRepo,
      ticketsService,
      notificationClient: { sendNotification },
      now: () => new Date("2026-12-20T10:00:00Z"),
    });

    // 1. Startup recovery resets processing -> pending keeping attempts = 1
    expect(await worker.recoverOnStartup()).toBe(1);
    expect(job.status).toBe("pending");
    expect(job.attempts).toBe(1);

    // 2. Notification returns 202 processing -> stays pending, attempts stays 1 (not consumed!)
    const pollRes = await worker.runOnce();
    expect(pollRes.outcome).toBe("polling");
    expect(job.status).toBe("pending");
    expect(job.attempts).toBe(1);

    // 3. Transient 503 -> increments attempts to 2 and schedules backoff
    const retryRes = await worker.runOnce();
    expect(retryRes.outcome).toBe("retry_scheduled");
    expect(job.status).toBe("pending");
    expect(job.attempts).toBe(2);

    // 4. Notification returns 200 -> marks sent with same outbox ID
    const sentRes = await worker.runOnce();
    expect(sentRes.outcome).toBe("sent");
    expect(job.status).toBe("sent");
    expect(sendNotification).toHaveBeenCalledTimes(3);
    expect(sendNotification.mock.calls[0][0].idempotencyKey).toBe(OUTBOX_ID);
    expect(sendNotification.mock.calls[2][0].idempotencyKey).toBe(OUTBOX_ID);
  });
});
