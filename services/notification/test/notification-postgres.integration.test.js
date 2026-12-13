import { randomUUID } from "node:crypto";
import knex from "knex";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { createMailSender } from "../src/modules/jobs/mail.js";
import { createNotificationRepository, recoverNotificationJobs } from "../src/modules/jobs/repository.js";
import { REPLAY_WINDOW_MS, RETRY_DELAYS_MS } from "../src/modules/jobs/delivery-policy.js";
import { notificationApi, recipient, reset, ticket, verify } from "./fixtures.js";

// Startup recovery updates all processing jobs. Opt in only on a dedicated local test database.
const url = process.env.NOTIFICATION_TEST_DATABASE_URL?.trim();
if (url) {
  const target = new URL(url);
  if (!["postgresql:", "postgres:"].includes(target.protocol) ||
      !["127.0.0.1", "localhost"].includes(target.hostname) ||
      !target.pathname.endsWith("_test") || target.search) {
    throw new Error("NOTIFICATION_TEST_DATABASE_URL requires a local, dedicated *_test database");
  }
}

const postgres = url ? describe : describe.skip;
postgres("POST /internal/notifications with PostgreSQL", () => {
  let db;
  const keys = new Set();
  const jobs = () => db.withSchema("cinema_notification").table("notification_jobs");
  const read = (key) => jobs().where({ idempotency_key: key }).first();

  beforeAll(async () => {
    // One connection makes a transaction accidentally held over provider I/O observable.
    db = knex({
      client: "pg", connection: url, pool: { min: 0, max: 1 }, acquireConnectionTimeout: 2000,
    });
    const existing = await jobs().where({ status: "processing" }).first("id");
    if (existing) throw new Error("Use a separate Notification test database with no active jobs");
  });
  afterEach(async () => {
    await jobs().whereIn("idempotency_key", [...keys]).del();
    keys.clear();
  });
  afterAll(async () => { await db?.destroy(); });

  function fixture(sendMail = vi.fn(async () => "provider-1")) {
    const key = randomUUID();
    keys.add(key);
    let time = Date.now();
    const now = () => time;
    const repository = createNotificationRepository(db);
    const post = notificationApi({ repository, sendMail, now });
    return {
      key, post, repository, sendMail, now,
      advance(ms) { time += ms; },
      read: () => read(key),
      restart: async () => {
        await recoverNotificationJobs(db);
        return notificationApi({ repository: createNotificationRepository(db), sendMail, now });
      },
    };
  }

  it.each([verify, reset, ticket, { ...ticket, data: { ...ticket.data, bookingCode: null } }])(
    "sends $template once and persists only safe metadata", async (input) => {
      const f = fixture();
      const sent = await f.post(f.key, input, { claims: { scope: "other notifications:send" } });
      expect(sent.status).toBe(200);
      const row = await f.read();
      expect(sent.body.data).toEqual({ id: row.id, status: "sent", providerMessageId: "provider-1" });
      expect(row).toMatchObject({ template: input.template, recipient, status: "sent", attempts: 1 });
      expect(row.data).toEqual(input.template === "ticket_issued"
        ? { bookingId: ticket.data.bookingId, seatLabels: ["A2", "A1"] } : {});
      const duplicate = await f.post(f.key, { ...input, recipient: "  " + recipient.toUpperCase() + " " });
      expect(duplicate.status).toBe(200);
      expect(duplicate.body.data).toEqual(sent.body.data);
      expect(f.sendMail).toHaveBeenCalledTimes(1);
      for (const secret of ["K7M9Q3XA", "ABCDEFGH", ticket.data.bookingCode, "test-verify", "test-reset"]) {
        expect(JSON.stringify(row)).not.toContain(secret);
        expect(sent.text).not.toContain(secret);
      }
    },
  );

  it("does not create any job for invalid keys, service tokens, scope or payload", async () => {
    const f = fixture();
    for (const [options, status] of [
      [{ apiKey: "incorrect" }, 401], [{ jwt: "invalid" }, 401], [{ claims: { scope: "other" } }, 403],
    ]) {
      expect((await f.post(f.key, verify, options)).status).toBe(status);
    }
    expect((await f.post(f.key, { ...ticket, data: {} })).status).toBe(422);
    expect(await f.read()).toBeUndefined();
    expect(f.sendMail).not.toHaveBeenCalled();
  });

  it("rejects metadata conflicts and deduplicates changes to credentials alone", async () => {
    const f = fixture();
    const sent = await f.post(f.key, ticket);
    expect(sent.status).toBe(200);
    for (const changed of [
      verify,
      { ...ticket, recipient: "other@example.test" },
      { ...ticket, data: { ...ticket.data, bookingId: randomUUID() } },
      { ...ticket, data: { ...ticket.data, tickets: [...ticket.data.tickets].reverse() } },
    ]) {
      const response = await f.post(f.key, changed);
      expect(response.status).toBe(409);
      expect(response.body.error.code).toBe("IDEMPOTENCY_MISMATCH");
    }
    const replay = await f.post(f.key, { ...ticket, data: {
      ...ticket.data, bookingCode: null,
      tickets: ticket.data.tickets.map((seat) => ({ ...seat, qrToken: "BBBBBBBB" })),
    } });
    expect(replay.body.data).toEqual(sent.body.data);
    expect(f.sendMail).toHaveBeenCalledTimes(1);
  });

  it("returns 202 for concurrent duplicates while the first request is sending", async () => {
    const entered = Promise.withResolvers();
    const release = Promise.withResolvers();
    const f = fixture(vi.fn(async () => {
      entered.resolve();
      return release.promise;
    }));
    const first = f.post(f.key, verify);
    await entered.promise;
    try {
      const copies = await Promise.all([f.post(f.key, verify), f.post(f.key, verify)]);
      const row = await f.read();
      expect(row).toMatchObject({ status: "processing", attempts: 1 });
      for (const copy of copies) {
        expect(copy.status).toBe(202);
        expect(copy.body.data).toEqual({ id: row.id, status: "processing" });
      }
    } finally {
      release.resolve("provider-1");
      expect((await first).status).toBe(200);
    }
    expect((await f.post(f.key, verify)).status).toBe(200);
    expect(f.sendMail).toHaveBeenCalledTimes(1);
  });

  it("applies all three backoffs, never counts polling and stops after four attempts", async () => {
    const f = fixture(vi.fn(async () => { throw new Error("provider unavailable"); }));
    for (const [i, delay] of RETRY_DELAYS_MS.entries()) {
      const failure = await f.post(f.key, reset);
      expect(failure.status).toBe(503);
      expect(failure.body.error.code).toBe("MAIL_DELIVERY_FAILED");
      const early = await f.post(f.key, reset);
      expect(early.status).toBe(202);
      expect(early.headers["retry-after"]).toBe(String(delay / 1000));
      expect(await f.read()).toMatchObject({
        attempts: i + 1, status: "pending", next_attempt_at: new Date(f.now() + delay),
      });
      f.advance(delay);
    }
    expect((await f.post(f.key, reset)).status).toBe(503);
    expect(await f.read()).toMatchObject({ attempts: 4, status: "failed", last_error_code: "MAIL_DELIVERY_FAILED" });
    const restarted = await f.restart();
    const stopped = await restarted(f.key, reset);
    expect(stopped.status).toBe(409);
    expect(stopped.body.error.code).toBe("DELIVERY_RETRY_EXHAUSTED");
    expect(f.sendMail).toHaveBeenCalledTimes(4);
    for (const call of f.sendMail.mock.calls) expect(call).toEqual(f.sendMail.mock.calls[0]);
  });

  it("times out the provider and retries the same message with the same provider key", async () => {
    const fetchProvider = vi.fn()
      .mockImplementationOnce((_url, { signal }) => new Promise((_, reject) => {
        signal.addEventListener("abort", () => reject(signal.reason), { once: true });
      }))
      .mockResolvedValueOnce(Response.json({ id: "accepted" }));
    const send = createMailSender({
      MAIL_TRANSPORT: "resend", MAIL_FROM: "demo@example.test", RESEND_API_KEY: "test",
    }, fetchProvider, 30);
    const f = fixture(send);
    expect((await f.post(f.key, ticket)).status).toBe(503);
    expect(fetchProvider.mock.calls[0][1].signal.reason.name).toBe("TimeoutError");
    expect(await f.read()).toMatchObject({ status: "pending", attempts: 1 });
    f.advance(5000);
    const success = await f.post(f.key, ticket);
    expect(success.status).toBe(200);
    expect(success.body.data.providerMessageId).toBe("accepted");
    expect((await f.post(f.key, ticket)).status).toBe(200);
    expect(fetchProvider).toHaveBeenCalledTimes(2);
    const [[, first], [, retry]] = fetchProvider.mock.calls;
    expect(first.headers["Idempotency-Key"]).toMatch(/^cinema\/[a-f0-9]{64}$/);
    expect(retry.headers["Idempotency-Key"]).toBe(first.headers["Idempotency-Key"]);
    expect(retry.body).toBe(first.body);
    expect(await f.read()).toMatchObject({ status: "sent", attempts: 2, last_error_code: null });
  });

  it("recovers after provider acceptance before DB acknowledgement without a second delivery", async () => {
    const delivered = new Map();
    const f = fixture(vi.fn(async (message, key) => {
      if (!delivered.has(key)) delivered.set(key, { id: randomUUID(), message });
      return delivered.get(key).id;
    }));
    vi.spyOn(f.repository, "finish").mockRejectedValueOnce(new Error("connection lost"));
    const lost = await f.post(f.key, verify);
    expect(lost.status).toBe(500);
    const processing = await f.read();
    expect(processing).toMatchObject({ status: "processing", attempts: 1 });
    expect((await f.post(f.key, verify)).status).toBe(202);
    const post = await f.restart();
    expect(await f.read()).toEqual({ ...processing, status: "pending" });
    const recovered = await post(f.key, verify);
    expect(recovered.status).toBe(200);
    expect(recovered.body.data).toEqual({
      status: "sent", id: processing.id, providerMessageId: [...delivered.values()][0].id,
    });
    const again = await f.restart();
    expect((await again(f.key, verify)).body.data).toEqual(recovered.body.data);
    expect(f.sendMail).toHaveBeenCalledTimes(2);
    expect(f.sendMail.mock.calls[1]).toEqual(f.sendMail.mock.calls[0]);
    expect(delivered.size).toBe(1);
  });

  it.each(["last attempt", "expired window"])("does not reopen a recovered job at %s", async (reason) => {
    const f = fixture();
    await jobs().insert({
      idempotency_key: f.key, template: verify.template, recipient, data: {},
      status: "processing", attempts: reason === "last attempt" ? 4 : 1,
      created_at: new Date(f.now()), next_attempt_at: new Date(f.now()),
    });
    if (reason === "expired window") f.advance(REPLAY_WINDOW_MS);
    const post = await f.restart();
    const result = await post(f.key, verify);
    expect(result.status).toBe(409);
    expect(result.body.error.code).toBe("DELIVERY_RETRY_EXHAUSTED");
    expect((await f.read()).status).toBe("failed");
    expect(f.sendMail).not.toHaveBeenCalled();
  });
});
