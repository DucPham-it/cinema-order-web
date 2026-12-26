import {
  createHash,
  randomBytes,
  randomUUID,
} from "node:crypto";

import knex from "knex";
import cookieParser from "cookie-parser";
import { Router } from "express";
import request from "supertest";

import {
  describe,
  it,
  expect,
  vi,
} from "vitest";

import {
  createApp,
  AppError,
} from "../../../packages/server/http.js";

import {
  createAuthRepository,
} from "../src/modules/auth/repository.js";

import {
  createAuthService,
} from "../src/modules/auth/service.js";

import {
  createAuthRouter,
} from "../src/modules/auth/routes.js";

import {
  createAuthMiddleware,
  readAccessConfig,
  requireOrigin,
} from "../src/modules/auth/middleware.js";

import {
  GOOGLE_CHALLENGE_COOKIE_NAME,
  REFRESH_COOKIE_NAME,
} from "../src/modules/auth/cookies.js";

import {
  createUsersRepository,
} from "../src/modules/users/repository.js";

import {
  createUsersService,
} from "../src/modules/users/service.js";

import {
  createUsersRouter,
} from "../src/modules/users/routes.js";

import {
  createHttpSecurity,
} from "../src/middleware/http-security.js";

// ======================================================
// 1. Database configuration
// ======================================================

const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL?.trim();

const WEB_ORIGIN = "https://cinema.example.test";

if (TEST_DATABASE_URL) {
  const url = new URL(TEST_DATABASE_URL);

  if (
    !["postgres:", "postgresql:"].includes(url.protocol) ||
    !["127.0.0.1", "localhost"].includes(url.hostname) ||
    !url.pathname.endsWith("_test")
  ) {
    throw new Error(
      "Use a dedicated local PostgreSQL test database",
    );
  }
}

const describePg = TEST_DATABASE_URL
  ? describe
  : describe.skip;

const sha256 = (value) =>
  createHash("sha256")
    .update(value, "utf8")
    .digest("hex");

// ======================================================
// 2. HTTP helpers
// ======================================================

function cookiePair(response, name) {
  const cookie =
    response.headers["set-cookie"]?.find(
      (value) => value.startsWith(`${name}=`),
    );

  expect(cookie).toBeDefined();

  return cookie.split(";")[0];
}

function expectAuthError(response, status, code) {
  expect(response.status).toBe(status);

  expect(response.body).toMatchObject({
    success: false,
    error: { code },
  });

  expect(response.body)
    .not.toHaveProperty("data");

  expect(response.headers["set-cookie"])
    .toBeUndefined();
}

// ======================================================
// 3. Real PostgreSQL fixture
// ======================================================

async function withRealDatabase(run) {
  const db = knex({
    client: "pg",

    connection: {
      connectionString: TEST_DATABASE_URL,
      ssl: false,
      connectionTimeoutMillis: 3000,
    },

    pool: {
      min: 0,
      max: 6,
    },

    acquireConnectionTimeout: 5000,
  });

  const suffix = randomUUID();

  const identity = {
    googleSub: `google-sub-${suffix}`,
    email: `google-${suffix}@gmail.com`,
    fullName: "Google Integration Customer",
  };

  const createdNonces = new Set();

  // Registry mô phỏng các Google ID token hợp lệ.
  const credentials = new Map();

  const users = () =>
    db.withSchema("cinema_core").table("users");

  const sessions = () =>
    db.withSchema("cinema_core").table("refresh_sessions");

  const challenges = () =>
    db.withSchema("cinema_core")
      .table("google_login_challenges");

  const fixtureUsers = () =>
    users().where({
      email: identity.email,
    });

  const fixtureSessions = () =>
    sessions().whereIn(
      "user_id",
      fixtureUsers().select("id"),
    );

  try {
    const repository = createAuthRepository(db);

    const access = readAccessConfig({
      JWT_ACCESS_SECRET:
        randomBytes(32).toString("hex"),

      JWT_ISSUER: "cinema-core",
      JWT_AUDIENCE: "cinema-web",
      ACCESS_TOKEN_TTL_SECONDS: "900",
    });

    const auth = createAuthMiddleware({
      db,
      access,
    });

    const verifyGoogleToken = vi.fn(
      async (credential) => {
        const result = credentials.get(credential);

        if (!result) {
          throw new AppError(
            401,
            "INVALID_CREDENTIALS",
            "Invalid Google credential",
          );
        }

        return result;
      },
    );

    const service = createAuthService({
      repository,
      issueAccessToken: auth.issueAccessToken,
      verifyGoogleToken,
    });

    const usersService = createUsersService({
      repository: createUsersRepository(db),
      authRepository: repository,
    });

    const security = createHttpSecurity();

    const apiRouter = Router();

    apiRouter.post(
      "/auth/google/challenge",
      security.googleChallengeLimiter,
      requireOrigin(WEB_ORIGIN),
    );

    apiRouter.post(
      "/auth/google",
      security.loginLimiter,
      requireOrigin(WEB_ORIGIN),
    );

    apiRouter.post(
      ["/auth/refresh", "/auth/logout"],
      requireOrigin(WEB_ORIGIN),
    );

    apiRouter.use(
      createAuthRouter({
        service,
      }),
    );

    apiRouter.use(
      createUsersRouter({
        auth,
        service: usersService,
      }),
    );

    const app = createApp({
      serviceName: "auth-google-postgres-test",
      logLevel: "silent",
      webOrigin: WEB_ORIGIN,
      probe: async () => {},
      apiRouter,

      beforeApi: [
        cookieParser(),
      ],
    });

    // Tạo challenge thật qua HTTP và PostgreSQL.
    async function createChallenge(overrides = {}) {
      const response = await request(app)
        .post("/api/v1/auth/google/challenge")
        .set("Origin", WEB_ORIGIN)
        .send({})
        .expect(200);

      const { nonce, expiresIn } =
        response.body.data;

      createdNonces.add(nonce);

      expect(nonce)
        .toMatch(/^[a-f0-9]{64}$/);

      expect(expiresIn).toBe(300);

      const cookie = cookiePair(
        response,
        GOOGLE_CHALLENGE_COOKIE_NAME,
      );

      const rawToken = cookie.slice(
        GOOGLE_CHALLENGE_COOKIE_NAME.length + 1,
      );

      expect(nonce).toBe(sha256(rawToken));

      const row = await challenges()
        .where({
          nonce_hash: nonce,
        })
        .first();

      expect(row).toBeDefined();

      expect(
        new Date(row.expires_at).getTime(),
      ).toBeGreaterThan(Date.now());

      // Mô phỏng Google ID token có nonce tương ứng.
      const credential = randomUUID();

      credentials.set(credential, {
        ...identity,
        nonce,
        ...overrides,
      });

      return {
        nonce,
        cookie,
        credential,
      };
    }

    // Google login qua HTTP.
    function googleLogin(challenge) {
      return request(app)
        .post("/api/v1/auth/google")
        .set("Origin", WEB_ORIGIN)
        .set("Cookie", challenge.cookie)
        .send({
          credential: challenge.credential,
        });
    }

    function refresh(cookie) {
      return request(app)
        .post("/api/v1/auth/refresh")
        .set("Origin", WEB_ORIGIN)
        .set("Cookie", cookie);
    }

    function logout(cookie) {
      return request(app)
        .post("/api/v1/auth/logout")
        .set("Origin", WEB_ORIGIN)
        .set("Cookie", cookie);
    }

    function getMe(token) {
      return request(app)
        .get("/api/v1/me")
        .set("Authorization", `Bearer ${token}`);
    }

    await run({
      db,
      app,
      identity,
      users,
      sessions,
      challenges,
      fixtureUsers,
      fixtureSessions,
      repository,
      verifyGoogleToken,
      createChallenge,
      googleLogin,
      refresh,
      logout,
      getMe,
    });

  } finally {
    try {
      // Chỉ xóa dữ liệu thuộc fixture của test hiện tại.
      await fixtureSessions().del();

      await fixtureUsers().del();

      if (createdNonces.size > 0) {
        await challenges()
          .whereIn(
            "nonce_hash",
            [...createdNonces],
          )
          .del();
      }

    } finally {
      await db.destroy();
    }
  }
}

// ======================================================
// 4. PostgreSQL integration tests
// ======================================================

describePg("Google Login on PostgreSQL", () => {

  it("creates a customer and supports refresh and logout", async () => {
    await withRealDatabase(async (f) => {
      const challenge =
        await f.createChallenge();

      const response =
        await f.googleLogin(challenge).expect(200);

      const rows = await f.fixtureUsers();

      expect(rows).toHaveLength(1);

      const createdUser = rows[0];

      expect(createdUser.google_sub)
        .toBe(f.identity.googleSub);

      expect(createdUser.email)
        .toBe(f.identity.email);

      expect(createdUser.role)
        .toBe("customer");

      expect(createdUser.email_verified_at)
        .not.toBeNull();

      expect(createdUser.password_hash)
        .toMatch(/^\$2[aby]\$/);

      expect(response.body.data.user.id)
        .toBe(createdUser.id);

      // Challenge đã bị tiêu thụ.
      expect(
        await f.challenges().where({
          nonce_hash: challenge.nonce,
        }),
      ).toHaveLength(0);

      const refreshCookie = cookiePair(
        response,
        REFRESH_COOKIE_NAME,
      );

      const refreshToken = refreshCookie.slice(
        REFRESH_COOKIE_NAME.length + 1,
      );

      const savedSessions =
        await f.fixtureSessions();

      expect(savedSessions).toHaveLength(1);

      expect(savedSessions[0].token_hash)
        .toBe(sha256(refreshToken));

      // JWT thật có thể truy cập /me.
      const me = await f.getMe(
        response.body.data.accessToken,
      ).expect(200);

      expect(me.body.data.id)
        .toBe(createdUser.id);

      // Refresh rotation.
      const renewed = await f.refresh(
        refreshCookie,
      ).expect(200);

      const newCookie = cookiePair(
        renewed,
        REFRESH_COOKIE_NAME,
      );

      expect(newCookie)
        .not.toBe(refreshCookie);

      await f.getMe(
        renewed.body.data.accessToken,
      ).expect(200);

      // Logout thu hồi refresh family.
      await f.logout(newCookie).expect(200);

      await f.refresh(newCookie).expect(401);
    });
  }, 20_000);

  it("reuses the same customer with a new challenge", async () => {
    await withRealDatabase(async (f) => {
      const firstChallenge =
        await f.createChallenge();

      const first = await f.googleLogin(
        firstChallenge,
      ).expect(200);

      const secondChallenge =
        await f.createChallenge();

      const second = await f.googleLogin(
        secondChallenge,
      ).expect(200);

      expect(first.body.data.user.id)
        .toBe(second.body.data.user.id);

      expect(await f.fixtureUsers())
        .toHaveLength(1);

      expect(await f.fixtureSessions())
        .toHaveLength(2);
    });
  }, 20_000);

  it("allows only one concurrent request to consume the same challenge", async () => {
    await withRealDatabase(async (f) => {
      const challenge =
        await f.createChallenge();

      const responses = await Promise.all([
        f.googleLogin(challenge),
        f.googleLogin(challenge),
      ]);

      const statuses = responses
        .map((response) => response.status)
        .sort((a, b) => a - b);

      expect(statuses).toEqual([200, 401]);

      const rejected = responses.find(
        (response) => response.status === 401,
      );

      expectAuthError(
        rejected,
        401,
        "GOOGLE_CHALLENGE_INVALID",
      );

      expect(await f.fixtureUsers())
        .toHaveLength(1);

      expect(await f.fixtureSessions())
        .toHaveLength(1);

      expect(
        await f.challenges().where({
          nonce_hash: challenge.nonce,
        }),
      ).toHaveLength(0);
    });
  }, 20_000);

  it("does not create duplicate customers for concurrent valid challenges", async () => {
    await withRealDatabase(async (f) => {
      const firstChallenge =
        await f.createChallenge();

      const secondChallenge =
        await f.createChallenge();

      const responses = await Promise.all([
        f.googleLogin(firstChallenge),
        f.googleLogin(secondChallenge),
      ]);

      expect(
        responses.map((response) => response.status),
      ).toEqual([200, 200]);

      expect(responses[0].body.data.user.id)
        .toBe(responses[1].body.data.user.id);

      expect(await f.fixtureUsers())
        .toHaveLength(1);

      expect(await f.fixtureSessions())
        .toHaveLength(2);

      expect(
        await f.challenges().whereIn(
          "nonce_hash",
          [
            firstChallenge.nonce,
            secondChallenge.nonce,
          ],
        ),
      ).toHaveLength(0);
    });
  }, 20_000);

  it("does not automatically link an existing password account", async () => {
    await withRealDatabase(async (f) => {
      await f.users().insert({
        email: f.identity.email,
        full_name: "Existing Customer",
        password_hash: "integration-fixture-hash",
        role: "customer",
        cinema_id: null,
        email_verified_at: new Date(),
        auth_version: 1,
      });

      const before = await f.fixtureUsers().first();

      const challenge =
        await f.createChallenge();

      const response =
        await f.googleLogin(challenge);

      expectAuthError(
        response,
        409,
        "EMAIL_ALREADY_EXISTS",
      );

      const after = await f.fixtureUsers().first();

      expect(after).toEqual(before);
      expect(after.google_sub).toBeNull();

      expect(await f.fixtureSessions())
        .toHaveLength(0);
    });
  }, 20_000);

  it("rejects an expired challenge", async () => {
    await withRealDatabase(async (f) => {
      const challenge =
        await f.createChallenge();

      // Đặt challenge thành hết hạn bằng DB clock.
      await f.challenges()
        .where({
          nonce_hash: challenge.nonce,
        })
        .update({
          expires_at: f.db.raw(
            "clock_timestamp() - interval '1 second'",
          ),
        });

      const response =
        await f.googleLogin(challenge);

      expectAuthError(
        response,
        401,
        "GOOGLE_CHALLENGE_INVALID",
      );

      expect(await f.fixtureUsers())
        .toHaveLength(0);

      expect(await f.fixtureSessions())
        .toHaveLength(0);
    });
  }, 20_000);

  it("rejects a credential and cookie from different challenges", async () => {
    await withRealDatabase(async (f) => {
      const first =
        await f.createChallenge();

      const second =
        await f.createChallenge();

      const response = await f.googleLogin({
        credential: first.credential,
        cookie: second.cookie,
      });

      expectAuthError(
        response,
        401,
        "GOOGLE_CHALLENGE_INVALID",
      );

      expect(await f.fixtureUsers())
        .toHaveLength(0);

      expect(await f.fixtureSessions())
        .toHaveLength(0);

      // Sai nonce không tiêu thụ challenge hợp lệ.
      expect(
        await f.challenges().whereIn(
          "nonce_hash",
          [
            first.nonce,
            second.nonce,
          ],
        ),
      ).toHaveLength(2);
    });
  }, 20_000);

  it("rejects a disabled Google customer", async () => {
    await withRealDatabase(async (f) => {
      const firstChallenge =
        await f.createChallenge();

      await f.googleLogin(
        firstChallenge,
      ).expect(200);

      await f.fixtureUsers().update({
        disabled_at: new Date(),
      });

      const secondChallenge =
        await f.createChallenge();

      const response = await f.googleLogin(
        secondChallenge,
      );

      expectAuthError(
        response,
        403,
        "ACCOUNT_NOT_ACTIVE",
      );

      expect(await f.fixtureUsers())
        .toHaveLength(1);

      // Không được tạo thêm session.
      expect(await f.fixtureSessions())
        .toHaveLength(1);
    });
  }, 20_000);

  it("rejects requests from an invalid origin", async () => {
    await withRealDatabase(async (f) => {
      const invalidChallenge =
        await request(f.app)
          .post("/api/v1/auth/google/challenge")
          .set(
            "Origin",
            "https://invalid-origin.example.test",
          )
          .send({});

      expectAuthError(
        invalidChallenge,
        403,
        "FORBIDDEN",
      );

      const challenge =
        await f.createChallenge();

      const invalidLogin =
        await request(f.app)
          .post("/api/v1/auth/google")
          .set(
            "Origin",
            "https://invalid-origin.example.test",
          )
          .set("Cookie", challenge.cookie)
          .send({
            credential: challenge.credential,
          });

      expectAuthError(
        invalidLogin,
        403,
        "FORBIDDEN",
      );

      expect(f.verifyGoogleToken)
        .not.toHaveBeenCalled();

      expect(await f.fixtureSessions())
        .toHaveLength(0);
    });
  }, 20_000);

  it("rate limits repeated Google login requests", async () => {
    await withRealDatabase(async (f) => {
      for (let i = 0; i < 10; i++) {
        const response = await request(f.app)
          .post("/api/v1/auth/google")
          .set("Origin", WEB_ORIGIN)
          .send({
            credential: "invalid-credential",
          });

        expectAuthError(
          response,
          401,
          "GOOGLE_CHALLENGE_INVALID",
        );
      }

      const limited = await request(f.app)
        .post("/api/v1/auth/google")
        .set("Origin", WEB_ORIGIN)
        .send({
          credential: "invalid-credential",
        });

      expectAuthError(
        limited,
        429,
        "RATE_LIMITED",
      );

      expect(await f.fixtureSessions())
        .toHaveLength(0);
    });
  }, 20_000);
});