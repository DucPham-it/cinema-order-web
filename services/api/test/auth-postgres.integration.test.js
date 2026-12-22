import { createHash, generateKeyPairSync, randomBytes, randomUUID } from "node:crypto";

import bcrypt from "bcrypt";
import cookieParser from "cookie-parser";
import { Router } from "express";
import { SignJWT } from "jose";
import knex from "knex";
import request from "supertest";
import { describe, expect, it, vi } from "vitest";

import { createApp } from "../../../packages/server/http.js";
import {
  authorize,
  createAuthMiddleware,
  readAccessConfig,
  requireOrigin,
} from "../src/modules/auth/middleware.js";
import { createAuthRepository } from "../src/modules/auth/repository.js";
import { createAuthRouter } from "../src/modules/auth/routes.js";
import { createAuthService } from "../src/modules/auth/service.js";
import { REFRESH_COOKIE_NAME } from "../src/modules/auth/cookies.js";
import { createEmailActions } from "../src/modules/auth/email-actions.js";
import { createNotificationClient } from "../src/modules/auth/notification-client.js";
import { createAuthOutboxRepository } from "../src/modules/auth/outbox-repository.js";
import { createAuthOutboxWorker } from "../src/modules/auth/outbox-worker.js";
import { createOutboxCrypto } from "../src/modules/credentials/crypto.js";
import { createUsersRepository } from "../src/modules/users/repository.js";
import { createUsersAdminRouter, createUsersRouter } from "../src/modules/users/routes.js";
import { createUsersService } from "../src/modules/users/service.js";
import { createNotificationRepository } from "../../notification/src/modules/jobs/repository.js";
import { createNotificationRouter } from "../../notification/src/modules/jobs/routes.js";
import { createNotificationService } from "../../notification/src/modules/jobs/service.js";
import { createServiceGuard } from "../../notification/src/modules/jobs/service-guard.js";

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL?.trim();
const NOTIFICATION_TEST_DATABASE_URL = process.env.NOTIFICATION_TEST_DATABASE_URL?.trim();
const WEB_ORIGIN = "https://cinema.example.test";
const PASSWORD = "DemoPass-12345!";
const FAMILY_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const env = { CORE_OUTBOX_KEY: randomBytes(32).toString("base64") };
const emailActions = createEmailActions({ webOrigin: WEB_ORIGIN, env });
const { decryptOutboxAction } = createOutboxCrypto(env);
const access = readAccessConfig({
  JWT_ACCESS_SECRET: randomBytes(32).toString("hex"),
  JWT_ISSUER: "cinema-core",
  JWT_AUDIENCE: "cinema-web",
  ACCESS_TOKEN_TTL_SECONDS: "900",
});

// An explicit, local, dedicated test DB is required. Never use the dev/prod DB.
for (const testUrl of [TEST_DATABASE_URL, NOTIFICATION_TEST_DATABASE_URL].filter(Boolean)) {
  const url = new URL(testUrl);
  const localHost = ["127.0.0.1", "localhost"].includes(url.hostname);
  const testDb = url.pathname.endsWith("_test");
  if (!["postgres:", "postgresql:"].includes(url.protocol) || !localHost || !testDb) {
    throw new Error("Integration database URLs must point to a local PostgreSQL database ending in _test");
  }
}

// With no TEST_DATABASE_URL, npm test remains green but these tests are SKIPPED.
const describePg = TEST_DATABASE_URL ? describe : describe.skip;
const describeOutboxPg = TEST_DATABASE_URL && NOTIFICATION_TEST_DATABASE_URL ? describe : describe.skip;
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
  const req = request(app).post("/api/v1/auth/logout");
  if (cookie != null) req.set("Cookie", cookie);
  return origin === null ? req : req.set("Origin", origin);
}

function getMe(app, token) {
  return request(app).get("/api/v1/me").set("Authorization", `Bearer ${token}`);
}

function putMe(app, token, path, body) {
  return request(app).put("/api/v1/me" + path).set("Authorization", `Bearer ${token}`).send(body);
}

function expectRefreshCookieCleared(response) {
  const clearCookie = response.headers["set-cookie"]?.[0];
  expect(clearCookie).toContain(`${REFRESH_COOKIE_NAME}=;`);
  for (const flag of ["HttpOnly", "Secure", "SameSite=Strict", "Path=/api/v1/auth"]) {
    expect(clearCookie).toContain(flag);
  }
  const expiry = clearCookie.match(/(?:^|;\s*)Expires=([^;]+)/i)?.[1];
  expect(Date.parse(expiry)).toBeLessThan(Date.now());
}

function expectAuthError(response, status, code) {
  expect(response.status).toBe(status);
  expect(response.body).toMatchObject({ success: false, error: { code } });
  expect(response.body).not.toHaveProperty("data");
  expect(response.headers["set-cookie"]).toBeUndefined();
}

async function withRealDatabase(run, { precreate = true } = {}) {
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
  const tokens = () => db.withSchema("cinema_core").table("email_tokens")
    .whereIn("user_id", users().where({ email }).select("id"));
  const events = () => db.withSchema("cinema_core").table("outbox_events")
    .where({ kind: "notification.send" })
    .whereRaw("payload->>'recipient' = ?", [email]);

  async function readAction(template) {
    const row = await tokens().where({ purpose: template }).whereNull("used_at").first();
    const event = await events().where({ dedup_key: row.id }).first();
    expect(event.payload).toMatchObject({ template, recipient: email, emailTokenId: row.id });
    const url = new URL(decryptOutboxAction(event.id, template, event.payload.envelope));
    const token = url.searchParams.get("token");
    expect(url.origin).toBe(WEB_ORIGIN);
    expect(url.pathname).toBe(template === "verify_email" ? "/verify-email" : "/reset-password");
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(row.token_hash).toBe(sha256(token));
    expect(JSON.stringify(event)).not.toContain(token);
    expect(event.status).toBe("pending");
    const ttl = template === "verify_email" ? 86_400_000 : 1_800_000;
    expect(Math.abs(row.expires_at - event.created_at - ttl)).toBeLessThan(5000);
    return token;
  }

  try {
    // This test creates its own user; it does not depend on N2 seed data.
    if (precreate) await users().insert({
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

    const auth = createAuthMiddleware({ db, access });
    const repository = createAuthRepository(db);
    const service = createAuthService({
      repository,
      issueAccessToken: auth.issueAccessToken,
      emailActions,
    });
    const apiRouter = Router();
    apiRouter.post(
      ["/auth/refresh", "/auth/logout"],
      requireOrigin(WEB_ORIGIN),
    );
    apiRouter.use(createAuthRouter({ service }));
    const usersService = createUsersService({
      repository: createUsersRepository(db), authRepository: repository,
    });
    apiRouter.use(createUsersRouter({ auth, service: usersService }));
    apiRouter.use("/admin", auth.authenticate, authorize("admin"));
    apiRouter.use(createUsersAdminRouter({ service: usersService }));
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

    const post = (path, input) => request(app).post(`/api/v1/auth/${path}`).send(input);
    await run({
      db, users, sessions, userId, email, repository, auth, service, app, login,
      post, events, tokens, readAction,
    });
  } finally {
    try {
      // Registration assigns its own UUID. Only clean up this fixture's unique email.
      const created = await users().where({ email }).first("id");
      if (created) {
        await events().del();
        await tokens().del();
        await sessions().where({ user_id: created.id }).del();
        await users().where({ id: created.id }).del();
      }
    } finally {
      await db.destroy();
    }
  }
}

async function withAdmin(run) {
  return withRealDatabase(async (fixture) => {
    const { db, app, users, sessions, userId, login } = fixture;
    const cinemas = () => db.withSchema("cinema_core").table("cinemas");
    const [cinemaA, cinemaB, inactive] = [randomUUID(), randomUUID(), randomUUID()];
    const emails = ["staff", "manager", "other"].map((name) => name + "-" + userId + "@example.test");
    const [staffEmail, managerEmail, otherEmail] = emails;
    const extraUsers = () => users().whereIn("email", emails);
    try {
      await cinemas().insert([cinemaA, cinemaB, inactive].map((id) => ({
        id, name: "Test " + id, address: "Test", status: id === inactive ? "inactive" : "active",
      })));
      await users().where({ id: userId }).update({ role: "admin" });
      const admin = await login();
      const jwt = admin.response.body.data.accessToken;
      const api = (method, path = "", token = jwt) =>
        request(app)[method]("/api/v1/admin/users" + path).set("Authorization", "Bearer " + token);
      const staff = {
        email: staffEmail, fullName: "Staff", role: "staff", cinemaId: cinemaA, password: PASSWORD,
      };
      const create = (input = {}) => api("post").send({ ...staff, ...input });
      const access = (id, body) => api("put", "/" + id + "/access").send(body);
      const reset = (id, newPassword) => api("put", "/" + id + "/password").send({ newPassword });
      await run({
        ...fixture, admin, jwt, api, create, access, reset, staff, cinemaA, cinemaB, inactive,
        staffEmail, managerEmail, otherEmail,
      });
    } finally {
      const ids = extraUsers().select("id");
      await db.withSchema("cinema_core").table("outbox_events")
        .where({ kind: "notification.send" })
        .whereIn(db.raw("payload->>'recipient'"), emails).del();
      await db.withSchema("cinema_core").table("email_tokens").whereIn("user_id", ids).del();
      await sessions().whereIn("user_id", ids).del();
      await extraUsers().del();
      await cinemas().whereIn("id", [cinemaA, cinemaB, inactive]).del();
    }
  });
}

describePg("Admin users: real PostgreSQL integration", () => {
  it("serializes concurrent self-locks and never disables the last active Admin", async () => {
    await withAdmin(async ({ app, users, userId, api, access, otherEmail, post }) => {
      const [other] = await users().insert({
        email: otherEmail, full_name: "Second Admin", password_hash: await bcrypt.hash(PASSWORD, 4),
        role: "admin", auth_version: 1,
      }).returning("id");
      const second = await post("login", { email: otherEmail, password: PASSWORD }).expect(200);
      const token = second.body.data.accessToken;
      const activeAdmins = () => users().where({ role: "admin" }).whereNull("disabled_at");
      const initial = await activeAdmins().select("id");
      const body = { role: "admin", cinemaId: null, disabled: true };
      const pair = await Promise.all([
        access(userId, body),
        api("put", "/" + other.id + "/access", token).send(body),
      ]);
      // Never change pre-existing Admins in a populated test database.
      const remaining = await activeAdmins().select("id");
      expect(remaining).toHaveLength(Math.max(1, initial.length - 2));
      if (initial.length === 2) {
        expect(pair.map((r) => r.status).sort()).toEqual([200, 409]);
        expectAuthError(pair.find((r) => r.status === 409), 409, "LAST_ADMIN");
      } else {
        expect(pair.map((r) => r.status)).toEqual([200, 200]);
      }
      await getMe(app, token).expect(pair[1].status === 200 ? 401 : 200);
    });
  }, 20_000);

  it("creates active Staff and Manager without verification mail, filters and paginates", async () => {
    await withAdmin(async ({
      app, db, users, api, create, post, cinemaA, staffEmail, managerEmail,
    }) => {
      const staff = await create({ email: "  " + staffEmail.toUpperCase() + "  " }).expect(201);
      const manager = await create({
        email: managerEmail, role: "manager", fullName: "  Manager  ", phone: "0900000000",
      }).expect(201);
      for (const [response, email, role] of [
        [staff, staffEmail, "staff"], [manager, managerEmail, "manager"],
      ]) {
        const row = await users().where({ email }).first();
        expect(response.body.data).toEqual({
          id: row.id, email, role, cinemaId: cinemaA, disabled: false, emailVerified: false,
          fullName: role === "staff" ? "Staff" : "Manager",
          phone: role === "staff" ? null : "0900000000",
        });
        expect(response.headers["set-cookie"]).toBeUndefined();
        expect(row.email_verified_at).toBeNull();
        expect(await bcrypt.compare(PASSWORD, row.password_hash)).toBe(true);
        expect(await db.withSchema("cinema_core").table("email_tokens")
          .where({ user_id: row.id })).toHaveLength(0);
        expect(await db.withSchema("cinema_core").table("outbox_events")
          .whereRaw("payload->>'recipient' = ?", [email])).toHaveLength(0);
        const login = await post("login", { email, password: PASSWORD }).expect(200);
        const renewed = await refresh(app, cookiePair(login)).expect(200);
        const me = await getMe(app, renewed.body.data.accessToken).expect(200);
        expect(me.body.data).toEqual(response.body.data);
      }

      const list = (params = {}) => api("get").query({ cinemaId: cinemaA, ...params }).expect(200);
      const result = (await list()).body.data;
      expect(result.pagination).toEqual({ page: 1, pageSize: 20, total: 2 });
      expect(result.items).toEqual([manager.body.data, staff.body.data]);
      expect((await list({ role: "staff" })).body.data.items).toEqual([staff.body.data]);
      expect((await list({ pageSize: 1, page: 2 })).body.data.items).toEqual([staff.body.data]);
      expect((await list({ pageSize: 1, page: 3 })).body.data).toEqual({
        items: [], pagination: { page: 3, pageSize: 1, total: 2 },
      });
    });
  }, 20_000);

  it("handles concurrent duplicate emails and rejects invalid accounts and cinemas", async () => {
    await withAdmin(async ({ users, create, inactive, staffEmail }) => {
      for (const input of [{ role: "admin" }, { password: "á".repeat(37) }, { cinemaId: null }]) {
        expectAuthError(await create(input), 422, "VALIDATION_ERROR");
      }
      expectAuthError(await create({ cinemaId: inactive }), 409, "CINEMA_INACTIVE");
      expectAuthError(await create({ cinemaId: randomUUID() }), 404, "NOT_FOUND");
      const pair = await Promise.all([create(), create({ email: staffEmail.toUpperCase() })]);
      expect(pair.map((r) => r.status).sort()).toEqual([201, 409]);
      expectAuthError(pair.find((r) => r.status === 409), 409, "EMAIL_ALREADY_EXISTS");
      expect(await users().where({ email: staffEmail })).toHaveLength(1);
    });
  }, 20_000);

  it("changes only permitted access, invalidates old sessions and preserves a no-op", async () => {
    await withAdmin(async ({
      app, create, access, users, post, staffEmail, cinemaA, cinemaB, inactive, userId,
    }) => {
      const { id } = (await create().expect(201)).body.data;
      const loginStaff = () => post("login", { email: staffEmail, password: PASSWORD });
      const first = await loginStaff().expect(200);
      const manager = { role: "manager", cinemaId: cinemaB, disabled: false };
      const staff = { role: "staff", cinemaId: cinemaA, disabled: false };
      expectAuthError(await access(id, { ...manager, cinemaId: inactive }), 409, "CINEMA_INACTIVE");
      expectAuthError(await access(id, { ...manager, cinemaId: null }), 422, "VALIDATION_ERROR");
      expectAuthError(await access(id, { ...staff, cinemaId: randomUUID() }), 404, "NOT_FOUND");
      expectAuthError(await access(userId, staff), 409, "ROLE_TRANSITION_NOT_ALLOWED");
      expectAuthError(await access(id, { ...staff, role: "customer", cinemaId: null }),
        409, "ROLE_TRANSITION_NOT_ALLOWED");
      expectAuthError(await access(randomUUID(), staff), 404, "NOT_FOUND");
      expectAuthError(await access("invalid", staff), 422, "VALIDATION_ERROR");
      await access(id, staff).expect(200);
      expect((await users().where({ id }).first()).auth_version).toBe(1);
      await getMe(app, first.body.data.accessToken).expect(200);
      const rotated = await refresh(app, cookiePair(first)).expect(200);

      const moved = await access(id.toUpperCase(), manager).expect(200);
      expect(moved.body.data).toMatchObject({ id, ...manager, emailVerified: false });
      expect((await users().where({ id }).first()).auth_version).toBe(2);
      await getMe(app, rotated.body.data.accessToken).expect(401);
      await refresh(app, cookiePair(rotated)).expect(401);
      const second = await loginStaff().expect(200);
      expect(second.body.data.user).toEqual(moved.body.data);

      await access(id, { ...manager, disabled: true }).expect(200);
      expectAuthError(await loginStaff(), 403, "ACCOUNT_NOT_ACTIVE");
      await access(id, manager).expect(200);
      await refresh(app, cookiePair(second)).expect(401);
      await getMe(app, second.body.data.accessToken).expect(401);
      expect((await users().where({ id }).first()).auth_version).toBe(4);
      await loginStaff().expect(200);
    });
  }, 20_000);

  it("rolls back access, password and sessions if revocation fails", async () => {
    await withAdmin(async ({
      app, users, create, post, staffEmail, repository, access, reset, cinemaB,
    }) => {
      const { id } = (await create().expect(201)).body.data;
      const staff = await post("login", { email: staffEmail, password: PASSWORD }).expect(200);
      const before = await users().where({ id }).first();
      const revoke = repository.revokeAllRefreshSessions;
      repository.revokeAllRefreshSessions = async (...args) => {
        await revoke(...args);
        throw new Error("Simulated revocation failure");
      };
      const move = { role: "manager", cinemaId: cinemaB, disabled: false };
      expectAuthError(await access(id, move), 500, "INTERNAL_ERROR");
      expectAuthError(await reset(id, "New-Staff-123!"), 500, "INTERNAL_ERROR");
      expect(await users().where({ id }).first()).toEqual(before);
      await getMe(app, staff.body.data.accessToken).expect(200);
      await refresh(app, cookiePair(staff)).expect(200);
    });
  }, 20_000);

  it("forbids Customer promotion and password reset for either Customer or Admin", async () => {
    await withAdmin(async ({ userId, users, reset, access, otherEmail, cinemaA, post }) => {
      await post("register", { email: otherEmail, fullName: "Customer", password: PASSWORD }).expect(202);
      const customer = await users().where({ email: otherEmail }).first();
      expectAuthError(await access(customer.id, { role: "staff", cinemaId: cinemaA, disabled: false }),
        409, "ROLE_TRANSITION_NOT_ALLOWED");
      expectAuthError(await reset(customer.id, PASSWORD), 403, "FORBIDDEN");
      expectAuthError(await reset(userId, PASSWORD), 403, "FORBIDDEN");
      expectAuthError(await reset(randomUUID(), PASSWORD), 404, "NOT_FOUND");
      expectAuthError(await reset("invalid", PASSWORD), 422, "VALIDATION_ERROR");
      expect(await users().where({ id: customer.id }).first()).toEqual(customer);
      const lock = { role: "customer", cinemaId: null, disabled: true };
      expect((await access(customer.id, lock).expect(200)).body.data.disabled).toBe(true);
    });
  }, 20_000);

  it("keeps the Admin session and revokes only the target's credentials, even during refresh", async () => {
    await withAdmin(async ({
      app, admin, jwt, users, create, post, reset, staffEmail, sessions, api, db,
    }) => {
      const { id } = (await create().expect(201)).body.data;
      const before = await users().where({ id }).first();
      const loginStaff = (password) => post("login", { email: staffEmail, password });
      const first = await loginStaff(PASSWORD).expect(200);
      const second = await loginStaff(PASSWORD).expect(200);
      const newPassword = "Staff-Updated-123!";
      expectAuthError(await reset(id, "á".repeat(37)), 422, "VALIDATION_ERROR");
      expectAuthError(await api("put", "/" + id + "/password").send({ newPassword, disabled: false }),
        422, "VALIDATION_ERROR");
      const [changed, rotated] = await Promise.all([
        reset(id, newPassword), refresh(app, cookiePair(first)),
      ]);
      expect(changed.status).toBe(200);
      expect(changed.body.data).toEqual({ updated: true });
      expect(changed.headers["set-cookie"]).toBeUndefined();
      const after = await users().where({ id }).first();
      expect(after).toEqual({ ...before, password_hash: expect.any(String), auth_version: 2 });
      expect(changed.text).not.toContain(newPassword);
      expect(changed.text).not.toContain(after.password_hash);
      expect(await sessions().where({ user_id: id }).whereNull("revoked_at")).toHaveLength(0);
      expect([200, 401]).toContain(rotated.status);
      if (rotated.status === 200) {
        await getMe(app, rotated.body.data.accessToken).expect(401);
        await refresh(app, cookiePair(rotated)).expect(401);
      }
      await getMe(app, first.body.data.accessToken).expect(401);
      await refresh(app, cookiePair(second)).expect(401);
      await loginStaff(PASSWORD).expect(401);
      await loginStaff(newPassword).expect(200);
      await getMe(app, jwt).expect(200);
      await refresh(app, admin.cookie).expect(200);
      expect(await db.withSchema("cinema_core").table("outbox_events")
        .whereRaw("payload->>'recipient' = ?", [staffEmail])).toHaveLength(0);
    });
  }, 20_000);

  it("resets a disabled Manager without unlocking the account or changing scope", async () => {
    await withAdmin(async ({ create, users, access, reset, cinemaA, post, staffEmail }) => {
      const { id } = (await create({ role: "manager" }).expect(201)).body.data;
      const manager = { role: "manager", cinemaId: cinemaA, disabled: true };
      await access(id, manager).expect(200);
      const before = await users().where({ id }).first();
      const password = "New-Manager-123!";
      await reset(id, password).expect(200);
      expect(await users().where({ id }).first()).toEqual({
        ...before, password_hash: expect.any(String), auth_version: 3,
      });
      const login = () => post("login", { email: staffEmail, password });
      expectAuthError(await login(), 403, "ACCOUNT_NOT_ACTIVE");
      await access(id, { ...manager, disabled: false }).expect(200);
      await login().expect(200);
    });
  }, 20_000);
});

describeOutboxPg("Auth outbox: Core to Notification over HTTP", () => {
  it.each([
    ["verify_email", "register"],
    ["reset_password", "password-reset-requests"],
  ])("delivers %s through Notification and replays the same job after restart", async (template, route) => {
    await withRealDatabase(async ({ db, post, email, events, readAction }) => {
      await post(route, template === "verify_email"
        ? { email, fullName: "Outbox Customer", password: PASSWORD }
        : { email }).expect(202);
      const actionToken = await readAction(template);
      const event = await events().first();
      const latest = () => events().where({ id: event.id }).first();
      const notificationDb = knex({
        client: "pg", connection: NOTIFICATION_TEST_DATABASE_URL, pool: { min: 0, max: 2 },
      });
      const jobs = () => notificationDb.withSchema("cinema_notification").table("notification_jobs")
        .where({ idempotency_key: event.id });

      let time = Math.max(Date.now(), event.next_attempt_at.getTime());
      const { privateKey, publicKey } = generateKeyPairSync("ed25519");
      const serviceKey = randomBytes(32).toString("hex");
      const provider = vi.fn().mockRejectedValueOnce(new Error("temporary failure"))
        .mockResolvedValue("test-message");
      const service = createNotificationService({
        repository: createNotificationRepository(notificationDb),
        config: { MAIL_ACTION_ORIGIN: WEB_ORIGIN },
        now: () => time,
        sendMail: provider,
      });
      const app = createApp({
        serviceName: "notification-test",
        logLevel: "silent",
        apiRouter: createNotificationRouter({
          service,
          authorize: createServiceGuard({
            serviceKey,
            issuer: "cinema-services",
            corePublicKey: publicKey.export({ type: "spki", format: "pem" }),
          }),
        }),
      });

      let inFlightReplay = false;
      const fetchImpl = vi.fn(async (url, options) => {
        if (inFlightReplay) {
          return Response.json({ success: true, data: { id: event.id, status: "processing" } }, {
            status: 202, headers: { "Retry-After": "2" },
          });
        }
        const response = await request(app).post(new URL(url).pathname)
          .set(options.headers).send(options.body);
        return new Response(response.text, { status: response.status, headers: response.headers });
      });
      const sendNotification = createNotificationClient({
        env: {
          NOTIFICATION_BASE_URL: "http://localhost:3002/api/v1/",
          CORE_TO_NOTIFICATION_API_KEY: serviceKey,
          CORE_SERVICE_PRIVATE_KEY: privateKey.export({ type: "pkcs8", format: "pem" }),
        },
        fetchImpl,
      });
      const repository = createAuthOutboxRepository(db);
      const log = { warn: vi.fn(), error: vi.fn() };

      async function runUntil(check, overrides = {}) {
        const worker = createAuthOutboxWorker({
          repository: { ...repository, ...overrides },
          sendNotification,
          env,
          now: () => time,
          log,
        });
        worker.start();
        try {
          await vi.waitFor(check);
        } finally {
          await worker.stop();
        }
      }

      try {
        await runUntil(async () => {
          expect(await latest()).toMatchObject({
            status: "pending", attempts: 1, next_attempt_at: new Date(time + 5_000),
            last_error_code: "NOTIFICATION_HTTP_503",
          });
        });
        time += 5_000;
        inFlightReplay = true;
        await runUntil(async () => {
          expect(await latest()).toMatchObject({
            status: "pending", attempts: 1, next_attempt_at: new Date(time + 2_000),
          });
        });
        expect(provider).toHaveBeenCalledTimes(1);
        time += 2_000;
        inFlightReplay = false;

        await runUntil(() => expect(log.error).toHaveBeenCalledTimes(1), {
          finish: async () => { throw new Error("result write interrupted"); },
        });
        expect(await latest()).toMatchObject({ status: "processing", attempts: 2 });
        expect(await jobs().first()).toMatchObject({ status: "sent", attempts: 2, data: {} });
        await repository.recover();
        expect(await latest()).toMatchObject({
          status: "pending", attempts: 2, payload: event.payload, dedup_key: event.dedup_key,
        });
        await runUntil(async () => {
          expect(await latest()).toMatchObject({ status: "sent", attempts: 3, last_error_code: null });
        });
        expect((await latest()).payload).not.toHaveProperty("envelope");
        expect(provider).toHaveBeenCalledTimes(2);
        expect(provider.mock.calls[0][1]).toBe(provider.mock.calls[1][1]);
        expect(fetchImpl).toHaveBeenCalledTimes(4);
        const bodies = fetchImpl.mock.calls.map(([, options]) => {
          expect(options.headers["Idempotency-Key"]).toBe(event.id);
          return JSON.parse(options.body);
        });
        expect(bodies.every((body) => JSON.stringify(body) === JSON.stringify(bodies[0]))).toBe(true);
        expect(new URL(bodies[0].data.actionUrl).searchParams.get("token")).toBe(actionToken);
        expect(JSON.stringify(log)).not.toContain(actionToken);
      } finally {
        try {
          await jobs().del();
        } finally {
          await notificationDb.destroy();
        }
      }
    }, { precreate: template === "reset_password" });
  });
});

describePg("Auth: real PostgreSQL integration", () => {
    it.each(["wrong-key", "wrong-aad", "wrong-tag"])(
    "W3-N1-AC16: rejects %s without sending email",
    async (scenario) => {
      await withRealDatabase(
        async ({ db, post, email, events, readAction }) => {
          await post("register", {
            email,
            fullName: "Outbox Security Test",
            password: PASSWORD,
          }).expect(202);

          const token = await readAction("verify_email");
          const original = await events().first();

          const workerEnv = { ...env };
          const payload = structuredClone(original.payload);

          if (scenario === "wrong-key") {
            workerEnv.CORE_OUTBOX_KEY =
              randomBytes(32).toString("base64");
          }

          if (scenario === "wrong-aad") {
            payload.envelope = createOutboxCrypto(env)
              .encryptOutboxAction(
                randomUUID(),
                "verify_email",
                `${WEB_ORIGIN}/verify-email?token=${token}`,
              );
          }

          if (scenario === "wrong-tag") {
            const tag = Buffer.from(
              payload.envelope.tag,
              "base64",
            );

            tag[0] ^= 1;
            payload.envelope.tag = tag.toString("base64");
          }

          await events()
            .where({ id: original.id })
            .update({ payload });

          const sendNotification = vi.fn();
          const log = {
            warn: vi.fn(),
            error: vi.fn(),
          };

          const worker = createAuthOutboxWorker({
            repository: createAuthOutboxRepository(db),
            sendNotification,
            env: workerEnv,
            log,
          });

          worker.start();

          try {
            await vi.waitFor(async () => {
              const job = await events()
                .where({ id: original.id })
                .first();

              expect(job.status).toBe("failed");
              expect(job.last_error_code)
                .toBe("AUTH_OUTBOX_INVALID_PAYLOAD");

              expect(job.payload)
                .not.toHaveProperty("envelope");
            }, { timeout: 5000 });

            expect(sendNotification).not.toHaveBeenCalled();

            const logs = JSON.stringify([
              log.warn.mock.calls,
              log.error.mock.calls,
            ]);

            expect(logs).not.toContain(token);
            expect(logs).not.toContain(env.CORE_OUTBOX_KEY);
            expect(logs).not.toContain(workerEnv.CORE_OUTBOX_KEY);
          } finally {
            await worker.stop();
          }
        },
        { precreate: false },
      );
    },
    10000,
  );
  it("keeps a job pending after a token query error and sends it without restarting", async () => {
    await withRealDatabase(async ({ db, post, email, events }) => {
      await post("register", { email, fullName: "Outbox Customer", password: PASSWORD }).expect(202);
      const original = await events().first();
      const latest = () => events().where({ id: original.id }).first();
      const repository = createAuthOutboxRepository(db);
      const resumeLookup = Promise.withResolvers();
      const hasActiveEmailToken = vi.fn(async (...args) => {
        await resumeLookup.promise;
        return repository.hasActiveEmailToken(...args);
      }).mockImplementationOnce((_id, _purpose, trx) => trx.raw("SELECT 1 / 0"));
      const sendNotification = vi.fn(async () => ({ status: "sent" }));
      const log = { warn: vi.fn(), error: vi.fn() };
      const worker = createAuthOutboxWorker({
        repository: { ...repository, hasActiveEmailToken },
        sendNotification,
        env,
        log,
      });

      worker.start();
      try {
        await vi.waitFor(() => expect(log.error).toHaveBeenCalledTimes(1));
        expect(await latest()).toMatchObject({
          status: "pending", attempts: 0, next_attempt_at: original.next_attempt_at,
          payload: original.payload,
        });
        expect(sendNotification).not.toHaveBeenCalled();
        resumeLookup.resolve();
        await vi.waitFor(async () => {
          expect(await latest()).toMatchObject({ status: "sent", attempts: 1 });
        }, { timeout: 3_000 });
        expect(sendNotification).toHaveBeenCalledTimes(1);
      } finally {
        resumeLookup.resolve();
        await worker.stop();
      }
    }, { precreate: false });
  });

  it("serializes a resend with an in-flight Auth outbox attempt", async () => {
    await withRealDatabase(async ({ db, post, email, events, tokens, service }) => {
      await post("register", { email, fullName: "Outbox Customer", password: PASSWORD }).expect(202);
      const original = await events().first();
      const token = () => tokens().where({ id: original.payload.emailTokenId }).first();
      const repository = createAuthOutboxRepository(db);
      const checked = Promise.withResolvers();
      const continueDelivery = Promise.withResolvers();
      const sending = Promise.withResolvers();
      const providerAccepted = Promise.withResolvers();
      const worker = createAuthOutboxWorker({
        repository: {
          ...repository,
          async hasActiveEmailToken(...args) {
            const active = await repository.hasActiveEmailToken(...args);
            checked.resolve();
            await continueDelivery.promise;
            return active;
          },
        },
        async sendNotification(id) {
          if (id === original.id) {
            sending.resolve();
            await providerAccepted.promise;
          }
          return { status: "sent" };
        },
        env,
        log: { warn: vi.fn(), error: vi.fn() },
      });

      worker.start();
      let resend;
      try {
        await checked.promise;
        resend = service.requestEmailVerification({ email });
        const earlyResult = await Promise.race([
          resend.then(() => "resend"),
          new Promise((resolve) => setTimeout(resolve, 100, "still waiting")),
        ]);
        expect(earlyResult).toBe("still waiting");
        continueDelivery.resolve();
        await sending.promise;
        expect((await token()).used_at).toBeNull();

        providerAccepted.resolve();
        await expect(resend).resolves.toEqual({ accepted: true });
        expect((await token()).used_at).toBeInstanceOf(Date);
        await vi.waitFor(async () => {
          expect(await events().where({ id: original.id }).first()).toMatchObject({ status: "sent" });
        });
      } finally {
        continueDelivery.resolve();
        providerAccepted.resolve();
        await worker.stop();
        await resend;
      }
    }, { precreate: false });
  });

  it.each([
    ["verify_email", "register", "email-verification-requests"],
    ["reset_password", "password-reset-requests", "password-reset-requests"],
  ])("skips a superseded %s job and sends only the replacement", async (template, first, resend) => {
    await withRealDatabase(async ({ db, post, email, events, tokens, readAction }) => {
      await post(first, template === "verify_email"
        ? { email, fullName: "Outbox Customer", password: PASSWORD }
        : { email }).expect(202);
      const original = await events().first();
      await events().where({ id: original.id }).update({ attempts: 1 });

      await post(resend, { email }).expect(202);
      const replacement = await events().whereNot({ id: original.id }).first();
      const replacementToken = await readAction(template);
      expect(await tokens().where({ id: original.payload.emailTokenId }).first())
        .toMatchObject({ used_at: expect.any(Date) });

      const sendNotification = vi.fn(async () => ({ status: "sent" }));
      const worker = createAuthOutboxWorker({
        repository: createAuthOutboxRepository(db),
        sendNotification,
        env,
        log: { warn: vi.fn(), error: vi.fn() },
      });
      worker.start();
      try {
        await vi.waitFor(async () => {
          const skipped = await events().where({ id: original.id }).first();
          expect(skipped).toMatchObject({
            status: "failed", last_error_code: "AUTH_OUTBOX_TOKEN_INACTIVE",
          });
          expect(skipped.payload).not.toHaveProperty("envelope");
          expect(await events().where({ id: replacement.id }).first()).toMatchObject({ status: "sent" });
        });
        expect(sendNotification).toHaveBeenCalledExactlyOnceWith(
          replacement.id,
          {
            template,
            recipient: email,
            data: {
              actionUrl: new URL(
                (template === "verify_email" ? "/verify-email" : "/reset-password") + "?token=" + replacementToken,
                WEB_ORIGIN,
              ).href,
            },
          },
          expect.any(AbortSignal),
        );
      } finally {
        await worker.stop();
      }
    }, { precreate: template === "reset_password" });
  });

  it("fails expired, exhausted and corrupt Auth jobs without claiming Booking work", async () => {
    await withRealDatabase(async ({ db, post, email, events }) => {
      await post("register", { email, fullName: "Outbox Customer", password: PASSWORD }).expect(202);
      const original = await events().first();
      const time = Math.max(Date.now(), original.next_attempt_at.getTime());
      const outbox = () => db.withSchema("cinema_core").table("outbox_events");
      const cases = [
        [{ expiresAt: new Date(time).toISOString() }, {}, "AUTH_OUTBOX_EXPIRED"],
        [{}, { created_at: new Date(time - 23 * 60 * 60 * 1000) }, "AUTH_OUTBOX_REPLAY_EXPIRED"],
        [{}, { attempts: 4 }, "AUTH_OUTBOX_RETRY_EXHAUSTED"],
        [{ envelope: { ...original.payload.envelope, tag: "invalid" } }, {}, "AUTH_OUTBOX_INVALID_PAYLOAD"],
      ];
      const terminal = cases.map(([payload, columns, code]) => ({
        row: {
          ...original,
          id: randomUUID(),
          dedup_key: randomUUID(),
          status: "processing",
          payload: { ...original.payload, ...payload },
          ...columns,
        },
        code,
      }));
      const ticketId = randomUUID();
      const repository = createAuthOutboxRepository(db);
      const sendNotification = vi.fn();
      const worker = createAuthOutboxWorker({
        repository, sendNotification, env,
        now: () => time,
        log: { warn: vi.fn(), error: vi.fn() },
      });

      try {
        await outbox().where({ id: original.id }).del();
        await outbox().insert([
          ...terminal.map(({ row }) => row),
          {
            id: ticketId, kind: "notification.send", dedup_key: randomUUID(), status: "processing",
            payload: { template: "ticket_issued" },
          },
        ]);
        await repository.recover();
        worker.start();
        await vi.waitFor(async () => {
          for (const { row, code } of terminal) {
            const job = await outbox().where({ id: row.id }).first();
            expect(job).toMatchObject({ status: "failed", last_error_code: code });
            expect(job.payload).not.toHaveProperty("envelope");
          }
        });
        expect(await outbox().where({ id: ticketId }).first()).toMatchObject({ status: "processing" });
        expect(sendNotification).not.toHaveBeenCalled();
      } finally {
        await worker.stop();
        await outbox().where({ id: ticketId }).del();
      }
    }, { precreate: false });
  });

  it("registers once, supersedes the first link and verifies the replacement once", async () => {
    await withRealDatabase(async ({ post, login, email, users, events, readAction }) => {
      const input = { fullName: "Customer", email: ` ${email.toUpperCase()} `, password: PASSWORD };
      const accepted = await post("register", input).expect(202);
      expect(accepted.body.data).toEqual({ accepted: true });
      const customer = await users().where({ email }).first();
      expect(customer.role).toBe("customer");
      expect(customer.email_verified_at).toBeNull();
      expect(await bcrypt.compare(PASSWORD, customer.password_hash)).toBe(true);
      const first = await readAction("verify_email");
      expect(accepted.text).not.toContain(first);

      const duplicate = await post("register", { ...input, password: "OtherPass-123!" }).expect(202);
      expect(duplicate.body.data).toEqual(accepted.body.data);
      expect(await users().where({ email }).first()).toEqual(customer);
      await post("password-reset-requests", { email }).expect(202);
      expect(await events()).toHaveLength(1);
      expectAuthError(await post("login", { email, password: PASSWORD }), 403, "ACCOUNT_NOT_ACTIVE");

      await post("email-verification-requests", { email }).expect(202);
      const next = await readAction("verify_email");
      expect(next).not.toBe(first);
      expectAuthError(await post("email-verifications", { token: first }), 409, "TOKEN_INVALID_OR_EXPIRED");
      expectAuthError(await post("password-resets", { token: next, newPassword: PASSWORD }),
        409, "TOKEN_INVALID_OR_EXPIRED");

      const results = await Promise.all([
        post("email-verifications", { token: next }),
        post("email-verifications", { token: next }),
      ]);
      expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
      expect(results.find((r) => r.status === 200).body.data).toEqual({ verified: true });
      await login();
      await post("email-verification-requests", { email }).expect(202);
      expect(await events()).toHaveLength(2);
    }, { precreate: false });
  }, 20_000);

  it("rolls back registration when the outbox insert fails", async () => {
    await withRealDatabase(async ({ post, email, users, repository, events }) => {
      repository.insertOutboxEvent = async () => { throw new Error("Outbox write failed"); };
      await post("register", { email, password: PASSWORD, fullName: "Test" }).expect(500);
      expect(await users().where({ email })).toHaveLength(0);
      expect(await events()).toHaveLength(0);
    }, { precreate: false });
  }, 20_000);

  it("rejects unknown and expired verify tokens without verifying the account", async () => {
    await withRealDatabase(async ({ post, users, userId, email, tokens, readAction }) => {
      await users().where({ id: userId }).update({ email_verified_at: null });
      await post("email-verification-requests", { email }).expect(202);
      const expired = await readAction("verify_email");
      await tokens().update({ expires_at: new Date(0) });
      for (const token of [expired, randomBytes(32).toString("base64url")]) {
        expectAuthError(await post("email-verifications", { token }), 409, "TOKEN_INVALID_OR_EXPIRED");
      }
      expect((await users().where({ id: userId }).first()).email_verified_at).toBeNull();
    });
  }, 20_000);

  it("rolls back password, token consumption and session changes on a failed reset", async () => {
    await withRealDatabase(async ({ post, email, login, users, repository, tokens, sessions, userId, readAction }) => {
      await login();
      await post("password-reset-requests", { email }).expect(202);
      const token = await readAction("reset_password");
      const before = await users().where({ id: userId }).first();
      const revoke = repository.revokeAllRefreshSessions;
      repository.revokeAllRefreshSessions = async (...args) => {
        await revoke(...args);
        throw new Error("Simulated transaction failure");
      };
      await post("password-resets", { token, newPassword: "Replacement-123!" }).expect(500);
      expect(await users().where({ id: userId }).first()).toEqual(before);
      expect(await tokens().whereNull("used_at")).toHaveLength(1);
      expect(await sessions().where({ user_id: userId }).whereNull("revoked_at")).toHaveLength(1);
    });
  }, 20_000);

  it("does not leave an active session when a refresh races a reset", async () => {
    await withRealDatabase(async ({ app, post, login, sessions, userId, email, readAction }) => {
      const { cookie } = await login();
      await post("password-reset-requests", { email }).expect(202);
      const token = await readAction("reset_password");
      const [reset, rotation] = await Promise.all([
        post("password-resets", { token, newPassword: "Replacement-123!" }),
        refresh(app, cookie),
      ]);
      expect(reset.status).toBe(200);
      expect([200, 401]).toContain(rotation.status);
      expect(await sessions().where({ user_id: userId }).whereNull("revoked_at")).toHaveLength(0);
      if (rotation.status === 200) {
        await refresh(app, cookiePair(rotation)).expect(401);
        await getMe(app, rotation.body.data.accessToken).expect(401);
      }
    });
  }, 20_000);

  it("resets once, revokes all families and invalidates previously issued JWTs", async () => {
    await withRealDatabase(async ({
      post, app, email, users, sessions, tokens, login, userId, readAction,
    }) => {
      const first = await login();
      const second = await login();
      const newPassword = "Replacement-123!";
      const accepted = await post("password-reset-requests", { email }).expect(202);
      expect(accepted.body.data).toEqual({ accepted: true });
      const old = await readAction("reset_password");
      await post("password-reset-requests", { email }).expect(202);
      const token = await readAction("reset_password");
      expectAuthError(await post("password-resets", { token: old, newPassword }),
        409, "TOKEN_INVALID_OR_EXPIRED");
      expectAuthError(await post("email-verifications", { token }), 409, "TOKEN_INVALID_OR_EXPIRED");

      const results = await Promise.all([
        post("password-resets", { token, newPassword }),
        post("password-resets", { token, newPassword }),
      ]);
      expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
      expect(results.find((r) => r.status === 200).body.data).toEqual({ updated: true });
      const user = await users().where({ id: userId }).first();
      expect(user.auth_version).toBe(2);
      expect(await bcrypt.compare(newPassword, user.password_hash)).toBe(true);
      expect(await tokens().whereNull("used_at")).toHaveLength(0);
      expect(await sessions().where({ user_id: userId }).whereNotNull("revoked_at")).toHaveLength(2);
      for (const session of [first, second]) {
        await refresh(app, session.cookie).expect(401);
        await getMe(app, session.response.body.data.accessToken).expect(401);
      }
      await post("login", { email, password: PASSWORD }).expect(401);
      await post("login", { email, password: newPassword }).expect(200);
    });
  }, 20_000);

  it("does not disclose unknown, disabled or non-customer accounts or issue tokens", async () => {
    await withRealDatabase(async ({ post, email, users, tokens, events }) => {
      for (const state of ["unknown", "disabled", "admin"]) {
        const target = state === "unknown" ? `unknown-${email}` : email;
        if (state !== "unknown") {
          await users().where({ email }).update({
            disabled_at: state === "disabled" ? new Date() : null,
            role: state === "admin" ? "admin" : "customer",
          });
        }
        for (const path of ["email-verification-requests", "password-reset-requests"]) {
          const response = await post(path, { email: target }).expect(202);
          expect(response.body.data).toEqual({ accepted: true });
        }
      }
      expect(await tokens()).toHaveLength(0);
      expect(await events()).toHaveLength(0);
    });
  }, 20_000);

  it("rejects expired and disabled reset links without changing account state", async () => {
    await withRealDatabase(async ({ post, email, users, tokens, readAction }) => {
      await post("password-reset-requests", { email }).expect(202);
      const token = await readAction("reset_password");
      const input = { token, newPassword: "Replacement-123!" };
      await users().where({ email }).update({ disabled_at: new Date() });
      expectAuthError(await post("password-resets", input), 409, "TOKEN_INVALID_OR_EXPIRED");
      await users().where({ email }).update({ disabled_at: null });
      await tokens().update({ expires_at: new Date(0) });
      expectAuthError(await post("password-resets", input), 409, "TOKEN_INVALID_OR_EXPIRED");
      const user = await users().where({ email }).first();
      expect(user.auth_version).toBe(1);
      expect(await bcrypt.compare(PASSWORD, user.password_hash)).toBe(true);
    });
  }, 20_000);

  it.each([
    ["wrong password", "wrong-password", false, 401, "INVALID_CREDENTIALS"],
    ["disabled account", PASSWORD, true, 403, "ACCOUNT_NOT_ACTIVE"],
  ])("login rejects %s without creating a session", async (_, password, disabled, status, code) => {
    await withRealDatabase(async ({ app, users, sessions, email, userId }) => {
      if (disabled) {
        await users().where({ id: userId }).update({ disabled_at: new Date() });
      }

      const response = await request(app)
        .post("/api/v1/auth/login")
        .send({ email, password });

      expectAuthError(response, status, code);
      expect(await sessions().where({ user_id: userId })).toHaveLength(0);
    });
  }, 20_000);

  it("GET /me accepts the login JWT and returns only the current public profile", async () => {
    await withRealDatabase(async ({ app, login, users, userId, email }) => {
      const { response } = await login();
      await users().where({ id: userId }).update({ full_name: "Updated Profile" });

      const me = await getMe(app, response.body.data.accessToken);
      expect(me.status).toBe(200);
      expect(me.body.data).toEqual({
        id: userId,
        email,
        fullName: "Updated Profile",
        phone: null,
        role: "customer",
        cinemaId: null,
        emailVerified: true,
        disabled: false,
      });
    });
  }, 20_000);

  it.each(["invalid signature", "expired"])("GET /me rejects a JWT (%s)", async (reason) => {
    await withRealDatabase(async ({ app, userId }) => {
      const now = Math.floor(Date.now() / 1000);
      // Vary just the signature or expiry. All other claims match the test user.
      const token = await new SignJWT({ auth_version: 1 })
        .setProtectedHeader({ alg: "HS256", typ: "JWT" })
        .setSubject(userId)
        .setIssuer(access.issuer)
        .setAudience(access.audience)
        .setIssuedAt(now - 120)
        .setExpirationTime(reason === "expired" ? now - 60 : now + 60)
        .sign(reason === "expired" ? access.key : randomBytes(32));

      expectAuthError(await getMe(app, token), 401, "UNAUTHENTICATED");
    });
  }, 20_000);

  it("PUT /me persists only name and phone, accepts null and keeps the session", async () => {
    await withRealDatabase(async ({ app, login, users, userId, email }) => {
      const { response, cookie } = await login();
      const accessToken = response.body.data.accessToken;
      const before = await users().where({ id: userId }).first();
      const profile = { fullName: "  Nguyễn Linh  ", phone: "+84912345678" };
      const update = (data) => putMe(app, accessToken, "", data);
      for (const input of [
        { fullName: "Missing phone" },
        { ...profile, phone: "123" },
        { ...profile, email: "other@example.test" },
        { ...profile, userId: randomUUID() },
        { ...profile, role: "admin" },
      ]) {
        expectAuthError(await update(input), 422, "VALIDATION_ERROR");
      }
      expect(await users().where({ id: userId }).first()).toEqual(before);

      const updated = await update(profile).expect(200);
      expect(updated.body.data).toEqual({
        id: userId, email, fullName: "Nguyễn Linh", phone: profile.phone,
        role: "customer", cinemaId: null, emailVerified: true, disabled: false,
      });
      expect(updated.headers["set-cookie"]).toBeUndefined();
      expect(await users().where({ id: userId }).first()).toEqual({
        ...before, full_name: "Nguyễn Linh", phone: profile.phone,
      });
      const cleared = await update({ ...profile, phone: null }).expect(200);
      expect(cleared.body.data.phone).toBeNull();
      expect((await getMe(app, accessToken)).body.data).toEqual(cleared.body.data);
      await refresh(app, cookie).expect(200);
    });
  }, 20_000);

  it("PUT /me/password rejects wrong credentials and invalid input without side effects", async () => {
    await withRealDatabase(async ({ app, login, users, userId, sessions, events }) => {
      const { response, cookie } = await login();
      const change = (body) => putMe(app, response.body.data.accessToken, "/password", body);
      const before = await users().where({ id: userId }).first();
      const invalid = await change({ currentPassword: "wrong", newPassword: "Updated-123!" });
      expectAuthError(invalid, 401, "INVALID_CREDENTIALS");
      expect(invalid.text).not.toContain("Updated-123!");
      for (const newPassword of ["short", "á".repeat(37)]) {
        const rejected = await change({ currentPassword: PASSWORD, newPassword });
        expectAuthError(rejected, 422, "VALIDATION_ERROR");
        expect(rejected.text).not.toContain(PASSWORD);
      }
      expect(await users().where({ id: userId }).first()).toEqual(before);
      expect(await events()).toHaveLength(0);
      expect(await sessions().where({ user_id: userId }).whereNull("revoked_at")).toHaveLength(1);
      await refresh(app, cookie).expect(200);
    });
  }, 20_000);

  it("PUT /me/password invalidates JWTs, all refresh families and old reset links", async () => {
    await withRealDatabase(async ({
      app, login, users, userId, email, post, events, readAction, tokens, sessions,
    }) => {
      const first = await login();
      const second = await login();
      const before = await users().where({ id: userId }).first();
      await post("password-reset-requests", { email }).expect(202);
      const token = await readAction("reset_password");
      const newPassword = "Updated-123!";
      const changed = await putMe(app, first.response.body.data.accessToken, "/password", {
        currentPassword: PASSWORD, newPassword,
      }).expect(200);
      expect(changed.body.data).toEqual({ updated: true });
      expectRefreshCookieCleared(changed);
      const after = await users().where({ id: userId }).first();
      expect(after).toEqual({ ...before, password_hash: expect.any(String), auth_version: 2 });
      expect(await bcrypt.compare(newPassword, after.password_hash)).toBe(true);
      for (const secret of [PASSWORD, newPassword, after.password_hash]) {
        expect(changed.text).not.toContain(secret);
      }
      expect(await events()).toHaveLength(1);
      expect(await tokens().whereNull("used_at")).toHaveLength(0);
      expect(await sessions().where({ user_id: userId }).whereNotNull("revoked_at")).toHaveLength(2);
      for (const session of [first, second]) {
        await getMe(app, session.response.body.data.accessToken).expect(401);
        await refresh(app, session.cookie).expect(401);
      }
      expectAuthError(await post("password-resets", { token, newPassword: PASSWORD }),
        409, "TOKEN_INVALID_OR_EXPIRED");
      await post("login", { email, password: PASSWORD }).expect(401);
      await post("login", { email, password: newPassword }).expect(200);
    });
  }, 20_000);

  it("rolls back the entire password change if session revocation fails", async () => {
    await withRealDatabase(async ({ app, login, users, userId, email, post, tokens, repository }) => {
      const { response, cookie } = await login();
      const before = await users().where({ id: userId }).first();
      await post("password-reset-requests", { email }).expect(202);
      const revoke = repository.revokeAllRefreshSessions;
      repository.revokeAllRefreshSessions = async (...args) => {
        await revoke(...args);
        throw new Error("Simulated revocation failure");
      };
      const failed = await putMe(app, response.body.data.accessToken, "/password", {
        currentPassword: PASSWORD, newPassword: "Updated-123!",
      });
      expectAuthError(failed, 500, "INTERNAL_ERROR");
      expect(await users().where({ id: userId }).first()).toEqual(before);
      expect(await tokens().whereNull("used_at")).toHaveLength(1);
      await refresh(app, cookie).expect(200);
    });
  }, 20_000);

  it("keeps all old sessions revoked when a password change races refresh", async () => {
    await withRealDatabase(async ({ app, login, sessions, userId }) => {
      const { response, cookie } = await login();
      const [changed, rotated] = await Promise.all([
        putMe(app, response.body.data.accessToken, "/password", {
          currentPassword: PASSWORD, newPassword: "Updated-123!",
        }),
        refresh(app, cookie),
      ]);
      expect(changed.status).toBe(200);
      expect([200, 401]).toContain(rotated.status);
      expect(await sessions().where({ user_id: userId }).whereNull("revoked_at")).toHaveLength(0);
      if (rotated.status === 200) {
        await getMe(app, rotated.body.data.accessToken).expect(401);
        await refresh(app, cookiePair(rotated)).expect(401);
      }
    });
  }, 20_000);

  it("allows exactly one of a password change and an email reset to commit", async () => {
    await withRealDatabase(async ({ app, login, users, userId, email, post, readAction }) => {
      const { response } = await login();
      await post("password-reset-requests", { email }).expect(202);
      const token = await readAction("reset_password");
      const [changed, reset] = await Promise.all([
        putMe(app, response.body.data.accessToken, "/password", {
          currentPassword: PASSWORD, newPassword: "Updated-123!",
        }),
        post("password-resets", { token, newPassword: "Reset-123!" }),
      ]);
      expect([[200, 409], [401, 200]]).toContainEqual([changed.status, reset.status]);
      const after = await users().where({ id: userId }).first();
      expect(after.auth_version).toBe(2);
      const winner = changed.status === 200 ? "Updated-123!" : "Reset-123!";
      expect(await bcrypt.compare(winner, after.password_hash)).toBe(true);
    });
  }, 20_000);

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

  it("refresh rejects an expired session without using or replacing it", async () => {
    await withRealDatabase(async ({ app, login, sessions, userId, db }) => {
      const { cookie } = await login();
      await sessions().where({ user_id: userId }).update({
        expires_at: db.raw("clock_timestamp() - interval '1 second'"),
      });

      expectAuthError(await refresh(app, cookie), 401, "UNAUTHENTICATED");
      const rows = await sessions().where({ user_id: userId });
      expect(rows).toHaveLength(1);
      expect(rows[0].used_at).toBeNull();
      expect(rows[0].revoked_at).toBeNull();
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

  it.each(["active", "expired"])("replay revokes the entire %s family before returning 401", async (state) => {
    await withRealDatabase(async ({ app, login, sessions, userId, db }) => {
      const { cookie: oldCookie } = await login();
      const rotated = await refresh(app, oldCookie);
      expect(rotated.status).toBe(200);
      const newCookie = cookiePair(rotated);

      if (state === "expired") {
        await sessions().where({ user_id: userId }).update({
          expires_at: db.raw("clock_timestamp() - interval '1 second'"),
        });
      }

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

  it.each([
    ["missing cookie", false, WEB_ORIGIN, 401, "UNAUTHENTICATED"],
    ["wrong Origin", true, "https://attacker.example.test", 403, "FORBIDDEN"],
    ["missing Origin", true, null, 403, "FORBIDDEN"],
  ])("logout rejects %s without revoking the session", async (_, sendCookie, origin, status, code) => {
    await withRealDatabase(async ({ app, login, sessions, userId }) => {
      const { cookie } = await login();
      const response = await logout(app, sendCookie ? cookie : null, origin);
      expectAuthError(response, status, code);

      const rows = await sessions().where({ user_id: userId });
      expect(rows).toHaveLength(1);
      expect(rows[0].used_at).toBeNull();
      expect(rows[0].revoked_at).toBeNull();
      expect((await refresh(app, cookie)).status).toBe(200);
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
      expectRefreshCookieCleared(response);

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
