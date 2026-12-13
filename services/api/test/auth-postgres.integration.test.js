
import { createHash, randomUUID } from "node:crypto";

import bcrypt from "bcrypt";
import cookieParser from "cookie-parser";
import { Router } from "express";
import knex from "knex";
import request from "supertest";
import { describe, expect, it } from "vitest";

import { createApp } from "../../../packages/server/http.js";
import { createAuthMiddleware, requireOrigin } from "../src/modules/auth/middleware.js";
import { createAuthRepository } from "../src/modules/auth/repository.js";
import { createAuthRouter } from "../src/modules/auth/routes.js";
import { createAuthService } from "../src/modules/auth/service.js";
import { REFRESH_COOKIE_NAME } from "../src/modules/auth/cookies.js";

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL?.trim();
const WEB_ORIGIN = "https://cinema.example.test";
const PASSWORD = "DemoPass-12345!";
const FAMILY_TTL_MS = 7 * 24 * 60 * 60 * 1000;

// An explicit, local, dedicated test DB is required. Never use the dev/prod DB.
if (TEST_DATABASE_URL) {
  const url = new URL(TEST_DATABASE_URL);
  const localHost = ["127.0.0.1", "localhost"].includes(url.hostname);
  const testDb = url.pathname.endsWith("_test");
  if (!["postgres:", "postgresql:"].includes(url.protocol) || !localHost || !testDb) {
    throw new Error("TEST_DATABASE_URL must point to a local PostgreSQL database ending in _test");
  }
}

// With no TEST_DATABASE_URL, npm test remains green but these tests are SKIPPED.
const describePg = TEST_DATABASE_URL ? describe : describe.skip;
const sha256 = (token) => createHash("sha256").update(token, "utf8").digest("hex");

function cookiePair(response) {
  const header = response.headers["set-cookie"]?.find((value) =>
    value.startsWith(`${REFRESH_COOKIE_NAME}=`),
  );
  expect(header).toBeDefined();
  return header.split(";")[0];
}

function tokenFromCookie(cookie) {
  return cookie.slice(`${REFRESH_COOKIE_NAME}=`.length);
}

function refresh(app, cookie, origin = WEB_ORIGIN) {
  const req = request(app)
    .post("/api/v1/auth/refresh")
    .set("Cookie", cookie);
  return origin === null ? req : req.set("Origin", origin);
}

function logout(app, cookie, origin = WEB_ORIGIN) {
  const req = request(app)
    .post("/api/v1/auth/logout")
    .set("Cookie", cookie);
  return origin === null ? req : req.set("Origin", origin);
}

async function withRealDatabase(run) {
  const db = knex({
    client: "pg",
    connection: {
      connectionString: TEST_DATABASE_URL,
      ssl: false,
      connectionTimeoutMillis: 3000,
    },
    pool: { min: 0, max: 6 },
    acquireConnectionTimeout: 5000,
  });

  const users = () => db.withSchema("cinema_core").table("users");
  const sessions = () => db.withSchema("cinema_core").table("refresh_sessions");
  const userId = randomUUID();
  const email = `pg-auth-${userId}@example.test`;
  let inserted = false;

  try {
    // This test creates its own user; it does not depend on N2 seed data.
    await users().insert({
      id: userId,
      email,
      password_hash: await bcrypt.hash(PASSWORD, 4),
      full_name: "Postgres Integration User",
      phone: null,
      role: "customer",
      cinema_id: null,
      email_verified_at: new Date(),
      disabled_at: null,
      auth_version: 1,
    });
    inserted = true;

    const auth = createAuthMiddleware({
      db,
      env: {
        JWT_ACCESS_SECRET: "local-integration-only-" + "x".repeat(32),
        JWT_ISSUER: "cinema-core",
        JWT_AUDIENCE: "cinema-web",
        ACCESS_TOKEN_TTL_SECONDS: "900",
      },
    });
    const repository = createAuthRepository(db);
    const service = createAuthService({
      repository,
      issueAccessToken: auth.issueAccessToken,
    });
    const apiRouter = Router();
    apiRouter.post(
      ["/auth/refresh", "/auth/logout"],
      requireOrigin(WEB_ORIGIN),
    );
    apiRouter.use(createAuthRouter({ service }));
    const app = createApp({
      serviceName: "auth-postgres-integration",
      logLevel: "silent",
      probe: async () => {},
      apiRouter,
      beforeApi: [cookieParser()],
    });

    async function login() {
      const response = await request(app)
        .post("/api/v1/auth/login")
        .send({ email, password: PASSWORD });
      expect(response.status).toBe(200);
      return { response, cookie: cookiePair(response) };
    }

    await run({ db, users, sessions, userId, email, repository, auth, service, app, login });
  } finally {
    try {
      if (inserted) {
        // Delete only this test's rows; never truncate a shared table.
        await sessions().where({ user_id: userId }).del();
        await users().where({ id: userId }).del();
      }
    } finally {
      await db.destroy();
    }
  }
}

describePg("Auth: real PostgreSQL integration", () => {
  it("login stores a SHA-256 token hash with a seven-day expiry", async () => {
    await withRealDatabase(async ({ login, sessions, userId }) => {
      const { response, cookie } = await login();
      const token = tokenFromCookie(cookie);
      expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
      expect(response.body.data.expiresIn).toBe(900);
      expect(response.text).not.toContain(token);

      const rows = await sessions().where({ user_id: userId });
      expect(rows).toHaveLength(1);
      expect(rows[0].token_hash).toBe(sha256(token));
      expect(rows[0].used_at).toBeNull();
      expect(rows[0].revoked_at).toBeNull();
      expect(Math.abs(rows[0].expires_at.getTime() - Date.now() - FAMILY_TTL_MS))
        .toBeLessThan(30_000);

      const flags = response.headers["set-cookie"][0];
      for (const expected of ["HttpOnly", "Secure", "SameSite=Strict", "Path=/api/v1/auth"]) {
        expect(flags).toContain(expected);
      }
    });
  }, 20_000);

  it("refresh rotates the token, preserves family and absolute expiry", async () => {
    await withRealDatabase(async ({ app, login, sessions, userId }) => {
      const { cookie: oldCookie } = await login();
      const result = await refresh(app, oldCookie);
      expect(result.status).toBe(200);
      expect(result.body.data.expiresIn).toBe(900);
      const newCookie = cookiePair(result);
      expect(newCookie).not.toBe(oldCookie);

      const rows = await sessions().where({ user_id: userId });
      expect(rows).toHaveLength(2);
      const oldRow = rows.find((row) => row.token_hash === sha256(tokenFromCookie(oldCookie)));
      const newRow = rows.find((row) => row.token_hash === sha256(tokenFromCookie(newCookie)));
      expect(oldRow).toBeDefined();
      expect(newRow).toBeDefined();
      expect(oldRow.used_at).not.toBeNull();
      expect(newRow.used_at).toBeNull();
      expect(newRow.family_id).toBe(oldRow.family_id);
      expect(newRow.expires_at.getTime()).toBe(oldRow.expires_at.getTime());
      expect(result.text).not.toContain(tokenFromCookie(newCookie));
    });
  }, 20_000);

  it("replay returns 401 and commits family-wide revocation", async () => {
    await withRealDatabase(async ({ app, login, sessions, userId }) => {
      const { cookie: oldCookie } = await login();
      const rotated = await refresh(app, oldCookie);
      expect(rotated.status).toBe(200);
      const newCookie = cookiePair(rotated);

      const replay = await refresh(app, oldCookie);
      expect(replay.status).toBe(401);
      expect(replay.body.error.code).toBe("UNAUTHENTICATED");

      const rows = await sessions().where({ user_id: userId });
      expect(rows).toHaveLength(2);
      expect(rows.every((row) => row.revoked_at !== null)).toBe(true);
      expect((await refresh(app, newCookie)).status).toBe(401);
    });
  }, 20_000);

  it("concurrent refresh requests: exactly one 200, one 401, family revoked", async () => {
    await withRealDatabase(async ({ app, login, sessions, userId }) => {
      const { cookie } = await login();
      const [first, second] = await Promise.all([
        refresh(app, cookie),
        refresh(app, cookie),
      ]);
      expect([first.status, second.status].sort()).toEqual([200, 401]);
      const rows = await sessions().where({ user_id: userId });
      expect(rows).toHaveLength(2);
      expect(rows.every((row) => row.revoked_at !== null)).toBe(true);
    });
  }, 20_000);

  it("logout clears the cookie and revokes the rotated family", async () => {
    await withRealDatabase(async ({ app, login, sessions, userId }) => {
      const { cookie: oldCookie } = await login();
      const rotated = await refresh(app, oldCookie);
      expect(rotated.status).toBe(200);
      const currentCookie = cookiePair(rotated);

      const response = await logout(app, currentCookie);
      expect(response.status).toBe(200);
      expect(response.body.data).toEqual({ loggedOut: true });
      const clearCookie = response.headers["set-cookie"]?.[0];
      expect(clearCookie).toContain(`${REFRESH_COOKIE_NAME}=;`);
      for (const flag of ["HttpOnly", "Secure", "SameSite=Strict", "Path=/api/v1/auth"]) {
        expect(clearCookie).toContain(flag);
      }
      const expiry = clearCookie.match(/(?:^|;\s*)Expires=([^;]+)/i)?.[1];
      expect(Date.parse(expiry)).toBeLessThan(Date.now());

      const rows = await sessions().where({ user_id: userId });
      expect(rows).toHaveLength(2);
      expect(rows.every((row) => row.revoked_at !== null)).toBe(true);
      expect((await refresh(app, currentCookie)).status).toBe(401);
    });
  }, 20_000);

  it("missing/wrong Origin returns 403 without changing the session", async () => {
    await withRealDatabase(async ({ app, login, sessions, userId }) => {
      const { cookie } = await login();
      for (const origin of [null, "https://attacker.example.test"]) {
        const response = await refresh(app, cookie, origin);
        expect(response.status).toBe(403);
        expect(response.body.error.code).toBe("FORBIDDEN");
      }
      const rows = await sessions().where({ user_id: userId });
      expect(rows).toHaveLength(1);
      expect(rows[0].used_at).toBeNull();
      expect(rows[0].revoked_at).toBeNull();
    });
  }, 20_000);

  it("an actual PostgreSQL UNIQUE violation rolls back the used_at update", async () => {
    await withRealDatabase(async ({ login, sessions, userId, repository, auth, service }) => {
      const { cookie } = await login();
      const token = tokenFromCookie(cookie);
      const brokenService = createAuthService({
        repository: {
          ...repository,
          // Force a duplicate hash into the real INSERT to trigger SQLSTATE 23505.
          insertRefreshSession(trx, session) {
            return repository.insertRefreshSession(trx, {
              ...session,
              token_hash: sha256(token),
            });
          },
        },
        issueAccessToken: auth.issueAccessToken,
      });

      await expect(brokenService.refresh(token)).rejects.toMatchObject({
        code: "23505",
      });

      const rows = await sessions().where({ user_id: userId });
      expect(rows).toHaveLength(1);
      expect(rows[0].used_at).toBeNull();
      expect(rows[0].revoked_at).toBeNull();
      expect((await service.refresh(token)).refreshToken).toMatch(/^[A-Za-z0-9_-]{43}$/);
    });
  }, 20_000);
});
