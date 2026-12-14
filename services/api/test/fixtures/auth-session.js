import { createHash } from "node:crypto";

import cookieParser from "cookie-parser";
import { Router } from "express";
import { expect, vi } from "vitest";

import { createApp } from "../../../../packages/server/http.js";
import { createAuthService } from "../../src/modules/auth/service.js";
import { createAuthRouter } from "../../src/modules/auth/routes.js";
import { requireOrigin } from "../../src/modules/auth/middleware.js";

export const USER_ID = "00000000-0000-4000-8000-000000000001";
export const SESSION_ID = "00000000-0000-4000-8000-000000000101";
export const FAMILY_ID = "00000000-0000-4000-8000-000000000201";
export const ORIGINAL_TOKEN = "a".repeat(43);
export const WEB_ORIGIN = "https://cinema.example.test";

export const tokenHash = (value) =>
  createHash("sha256").update(value, "utf8").digest("hex");

const copy = (value) => structuredClone(value);

/**
 * In-memory Repository fixture for SERVICE/HTTP unit tests.
 * - Each transaction operates on a separate snapshot.
 * - Success commits; errors roll back.
 * - Transactions are serialized to model the ordering of row locks.
 * This is NOT a replacement for a real PostgreSQL concurrency test.
 */
export function createSessionFixture({
  user: userChanges = {},
  session: sessionChanges = {},
  extraSessions = [],
} = {}) {
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 2 * 24 * 60 * 60 * 1000);

  const user = {
    id: USER_ID,
    email: "customer@example.test",
    password_hash: "not-used-in-refresh",
    full_name: "Demo User",
    phone: null,
    role: "customer",
    cinema_id: null,
    email_verified_at: now,
    disabled_at: null,
    auth_version: 1,
    ...userChanges,
  };

  const makeSession = ({ id, token, familyId, userId = USER_ID }) => ({
    id,
    user_id: userId,
    family_id: familyId,
    token_hash: tokenHash(token),
    expires_at: expiresAt,
    used_at: null,
    revoked_at: null,
  });

  const initial = makeSession({
    id: SESSION_ID,
    token: ORIGINAL_TOKEN,
    familyId: FAMILY_ID,
  });
  const committed = new Map([
    [SESSION_ID, copy({ ...initial, ...sessionChanges })],
    ...extraSessions.map((row) => [row.id, copy(makeSession(row))]),
  ]);
  let transactionTail = Promise.resolve();

  const repository = {
    transaction: vi.fn(async (work) => {
      // Queue transactions to simulate row-lock serialization.
      let release;
      const done = new Promise((resolve) => {
        release = resolve;
      });
      const previous = transactionTail;
      transactionTail = done;
      await previous;

      const trx = {
        sessions: new Map(
          [...committed].map(([id, row]) => [id, copy(row)]),
        ),
      };

      try {
        const outcome = await work(trx);
        committed.clear();
        for (const [id, row] of trx.sessions) {
          committed.set(id, copy(row));
        }
        return outcome;
      } finally {
        // An error skips the commit above, modelling ROLLBACK.
        release();
      }
    }),

    findRefreshSessionByHash: vi.fn(async (hash) => {
      const row = [...committed.values()].find(
        (session) => session.token_hash === hash,
      );
      return row ? { id: row.id, user_id: row.user_id } : undefined;
    }),

    lockUserById: vi.fn(async (_trx, id) =>
      id === user.id ? copy(user) : undefined,
    ),

    lockRefreshSessionById: vi.fn(async (trx, id) => {
      const row = trx.sessions.get(id);
      return row ? copy(row) : undefined;
    }),

    currentTime: vi.fn(async () => copy(now)),

    markRefreshSessionUsed: vi.fn(async (trx, id, usedAt) => {
      const row = trx.sessions.get(id);
      if (!row || row.used_at != null || row.revoked_at != null) {
        return 0;
      }
      row.used_at = copy(usedAt);
      return 1;
    }),

    revokeRefreshFamily: vi.fn(async (trx, userId, familyId, revokedAt) => {
      let updated = 0;
      for (const row of trx.sessions.values()) {
        if (
          row.user_id === userId &&
          row.family_id === familyId &&
          row.revoked_at == null
        ) {
          row.revoked_at = copy(revokedAt);
          updated += 1;
        }
      }
      return updated;
    }),

    insertRefreshSession: vi.fn(async (trx, session) => {
      if (trx.sessions.has(session.id)) {
        throw new Error("Duplicate refresh session id");
      }
      if ([...trx.sessions.values()].some(
        (row) => row.token_hash === session.token_hash,
      )) {
        throw new Error("Duplicate refresh token hash");
      }
      trx.sessions.set(session.id, copy(session));
    }),
  };

  const issueAccessToken = vi.fn(async () => "fixture-access-token");
  const service = createAuthService({ repository, issueAccessToken });

  return {
    now,
    user,
    expiresAt,
    repository,
    issueAccessToken,
    service,
    rows: () => [...committed.values()].map(copy),
    byId: (id) => copy(committed.get(id)),
    original: () => copy(committed.get(SESSION_ID)),
  };
}

export function testApp(f) {
  const apiRouter = Router();
  // Same Origin guard used by createCoreRoutes() in app.js.
  apiRouter.post(["/auth/refresh", "/auth/logout"], requireOrigin(WEB_ORIGIN));
  apiRouter.use(createAuthRouter({ service: f.service }));

  return createApp({
    serviceName: "auth-session-test",
    logLevel: "silent",
    probe: async () => {},
    apiRouter,
    beforeApi: [cookieParser()],
  });
}

export const expect401 = (promise) =>
  expect(promise).rejects.toMatchObject({
    status: 401,
    code: "UNAUTHENTICATED",
    message: "Invalid refresh token",
  });
