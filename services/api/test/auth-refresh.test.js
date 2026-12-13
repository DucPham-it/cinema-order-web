
import { createHash } from "node:crypto";

import cookieParser from "cookie-parser";
import { Router } from "express";
import request from "supertest";
import { describe, expect, it, vi } from "vitest";

import { createApp } from "../../../packages/server/http.js";
import { createAuthService } from "../src/modules/auth/service.js";
import { createAuthRouter } from "../src/modules/auth/routes.js";
import { requireOrigin } from "../src/modules/auth/middleware.js";
import { REFRESH_COOKIE_NAME } from "../src/modules/auth/cookies.js";

const USER_ID = "00000000-0000-4000-8000-000000000001";
const SESSION_ID = "00000000-0000-4000-8000-000000000101";
const FAMILY_ID = "00000000-0000-4000-8000-000000000201";
const CINEMA_ID = "00000000-0000-4000-8000-000000000003";
const ORIGINAL_TOKEN = "a".repeat(43);
const WEB_ORIGIN = "https://cinema.example.test";

const tokenHash = (value) =>
  createHash("sha256").update(value, "utf8").digest("hex");

const copy = (value) => structuredClone(value);

/**
 * In-memory Repository fixture for SERVICE/HTTP unit tests.
 * - Each transaction operates on a separate snapshot.
 * - Success commits; errors roll back.
 * - Transactions are serialized to model the ordering of row locks.
 * This is NOT a replacement for a real PostgreSQL concurrency test.
 */
function fixture({ user: userChanges = {}, session: sessionChanges = {} } = {}) {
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

  const originalSession = {
    id: SESSION_ID,
    user_id: USER_ID,
    family_id: FAMILY_ID,
    token_hash: tokenHash(ORIGINAL_TOKEN),
    expires_at: expiresAt,
    used_at: null,
    revoked_at: null,
    ...sessionChanges,
  };

  const committed = new Map([[originalSession.id, copy(originalSession)]]);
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
      return row ? copy(row) : undefined;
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

    revokeRefreshFamily: vi.fn(async (trx, familyId, revokedAt) => {
      let updated = 0;
      for (const row of trx.sessions.values()) {
        if (row.family_id === familyId && row.revoked_at == null) {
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
    original: () => copy(committed.get(SESSION_ID)),
  };
}

function testApp(f) {
  const apiRouter = Router();
  // Same Origin guard used by createCoreRoutes() in app.js.
  apiRouter.post("/auth/refresh", requireOrigin(WEB_ORIGIN));
  apiRouter.use(createAuthRouter({ service: f.service }));

  return createApp({
    serviceName: "auth-refresh-unit-test",
    logLevel: "silent",
    probe: async () => {},
    apiRouter,
    beforeApi: [cookieParser()],
  });
}

const expect401 = (promise) =>
  expect(promise).rejects.toMatchObject({
    status: 401,
    code: "UNAUTHENTICATED",
  });

const withOriginalCookie = (app) =>
  request(app)
    .post("/api/v1/auth/refresh")
    .set("Origin", WEB_ORIGIN)
    .set("Cookie", `${REFRESH_COOKIE_NAME}=${ORIGINAL_TOKEN}`);

describe("Auth refresh service: rotation and replay", () => {
  it("rotates the token once, stores only its hash and preserves family expiry", async () => {
    const f = fixture();
    const result = await f.service.refresh(ORIGINAL_TOKEN);

    expect(result.data).toEqual({
      accessToken: "fixture-access-token",
      expiresIn: 900,
    });
    expect(result.data).not.toHaveProperty("refreshToken");
    expect(result.data).not.toHaveProperty("user");
    expect(result.refreshToken).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(result.refreshToken).not.toBe(ORIGINAL_TOKEN);
    expect(new Date(result.expiresAt)).toEqual(f.expiresAt);

    const rows = f.rows();
    expect(rows).toHaveLength(2);

    const oldSession = rows.find((row) => row.id === SESSION_ID);
    const newSession = rows.find((row) => row.id !== SESSION_ID);

    expect(oldSession.used_at).toEqual(f.now);
    expect(oldSession.revoked_at).toBeNull();
    expect(newSession.user_id).toBe(USER_ID);
    expect(newSession.family_id).toBe(FAMILY_ID);
    expect(newSession.expires_at).toEqual(f.expiresAt);
    expect(newSession.used_at).toBeNull();
    expect(newSession.revoked_at).toBeNull();
    expect(newSession.token_hash).toBe(tokenHash(result.refreshToken));
    expect(JSON.stringify(newSession)).not.toContain(result.refreshToken);

    expect(f.repository.markRefreshSessionUsed).toHaveBeenCalledWith(
      expect.anything(),
      SESSION_ID,
      f.now,
    );
    expect(f.repository.lockUserById.mock.invocationCallOrder[0])
      .toBeLessThan(
        f.repository.lockRefreshSessionById.mock.invocationCallOrder[0],
      );
  });

  it("replay revokes BOTH the old and newly rotated sessions", async () => {
    const f = fixture();
    const first = await f.service.refresh(ORIGINAL_TOKEN);

    await expect401(f.service.refresh(ORIGINAL_TOKEN));
    const sessions = f.rows();
    expect(sessions).toHaveLength(2);
    expect(sessions.every((row) => row.revoked_at instanceof Date))
      .toBe(true);

    // The newest token is now unusable too, because its family was revoked.
    await expect401(f.service.refresh(first.refreshToken));
  });

  it.each([-999, 0, 1])(
    "replay revokes the whole family at expiry offset %i ms",
    async (offsetMs) => {
      const f = fixture();
      await f.service.refresh(ORIGINAL_TOKEN);
      const replayTime = new Date(f.expiresAt.getTime() + offsetMs);
      f.repository.currentTime.mockResolvedValue(replayTime);

      await expect401(f.service.refresh(ORIGINAL_TOKEN));

      expect(f.rows().map((row) => row.revoked_at)).toEqual([replayTime, replayTime]);
      expect(f.issueAccessToken).toHaveBeenCalledOnce();
    },
  );

  it("handles two simultaneous requests for the same token with serialized locks", async () => {
    const f = fixture();
    const outcomes = await Promise.allSettled([
      f.service.refresh(ORIGINAL_TOKEN),
      f.service.refresh(ORIGINAL_TOKEN),
    ]);

    expect(outcomes.filter((item) => item.status === "fulfilled"))
      .toHaveLength(1);
    const failures = outcomes.filter((item) => item.status === "rejected");
    expect(failures).toHaveLength(1);
    expect(failures[0].reason).toMatchObject({
      status: 401,
      code: "UNAUTHENTICATED",
    });

    expect(f.rows()).toHaveLength(2);
    expect(f.rows().every((row) => row.revoked_at != null)).toBe(true);
  });

  it.each([
    undefined,
    null,
    123,
    "",
    "short",
    "a".repeat(42),
    "a".repeat(42) + "!",
    ORIGINAL_TOKEN + " ",
  ])("rejects invalid token input %s before any database lookup", async (raw) => {
    const f = fixture();
    await expect401(f.service.refresh(raw));
    expect(f.repository.findRefreshSessionByHash).not.toHaveBeenCalled();
  });

  it("returns 401 for a correctly formatted token absent from the DB", async () => {
    const f = fixture();
    await expect401(f.service.refresh("z".repeat(43)));
    expect(f.repository.transaction).not.toHaveBeenCalled();
  });

  it.each([
    ["expired session", { session: { expires_at: new Date(0) } }],
    ["revoked session", { session: { revoked_at: new Date(0) } }],
    ["disabled user", { user: { disabled_at: new Date() } }],
    ["unverified customer", { user: { email_verified_at: null } }],
  ])("rejects %s without rotating", async (_description, changes) => {
    const f = fixture(changes);
    await expect401(f.service.refresh(ORIGINAL_TOKEN));

    expect(f.rows()).toHaveLength(1);
    expect(f.original().used_at).toBeNull();
    expect(f.repository.insertRefreshSession).not.toHaveBeenCalled();
  });

  it.each(["staff", "manager"])(
    "allows an active, unverified %s to refresh",
    async (role) => {
      const f = fixture({
        user: {
          role,
          cinema_id: CINEMA_ID,
          email_verified_at: null,
        },
      });
      const result = await f.service.refresh(ORIGINAL_TOKEN);

      expect(result.data.expiresIn).toBe(900);
      expect(f.rows()).toHaveLength(2);
      expect(f.issueAccessToken).toHaveBeenCalledWith(
        expect.objectContaining({ role, email_verified_at: null }),
      );
    },
  );

  it("rechecks that the user and session still exist under the locks", async () => {
    const f = fixture();
    f.repository.lockRefreshSessionById.mockResolvedValueOnce(undefined);

    await expect401(f.service.refresh(ORIGINAL_TOKEN));
    expect(f.rows()).toHaveLength(1);
    expect(f.repository.insertRefreshSession).not.toHaveBeenCalled();
  });

  it("revokes the family if marking the old token updates zero rows", async () => {
    const f = fixture();
    f.repository.markRefreshSessionUsed.mockResolvedValueOnce(0);

    await expect401(f.service.refresh(ORIGINAL_TOKEN));
    expect(f.repository.revokeRefreshFamily).toHaveBeenCalledOnce();
    expect(f.original().revoked_at).toBeInstanceOf(Date);
    expect(f.rows()).toHaveLength(1);
    expect(f.repository.insertRefreshSession).not.toHaveBeenCalled();
  });

  it("rolls back the mark-used step when inserting token B fails", async () => {
    const f = fixture();
    const failure = new Error("Simulated DB insert error");
    f.repository.insertRefreshSession.mockRejectedValueOnce(failure);

    await expect(f.service.refresh(ORIGINAL_TOKEN)).rejects.toBe(failure);
    expect(f.original().used_at).toBeNull();
    expect(f.rows()).toHaveLength(1);
  });

  it("rolls back the rotation if access JWT issuance fails", async () => {
    const f = fixture();
    const failure = new Error("Simulated JWT signing error");
    f.issueAccessToken.mockRejectedValueOnce(failure);

    await expect(f.service.refresh(ORIGINAL_TOKEN)).rejects.toBe(failure);
    expect(f.original().used_at).toBeNull();
    expect(f.rows()).toHaveLength(1);
  });
});

describe("POST /api/v1/auth/refresh: HTTP wiring", () => {
  it("rolls back rotation if the family expires during JWT signing", async () => {
    const f = fixture();
    f.issueAccessToken.mockImplementationOnce(async () => {
      f.repository.currentTime.mockResolvedValue(f.expiresAt);
      return "fixture-access-token";
    });

    const response = await withOriginalCookie(testApp(f));

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe("UNAUTHENTICATED");
    expect(response.headers["set-cookie"]).toBeUndefined();
    expect(f.rows()).toHaveLength(1);
    expect(f.original().used_at).toBeNull();
  });

  it.each([0, 999])(
    "returns 401 when only %i ms remain at cookie write time",
    async (remainingMs) => {
      const f = fixture();
      // The database clock was still valid when the rotation committed.
      vi.useFakeTimers({ toFake: ["Date"] });
      try {
        vi.setSystemTime(f.expiresAt.getTime() - remainingMs);
        const response = await withOriginalCookie(testApp(f));

        expect(f.rows()).toHaveLength(2);
        expect(response.status).toBe(401);
        expect(response.body.error.code).toBe("UNAUTHENTICATED");
        expect(response.headers["set-cookie"]).toBeUndefined();
        expect(response.body).not.toHaveProperty("data");
      } finally {
        vi.useRealTimers();
      }
    },
  );

  it("rotates the secure cookie and returns only access token data", async () => {
    const f = fixture();
    const response = await withOriginalCookie(testApp(f));

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual({
      accessToken: "fixture-access-token",
      expiresIn: 900,
    });

    const cookie = response.headers["set-cookie"]?.[0];
    expect(cookie).toBeDefined();
    for (const flag of [
      `${REFRESH_COOKIE_NAME}=`,
      "Path=/api/v1/auth",
      "HttpOnly",
      "Secure",
      "SameSite=Strict",
      "Max-Age=",
    ]) {
      expect(cookie).toContain(flag);
    }

    const newRawToken = cookie.split(";")[0].split("=")[1];
    expect(newRawToken).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(newRawToken).not.toBe(ORIGINAL_TOKEN);
    expect(response.text).not.toContain(newRawToken);
    expect(response.body.data).not.toHaveProperty("refreshToken");
    expect(f.rows()).toHaveLength(2);
  });

  it("returns 401 when the refresh cookie is missing", async () => {
    const f = fixture();
    const response = await request(testApp(f))
      .post("/api/v1/auth/refresh")
      .set("Origin", WEB_ORIGIN);

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe("UNAUTHENTICATED");
    expect(f.repository.findRefreshSessionByHash).not.toHaveBeenCalled();
  });

  it.each([undefined, "https://attacker.example.test"])(
    "rejects a missing or mismatched Origin (%s) before service execution",
    async (origin) => {
      const f = fixture();
      let req = request(testApp(f))
        .post("/api/v1/auth/refresh")
        .set("Cookie", `${REFRESH_COOKIE_NAME}=${ORIGINAL_TOKEN}`);
      if (origin !== undefined) req = req.set("Origin", origin);

      const response = await req;
      expect(response.status).toBe(403);
      expect(response.body.error.code).toBe("FORBIDDEN");
      expect(f.repository.findRefreshSessionByHash).not.toHaveBeenCalled();
    },
  );

  it("returns 401 for a replayed cookie and revokes the whole family", async () => {
    const f = fixture();
    const app = testApp(f);

    expect((await withOriginalCookie(app)).status).toBe(200);
    const replay = await withOriginalCookie(app);

    expect(replay.status).toBe(401);
    expect(replay.body.error.code).toBe("UNAUTHENTICATED");
    expect(f.rows().every((row) => row.revoked_at != null)).toBe(true);
  });
});
