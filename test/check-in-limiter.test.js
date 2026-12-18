
import assert from "node:assert/strict";
import { test, vi } from "vitest";
import { Router } from "express";
import request from "supertest";
import { z } from "zod";

import {
  AppError,
  createApp,
} from "../packages/server/http.js";

import {
  createCheckInLimiter,
} from "../services/api/src/modules/auth/check-in-limiter.js";

const ACCOUNT_A =
  "11111111-1111-4111-8111-111111111111";

const ACCOUNT_B =
  "22222222-2222-4222-8222-222222222222";

function setup() {
  let now = 1_800_000_000_000;
  let operations = 0;

  const limiter = createCheckInLimiter({
    now: () => now,
  });

  const router = Router();

  router.use((req, _res, next) => {
    if (req.get("x-test-account")) {
      req.user = {
        sub: req.get("x-test-account"),
        role: req.get("x-test-role") ?? "staff",
      };
    }
    next();
  });

  router.post(
    "/ticket-check-ins",
    limiter.wrap(async (req) => {
      operations++;

      if (req.body.kind === "invalid") {
        throw new AppError(
          404,
          "NOT_FOUND",
          "Unknown ticket",
        );
      }

      if (req.body.kind === "malformed") {
        z.string().min(8).parse(req.body.token);
      }

      if (req.body.kind === "conflict") {
        throw new AppError(
          409,
          "TICKET_ALREADY_USED",
          "Ticket already used",
        );
      }

      return {
        status: 200,
        data: { checkedIn: true },
      };
    }),
  );

  const app = createApp({
    serviceName: "check-in-test",
    probe: async () => {},
    apiRouter: router,
    logLevel: "silent",
  });

  const submit = (
    account,
    kind,
    role = "staff",
  ) => {
    const call = request(app)
      .post("/api/v1/ticket-check-ins")
      .send({ kind });

    if (account) {
      call.set("x-test-account", account);
    }

    return call.set("x-test-role", role);
  };

  return {
    submit,
    advance: (ms) => {
      now += ms;
    },
    getOperations: () => operations,
  };
}

test("Check-in blocks all requests after five 404/422 failures", async () => {
  const { submit, getOperations } = setup();

  for (let i = 0; i < 4; i++) {
    assert.equal(
      (await submit(ACCOUNT_A, "invalid")).status,
      404,
    );
  }

  assert.equal(
    (await submit(ACCOUNT_A, "malformed")).status,
    422,
  );

  const blocked = await submit(ACCOUNT_A, "ok");

  assert.equal(blocked.status, 429);

  assert.equal(
    blocked.body.error.code,
    "RATE_LIMITED",
  );

  assert.ok(
    Number(blocked.headers["retry-after"]) > 0,
  );

  assert.equal(getOperations(), 5);
});

test("A successful check-in or a 409 does not clear or increase failure count", async () => {
  const { submit } = setup();

  for (let i = 0; i < 4; i++) {
    assert.equal(
      (await submit(ACCOUNT_A, "invalid")).status,
      404,
    );
  }

  assert.equal(
    (await submit(ACCOUNT_A, "ok")).status,
    200,
  );

  assert.equal(
    (await submit(ACCOUNT_A, "conflict")).status,
    409,
  );

  assert.equal(
    (await submit(ACCOUNT_A, "invalid")).status,
    404,
  );

  assert.equal(
    (await submit(ACCOUNT_A, "ok")).status,
    429,
  );
});

test("Check-in serializes concurrent requests per account", async () => {
  const { submit, getOperations } = setup();

  const responses = await Promise.all(
    Array.from(
      { length: 9 },
      () => submit(ACCOUNT_A, "invalid"),
    ),
  );

  assert.equal(
    responses.filter(
      (res) => res.status === 404,
    ).length,
    5,
  );

  assert.equal(
    responses.filter(
      (res) => res.status === 429,
    ).length,
    4,
  );

  assert.equal(getOperations(), 5);
});

test("Check-in isolates accounts and expires the five-minute window", async () => {
  const { submit, advance } = setup();

  for (let i = 0; i < 5; i++) {
    assert.equal(
      (await submit(ACCOUNT_A, "invalid")).status,
      404,
    );
  }

  assert.equal(
    (await submit(ACCOUNT_A, "ok")).status,
    429,
  );

  assert.equal(
    (await submit(ACCOUNT_B, "ok")).status,
    200,
  );

  advance(5 * 60_000 + 1);

  assert.equal(
    (await submit(ACCOUNT_A, "ok")).status,
    200,
  );
});

test("Restarting the check-in limiter resets the account failure count", async () => {
  const beforeRestart = setup();

  for (let i = 0; i < 5; i++) {
    await beforeRestart.submit(ACCOUNT_A, "invalid").expect(404);
  }
  await beforeRestart.submit(ACCOUNT_A, "ok").expect(429);

  const afterRestart = setup();

  await afterRestart.submit(ACCOUNT_A, "ok").expect(200);
  for (let i = 0; i < 5; i++) {
    await afterRestart.submit(ACCOUNT_A, "invalid").expect(404);
  }
  await afterRestart.submit(ACCOUNT_A, "ok").expect(429);
});

test.each([
  { state: "idle", holdLock: false },
  { state: "locked", holdLock: true },
])("Check-in cleans up an expired entry for a $state account", async ({ holdLock }) => {
  vi.useFakeTimers();
  const mapSet = vi.spyOn(Map.prototype, "set");

  try {
    const limiter = createCheckInLimiter();
    const req = { user: { sub: ACCOUNT_A, role: "staff" } };
    const invalid = new AppError(404, "NOT_FOUND", "Unknown ticket");
    const conflict = new AppError(409, "TICKET_ALREADY_USED", "Ticket already used");
    const failCheckIn = limiter.wrap(async () => {
      throw invalid;
    });

    await assert.rejects(failCheckIn(req), invalid);

    // Capture the limiter's private maps without adding a production test API.
    const [locks, entries] = mapSet.mock.contexts.filter(
      (_, index) => mapSet.mock.calls[index][0] === ACCOUNT_A,
    );
    mapSet.mockRestore();

    assert.equal(locks.has(ACCOUNT_A), false);
    assert.equal(entries.has(ACCOUNT_A), true);

    let finishCheckIn;
    let pendingCheckIn;
    if (holdLock) {
      const operation = new Promise((resolve) => {
        finishCheckIn = resolve;
      });
      const holdCheckIn = limiter.wrap(async () => {
        await operation;
        throw conflict;
      });
      pendingCheckIn = assert.rejects(holdCheckIn(req), conflict);
    }

    await vi.advanceTimersByTimeAsync(5 * 60_000);
    const hasLockAtExpiry = locks.has(ACCOUNT_A);
    const hasEntryAtExpiry = entries.has(ACCOUNT_A);

    if (holdLock) {
      finishCheckIn();
      await pendingCheckIn;
    }

    assert.equal(hasLockAtExpiry, holdLock);
    assert.equal(hasEntryAtExpiry, holdLock);
    assert.equal(locks.has(ACCOUNT_A), false);
    assert.equal(entries.has(ACCOUNT_A), false);
  } finally {
    mapSet.mockRestore();
    vi.useRealTimers();
  }
});

test("Check-in denies unauthenticated and non-operations accounts", async () => {
  const { submit, getOperations } = setup();

  assert.equal(
    (await submit(null, "ok")).status,
    401,
  );

  assert.equal(
    (await submit(ACCOUNT_A, "ok", "customer")).status,
    403,
  );

  assert.equal(getOperations(), 0);
});
