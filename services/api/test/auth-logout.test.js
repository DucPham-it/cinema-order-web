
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

const WEB_ORIGIN = "https://cinema.example.test";
const USER_ID = "00000000-0000-4000-8000-000000000001";
const SESSION_A = "00000000-0000-4000-8000-000000000101";
const SESSION_B = "00000000-0000-4000-8000-000000000102";
const SESSION_C = "00000000-0000-4000-8000-000000000103";
const FAMILY_1 = "00000000-0000-4000-8000-000000000201";
const FAMILY_2 = "00000000-0000-4000-8000-000000000202";

const TOKEN_A = "a".repeat(43);
const TOKEN_B = "b".repeat(43);
const TOKEN_C = "c".repeat(43);

const hash = (value) =>
  createHash("sha256").update(value, "utf8").digest("hex");

const clone = (value) => structuredClone(value);

// Fake DB with transaction commit/rollback semantics.
// Does NOT verify real PostgreSQL row locks or concurrency.
function fixture({ userOverrides = {}, originalOverrides = {} } = {}) {
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 86_400_000);
  const user = {
    id: USER_ID,
    email: "customer@example.test",
    role: "customer",
    email_verified_at: now,
    disabled_at: null,
    auth_version: 1,
    ...userOverrides,
  };

  const makeSession = (id, familyId, token) => ({
    id,
    user_id: USER_ID,
    family_id: familyId,
    token_hash: hash(token),
    expires_at: expiresAt,
    used_at: null,
    revoked_at: null,
  });

  const committed = new Map([
    [SESSION_A, { ...makeSession(SESSION_A, FAMILY_1, TOKEN_A), ...originalOverrides }],
    [SESSION_B, makeSession(SESSION_B, FAMILY_1, TOKEN_B)],
    [SESSION_C, makeSession(SESSION_C, FAMILY_2, TOKEN_C)],
  ].map(([id, row]) => [id, clone(row)]));

  const repository = {
    transaction: vi.fn(async (work) => {
      const trx = {
        sessions: new Map(
          [...committed].map(([id, row]) => [id, clone(row)]),
        ),
      };

      // Errors reject the callback, so no changes are committed.
      const result = await work(trx);

      committed.clear();

      for (const [id, row] of trx.sessions) {
        committed.set(id, clone(row));
      }

      return result;
    }),

    findRefreshSessionByHash: vi.fn(async (tokenHash) => {
      const found = [...committed.values()].find(
        (row) => row.token_hash === tokenHash,
      );

      return found ? clone(found) : undefined;
    }),

    lockUserById: vi.fn(async (_trx, id) =>
      id === USER_ID ? clone(user) : undefined,
    ),

    lockRefreshSessionById: vi.fn(async (trx, id) => {
      const row = trx.sessions.get(id);

      return row ? clone(row) : undefined;
    }),

    currentTime: vi.fn(async () => clone(now)),

    revokeRefreshFamily: vi.fn(async (trx, familyId, revokedAt) => {
      let updatedCount = 0;

      for (const row of trx.sessions.values()) {
        if (row.family_id === familyId && row.revoked_at == null) {
          row.revoked_at = clone(revokedAt);
          updatedCount++;
        }
      }

      return updatedCount;
    }),
  };

  const service = createAuthService({
    repository,
    issueAccessToken: vi.fn(async () => "unused-access-token"),
  });

  return {
    now,
    user,
    service,
    repository,
    byId: (id) => clone(committed.get(id)),
    rows: () => [...committed.values()].map(clone),
  };
}

function testApp(f) {
  const apiRouter = Router();

  apiRouter.post(
    ["/auth/refresh", "/auth/logout"],
    requireOrigin(WEB_ORIGIN),
  );

  apiRouter.use(createAuthRouter({ service: f.service }));

  return createApp({
    serviceName: "auth-logout-test",
    probe: async () => {},
    logLevel: "silent",
    apiRouter,
    beforeApi: [cookieParser()],
  });
}

function logoutRequest(app, token = TOKEN_A) {
  return request(app)
    .post("/api/v1/auth/logout")
    .set("Origin", WEB_ORIGIN)
    .set("Cookie", `${REFRESH_COOKIE_NAME}=${token}`);
}

function expect401(promise) {
  return expect(promise).rejects.toMatchObject({
    status: 401,
    code: "UNAUTHENTICATED",
  });
}

describe("Auth Logout Service", () => {
  it("revokes every session in one family, but not other families", async () => {
    const f = fixture();
    const result = await f.service.logout(TOKEN_A);

    expect(result).toEqual({ data: { loggedOut: true } });

    expect(f.byId(SESSION_A).revoked_at).toEqual(f.now);
    expect(f.byId(SESSION_B).revoked_at).toEqual(f.now);
    expect(f.byId(SESSION_C).revoked_at).toBeNull();

    expect(f.byId(SESSION_A).used_at).toBeNull();
    expect(f.rows()).toHaveLength(3);

    expect(f.repository.findRefreshSessionByHash)
      .toHaveBeenCalledWith(hash(TOKEN_A));

    expect(f.repository.revokeRefreshFamily).toHaveBeenCalledWith(
      expect.anything(),
      FAMILY_1,
      f.now,
    );

    expect(f.repository.lockUserById.mock.invocationCallOrder[0])
      .toBeLessThan(
        f.repository.lockRefreshSessionById.mock.invocationCallOrder[0],
      );
  });

  it("allows logout using a rotated (already used) token", async () => {
    const usedAt = new Date(Date.now() - 60_000);

    const f = fixture({
      originalOverrides: { used_at: usedAt },
    });

    const result = await f.service.logout(TOKEN_A);

    expect(result.data).toEqual({ loggedOut: true });

    expect(f.byId(SESSION_A).used_at).toEqual(usedAt);
    expect(f.byId(SESSION_A).revoked_at).toBeInstanceOf(Date);
    expect(f.byId(SESSION_B).revoked_at).toBeInstanceOf(Date);
  });

  it("allows a disabled/unverified user to revoke their sessions", async () => {
    const f = fixture({
      userOverrides: {
        disabled_at: new Date(),
        email_verified_at: null,
      },
    });

    expect((await f.service.logout(TOKEN_A)).data)
      .toEqual({ loggedOut: true });

    expect(f.byId(SESSION_A).revoked_at).toBeInstanceOf(Date);
  });

  it.each([
    undefined,
    null,
    "",
    123,
    "short",
    "a".repeat(42),
    "a".repeat(42) + "!",
    TOKEN_A + " ",
  ])("rejects malformed token %s before querying DB", async (token) => {
    const f = fixture();

    await expect401(f.service.logout(token));

    expect(f.repository.findRefreshSessionByHash)
      .not.toHaveBeenCalled();

    expect(f.repository.transaction)
      .not.toHaveBeenCalled();
  });

  it("rejects unknown token without revoking any sessions", async () => {
    const f = fixture();

    await expect401(f.service.logout("z".repeat(43)));

    expect(f.repository.transaction).not.toHaveBeenCalled();
    expect(f.byId(SESSION_A).revoked_at).toBeNull();
  });

  it("rejects if the locked User no longer exists", async () => {
    const f = fixture();

    f.repository.lockUserById.mockResolvedValueOnce(undefined);

    await expect401(f.service.logout(TOKEN_A));

    expect(f.repository.revokeRefreshFamily).not.toHaveBeenCalled();
  });

  it("rejects if the locked Session no longer exists", async () => {
    const f = fixture();

    f.repository.lockRefreshSessionById.mockResolvedValueOnce(undefined);

    await expect401(f.service.logout(TOKEN_A));

    expect(f.repository.revokeRefreshFamily).not.toHaveBeenCalled();
  });

  it("rejects when locked Session belongs to another user", async () => {
    const f = fixture();

    f.repository.lockRefreshSessionById.mockResolvedValueOnce({
      ...f.byId(SESSION_A),
      user_id: "00000000-0000-4000-8000-000000000999",
    });

    await expect401(f.service.logout(TOKEN_A));

    expect(f.repository.revokeRefreshFamily).not.toHaveBeenCalled();
  });

  it("rolls back revocation when the database update throws", async () => {
    const f = fixture();
    const failure = new Error("Simulated database failure");

    f.repository.revokeRefreshFamily.mockImplementationOnce(async (trx) => {
      trx.sessions.get(SESSION_A).revoked_at = f.now;
      throw failure;
    });

    await expect(f.service.logout(TOKEN_A))
      .rejects.toBe(failure);

    expect(f.byId(SESSION_A).revoked_at).toBeNull();
    expect(f.byId(SESSION_B).revoked_at).toBeNull();
  });
});

describe("POST /api/v1/auth/logout", () => {
  it("returns 200, clears the secure cookie, and does not leak the token", async () => {
    const f = fixture();
    const response = await logoutRequest(testApp(f));

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual({ loggedOut: true });
    expect(response.text).not.toContain(TOKEN_A);

    const cookie = response.headers["set-cookie"]?.[0];

    expect(cookie).toBeDefined();
    expect(cookie).toContain(`${REFRESH_COOKIE_NAME}=;`);

    for (const flag of [
      "Path=/api/v1/auth",
      "HttpOnly",
      "Secure",
      "SameSite=Strict",
    ]) {
      expect(cookie).toContain(flag);
    }

    // Express clearCookie() usually sends Expires in the past,
    // not necessarily a Max-Age=0 attribute.
    const expires = cookie.match(/(?:^|;\s*)Expires=([^;]+)/i)?.[1];

    expect(expires).toBeDefined();
    expect(Date.parse(expires)).toBeLessThan(Date.now());

    expect(f.byId(SESSION_B).revoked_at).toBeInstanceOf(Date);
  });

  it("rejects a missing cookie with 401", async () => {
    const f = fixture();

    const response = await request(testApp(f))
      .post("/api/v1/auth/logout")
      .set("Origin", WEB_ORIGIN);

    expect(response.status).toBe(401);

    expect(response.body.error.code)
      .toBe("UNAUTHENTICATED");

    expect(f.repository.findRefreshSessionByHash)
      .not.toHaveBeenCalled();
  });

  it("rejects an invalid cookie with 401", async () => {
    const f = fixture();

    const response = await logoutRequest(testApp(f), "short");

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe("UNAUTHENTICATED");
  });

  it.each([
    undefined,
    "https://attacker.example.test",
  ])(
    "rejects missing/wrong Origin (%s) with 403 before calling service",
    async (origin) => {
      const f = fixture();

      let req = request(testApp(f))
        .post("/api/v1/auth/logout")
        .set("Cookie", `${REFRESH_COOKIE_NAME}=${TOKEN_A}`);

      if (origin !== undefined) {
        req = req.set("Origin", origin);
      }

      const response = await req;

      expect(response.status).toBe(403);
      expect(response.body.error.code).toBe("FORBIDDEN");

      expect(f.repository.findRefreshSessionByHash)
        .not.toHaveBeenCalled();
    },
  );

  it("prevents refresh using any token from a logged-out family", async () => {
    const f = fixture();
    const app = testApp(f);

    expect((await logoutRequest(app)).status).toBe(200);

    for (const token of [TOKEN_A, TOKEN_B]) {
      const response = await request(app)
        .post("/api/v1/auth/refresh")
        .set("Origin", WEB_ORIGIN)
        .set("Cookie", `${REFRESH_COOKIE_NAME}=${token}`);

      expect(response.status).toBe(401);

      expect(response.body.error.code)
        .toBe("UNAUTHENTICATED");
    }

    expect(f.byId(SESSION_C).revoked_at).toBeNull();
  });
});
