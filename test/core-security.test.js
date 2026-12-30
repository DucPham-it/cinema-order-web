
import assert from "node:assert/strict";
import { test, vi } from "vitest";
import { Router } from "express";
import request from "supertest";
import { SignJWT } from "jose";
import { readConfig } from "../packages/server/config.js";
import { createApp, send } from "../packages/server/http.js";
import { createCoreRoutes } from "../services/api/src/app.js";
import { createIpLimiter } from "../services/api/src/middleware/http-security.js";
import { OpenApiGeneratorV3 } from "@asteasolutions/zod-to-openapi";

const USER_ID = "11111111-1111-4111-8111-111111111111";
const CINEMA_A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const CINEMA_B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const WEB_ORIGIN = "https://cinema.example.test";
const JWT_SECRET = "test-jwt-secret-with-at-least-32-bytes-long";

const secretEnv = {
  JWT_ACCESS_SECRET: JWT_SECRET,
  JWT_ISSUER: "cinema-core",
  JWT_AUDIENCE: "cinema-web",
  CORE_CREDENTIAL_KEY: Buffer.alloc(32, 1).toString("base64"),
  CORE_OUTBOX_KEY: Buffer.alloc(32, 2).toString("base64"),
  TICKET_SECRET: Buffer.alloc(32, 3).toString("base64"),
};

function actor(role = "manager", changes = {}) {
  return {
    id: USER_ID,
    role,
    cinema_id: ["manager", "staff"].includes(role)
      ? CINEMA_A
      : null,
    auth_version: 1,
    email_verified_at:
      role === "customer" ? new Date() : null,
    disabled_at: null,
    ...changes,
  };
}

function fakeDb(user) {
  const conditions = [];

  return {
    conditions,
    db: {
      withSchema(schema) {
        assert.equal(schema, "cinema_core");

        return {
          from(table) {
            const query = {
              join() {
                return this;
              },
              where(...args) {
                conditions.push({ table, args });
                return this;
              },
              clone() {
                return this;
              },
              async count() {
                return [{ count: "0" }];
              },
              select() {
                return this;
              },
              orderBy() {
                return this;
              },
              limit() {
                return this;
              },
              async offset() {
                return [];
              },
              async first() {
                return table === "users" ? user : null;
              },
            };

            return query;
          },
        };
      },
    },
  };
}

function coreApp(user) {
  const original = Object.fromEntries(
    Object.keys(secretEnv).map((key) => [
      key,
      process.env[key],
    ]),
  );

  Object.assign(process.env, secretEnv);

  try {
    const { db, conditions } = fakeDb(user);

    const routes = createCoreRoutes({
      db,
      config: { webOrigin: WEB_ORIGIN },
    });

    return {
      app: createApp({
        serviceName: "core-test",
        probe: async () => {},
        logLevel: "silent",
        webOrigin: WEB_ORIGIN,
        ...routes,
      }),
      conditions,
      apiRouter: routes.apiRouter,
    };
  } finally {
    for (const [key, value] of Object.entries(original)) {
      if (value === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = value;
      }
    }
  }
}

test("Core returns 404 for the retired movie URL and still serves API documentation", async () => {
  const { app, conditions } = coreApp(null);
  const removed = await request(app).get("/share/movies/11111111-1111-4111-8111-111111111111").expect(404);
  assert.equal(removed.body.error.code, "NOT_FOUND");
  assert.equal(removed.headers.location, undefined);
  assert.deepEqual(conditions, []);

  await request(app).get("/docs/").expect(200).expect(/id="swagger-ui"/);
  const spec = await request(app).get("/openapi.json").expect(200);
  assert.ok(spec.body.paths["/movies/{movieId}"]?.get);
  await request(app).get("/benchmark/ssr/movies/invalid").expect(422).expect("Content-Type", /html/);
});

async function jwt(user, options = {}) {
  const now = Math.floor(Date.now() / 1000);

  return new SignJWT({
    auth_version: options.version ?? user.auth_version,
  })
    .setProtectedHeader({
      alg: "HS256",
      typ: "JWT",
    })
    .setSubject(user.id)
    .setIssuer(options.issuer ?? "cinema-core")
    .setAudience(options.audience ?? "cinema-web")
    .setIssuedAt(now - 10)
    .setExpirationTime(options.exp ?? now + 300)
    .sign(new TextEncoder().encode(JWT_SECRET));
}

async function getShowtimes(app, token) {
  const call = request(app)
    .get("/api/v1/operations/showtimes");

  return token
    ? call.set("Authorization", `Bearer ${token}`)
    : call;
}

test("Core route requires a real JWT (not a mocked req.user)", async () => {
  const user = actor();
  const { app, conditions } = coreApp(user);

  const guest = await getShowtimes(app);

  assert.equal(guest.status, 401);
  assert.equal(
    guest.body.error.code,
    "UNAUTHENTICATED",
  );
  assert.equal(
    guest.headers["x-request-id"],
    guest.body.requestId,
  );

  const authenticated = await getShowtimes(
    app,
    await jwt(user),
  );

  assert.equal(authenticated.status, 200);

  assert.ok(
    conditions.some(
      ({ table, args }) =>
        table === "showtimes as s" &&
        args[0] === "c.id" &&
        args[1] === CINEMA_A,
    ),
  );

  assert.equal(
    authenticated.headers["x-content-type-options"],
    "nosniff",
  );

  assert.equal(
    authenticated.headers["cache-control"],
    "no-store",
  );
});

test("Core enforces Staff cinema scope even when email is unverified", async () => {
  const user = actor("staff", {
    email_verified_at: null,
  });

  const { app, conditions } = coreApp(user);

  const allowed = await getShowtimes(
    app,
    await jwt(user),
  );

  assert.equal(allowed.status, 200);

  assert.ok(
    conditions.some(
      ({ args }) =>
        args[0] === "c.id" &&
        args[1] === CINEMA_A,
    ),
  );

  const blocked = await request(app)
    .get("/api/v1/operations/showtimes")
    .query({ cinemaId: CINEMA_B })
    .set("Authorization", `Bearer ${await jwt(user)}`);

  assert.equal(blocked.status, 403);
});

test("Core rejects a Customer on staff operations", async () => {
  const user = actor("customer");

  const result = await getShowtimes(
    coreApp(user).app,
    await jwt(user),
  );

  assert.equal(result.status, 403);
});

test.each([
  { name: "wrong issuer", options: { issuer: "other-service" } },
  { name: "wrong audience", options: { audience: "other-client" } },
  { name: "expired JWT", options: { exp: Math.floor(Date.now() / 1000) - 1 } },
  { name: "stale auth_version", options: { version: 2 } },
])("Core rejects a token with $name", async ({ options }) => {
  const user = actor();
  const { app } = coreApp(user);
  const res = await getShowtimes(app, await jwt(user, options));
  assert.equal(res.status, 401);
  assert.equal(res.body.error.code, "UNAUTHENTICATED");
});

test("Core denies disabled accounts and unverified Customers", async () => {
  for (const user of [
    actor("manager", {
      disabled_at: new Date(),
    }),
    actor("customer", {
      email_verified_at: null,
    }),
  ]) {
    const res = await getShowtimes(
      coreApp(user).app,
      await jwt(user),
    );

    assert.equal(res.status, 401);
  }
});

test("Core exposes all five customer email operations and validates their strict bodies", async () => {
  const { app } = coreApp(actor());
  const { body } = await request(app).get("/openapi.json").expect(200);
  for (const path of [
    "/auth/register",
    "/auth/email-verifications",
    "/auth/email-verification-requests",
    "/auth/password-reset-requests",
    "/auth/password-resets",
  ]) {
    assert.ok(body.paths[path]?.post?.requestBody);
    const response = await request(app).post("/api/v1" + path)
      .send({ role: "admin" }).expect(422);
    assert.equal(response.body.error.code, "VALIDATION_ERROR");
  }
});

test("Core exposes authenticated profile updates and rejects extra fields", async () => {
  const user = actor();
  const { app } = coreApp(user);
  const { body } = await request(app).get("/openapi.json").expect(200);
  assert.ok(body.paths["/me"].get);
  const token = await jwt(user);
  for (const [path, input] of [
    ["/me", { fullName: "Linh", phone: null, role: "admin" }],
    ["/me/password", { currentPassword: "previous", newPassword: "replacement", userId: USER_ID }],
  ]) {
    assert.ok(body.paths[path].put.requestBody);
    const url = "/api/v1" + path;
    const guest = await request(app).put(url).send(input).expect(401);
    assert.equal(guest.body.error.code, "UNAUTHENTICATED");
    const rejected = await request(app).put(url)
      .set("Authorization", "Bearer " + token).send(input).expect(422);
    assert.equal(rejected.body.error.code, "VALIDATION_ERROR");
    assert.equal(rejected.headers["set-cookie"], undefined);
  }
});

test("Core exposes all four Admin user operations behind the Admin guard", async () => {
  const routes = [
    ["get", "/admin/users"],
    ["post", "/admin/users"],
    ["put", "/admin/users/{userId}/access"],
    ["put", "/admin/users/{userId}/password"],
  ];
  const { app } = coreApp(actor("admin"));
  const { body } = await request(app).get("/openapi.json").expect(200);
  for (const [method, path] of routes) {
    assert.ok(body.paths[path][method].operationId);
    const url = "/api/v1" + path.replace("{userId}", USER_ID);
    const guest = await request(app)[method](url).expect(401);
    assert.equal(guest.body.error.code, "UNAUTHENTICATED");

    for (const role of ["customer", "staff", "manager"]) {
      const user = actor(role);
      const denied = await request(coreApp(user).app)[method](url)
        .set("Authorization", "Bearer " + await jwt(user)).expect(403);
      assert.equal(denied.body.error.code, "FORBIDDEN");
      assert.equal(denied.headers["set-cookie"], undefined);
    }
    const invalid = request(app)[method](url)
      .set("Authorization", "Bearer " + await jwt(actor("admin")));
    if (method === "get") invalid.query({ pageSize: 101 });
    else invalid.send({ unexpected: true });
    const response = await invalid.expect(422);
    assert.equal(response.body.error.code, "VALIDATION_ERROR");
  }
});

test("Core limits password changes by IP before authentication", async () => {
  const { app } = coreApp(actor());
  const attempt = () => request(app).put("/api/v1/me/password").send({});
  for (let i = 0; i < 10; i++) await attempt().expect(401);
  const blocked = await attempt().expect(429);
  assert.equal(blocked.body.error.code, "RATE_LIMITED");
});

test("Refresh rejects a mismatched Origin before reaching its endpoint", async () => {
  const { app } = coreApp(actor());

  const denied = await request(app)
    .post("/api/v1/auth/refresh")
    .set("Origin", "https://attacker.example.test")
    .send({});

  assert.equal(denied.status, 403);

  
const acceptedOrigin = await request(app)
  .post("/api/v1/auth/refresh")
  .set("Origin", WEB_ORIGIN)
  .send({});

// Origin hợp lệ nên request được đi đến Refresh Route.
// Tuy nhiên thiếu refresh cookie nên trả 401.
assert.equal(acceptedOrigin.status, 401);

assert.equal(
  acceptedOrigin.body.error.code,
  "UNAUTHENTICATED",
);

});

test("IP limiter produces 429 without losing security headers or request ID", async () => {
  const router = Router();

  router.get("/ping", (_req, res) =>
    send(res, 200, { ok: true }),
  );

  const app = createApp({
    serviceName: "security-test",
    probe: async () => {},
    logLevel: "silent",
    apiRouter: router,
    beforeApi: [createIpLimiter(60_000, 2)],
  });

  assert.equal(
    (await request(app).get("/api/v1/ping")).status,
    200,
  );

  assert.equal(
    (await request(app).get("/api/v1/ping")).status,
    200,
  );

  const limited = await request(app)
    .get("/api/v1/ping");

  assert.equal(limited.status, 429);

  assert.equal(
    limited.body.error.code,
    "RATE_LIMITED",
  );

  assert.equal(
    limited.headers["x-request-id"],
    limited.body.requestId,
  );

  assert.equal(
    limited.headers["x-content-type-options"],
    "nosniff",
  );
});
test("validates trust proxy hop configuration", () => {
  const settings = {
    portKey: "API_PORT",
    defaultPort: 3000,
    databaseKey: "CORE_DATABASE_URL",
  };

  const env = {
    CORE_DATABASE_URL: "postgresql://user:pass@localhost:5432/test",
  };

  assert.equal(readConfig(settings, env).trustProxyHops, 0);

  assert.equal(
    readConfig(settings, {
      ...env,
      TRUST_PROXY_HOPS: "1",
    }).trustProxyHops,
    1,
  );

  for (const value of ["-1", "abc", "1.5", "true", "6"]) {
    assert.throws(
      () => readConfig(settings, {
        ...env,
        TRUST_PROXY_HOPS: value,
      }),
      /Invalid environment variables: TRUST_PROXY_HOPS/,
    );
  }
});

test("IP limiter isolates client IPs behind a trusted proxy", async () => {
  const router = Router();

  router.get("/ping", (_req, res) =>
    send(res, 200, { ok: true }),
  );

  const app = createApp({
    serviceName: "proxy-security-test",
    probe: async () => {},
    logLevel: "silent",
    trustProxyHops: 1,
    apiRouter: router,
    beforeApi: [createIpLimiter(60_000, 2)],
  });

  const hit = (ip) =>
    request(app)
      .get("/api/v1/ping")
      .set("X-Forwarded-For", ip);

  assert.equal((await hit("198.51.100.10")).status, 200);
  assert.equal((await hit("198.51.100.11")).status, 200);
  assert.equal((await hit("198.51.100.12")).status, 200);

  assert.equal((await hit("198.51.100.10")).status, 200);

  const blocked = await hit("198.51.100.10");

  assert.equal(blocked.status, 429);
  assert.equal(blocked.body.error.code, "RATE_LIMITED");

  // IP khác vẫn còn quota.
  assert.equal((await hit("198.51.100.11")).status, 200);
});

test("Core rejects oversized JSON with 413", async () => {
  const router = Router();

  router.post("/echo", (_req, res) =>
    send(res, 200, { ok: true }),
  );

  const app = createApp({
    serviceName: "security-test",
    probe: async () => {},
    logLevel: "silent",
    apiRouter: router,
  });

  const res = await request(app)
    .post("/api/v1/echo")
    .send({ payload: "x".repeat(110_000) });

  assert.equal(res.status, 413);

  assert.equal(
    res.body.error.code,
    "BODY_TOO_LARGE",
  );
});


test("W3-N1-AC17: Core rejects oversized login body safely", async () => {
  const { app, conditions, apiRouter } = coreApp(null);
  const routerSpy = vi.spyOn(apiRouter, "handle");
  const secret = "SECRET_MUST_NOT_BE_EXPOSED";

  const res = await request(app)
    .post("/api/v1/auth/login")
    .set("Origin", WEB_ORIGIN)
    .send({
      email: "customer@example.com",
      password: secret,
      payload: "x".repeat(110_000),
    });

  // 1. Request vượt giới hạn bị từ chối
  assert.equal(res.status, 413);

  assert.equal(
    res.body.error.code,
    "BODY_TOO_LARGE",
  );

  // 2. Có request ID
  assert.ok(res.headers["x-request-id"]);

  assert.equal(
    res.body.requestId,
    res.headers["x-request-id"],
  );

  // 3. Không trả lại thông tin nhạy cảm
  assert.equal(res.text.includes(secret), false);

  // 4. Không phát sinh truy vấn where trên fake DB
  assert.equal(conditions.length, 0);

  assert.equal(routerSpy.mock.calls.length, 0);

  routerSpy.mockRestore();
});

  test("W3-N1-AC19: Core compression and security headers", async () => {
  const { app, apiRouter } = coreApp(null);

  const payload = {
    items: [{ title: "A".repeat(3000) }],
  };

  const routerSpy = vi
    .spyOn(apiRouter, "handle")
    .mockImplementation((_req, res) => {
      res.status(200).json(payload);
    });

  try {
    // Case 1: Identity
    const identity = await request(app)
      .get("/api/v1/movies")
      .set("Accept-Encoding", "identity");

    assert.equal(identity.status, 200);
    assert.equal(identity.headers["content-encoding"], undefined);

    // Case 2: Gzip
    const gzip = await request(app)
      .get("/api/v1/movies")
      .set("Accept-Encoding", "gzip");

    assert.equal(gzip.status, 200);
    assert.equal(gzip.headers["content-encoding"], "gzip");
    assert.match(gzip.headers.vary, /Accept-Encoding/i);

    // Nội dung sau giải nén phải giống bản gốc
    assert.deepEqual(gzip.body, identity.body);

    // Case 3: Authorization
    const authorized = await request(app)
      .get("/api/v1/movies")
      .set("Accept-Encoding", "gzip")
      .set("Authorization", "Bearer test-token");

    assert.equal(authorized.status, 200);
    assert.equal(authorized.headers["content-encoding"], undefined);

    // Case 4: Cookie
    const cookie = await request(app)
      .get("/api/v1/movies")
      .set("Accept-Encoding", "gzip")
      .set("Cookie", "session=test-cookie");

    assert.equal(cookie.status, 200);
    assert.equal(cookie.headers["content-encoding"], undefined);

    // Case 5: Response dưới 1024 bytes
    const smallPayload = { items: [] };

    routerSpy.mockImplementation((_req, res) => {
      res.status(200).json(smallPayload);
    });

    const small = await request(app)
      .get("/api/v1/movies")
      .set("Accept-Encoding", "gzip");

    assert.equal(small.status, 200);
    assert.equal(small.headers["content-encoding"], undefined);

    // Security và cache headers
    for (const res of [identity, gzip, authorized, cookie, small]) {
      assert.equal(res.headers["cache-control"], "no-store");

      assert.equal(
        res.headers["x-content-type-options"],
        "nosniff",
      );

      assert.equal(
        res.headers["x-frame-options"],
        "SAMEORIGIN",
      );

      assert.equal(
        res.headers["referrer-policy"],
        "no-referrer",
      );

      assert.ok(res.headers["content-security-policy"]);
      assert.ok(res.headers["strict-transport-security"]);
      assert.ok(res.headers["x-request-id"]);

      assert.equal(res.headers["x-powered-by"], undefined);
    }
  } finally {
    routerSpy.mockRestore();
  }
});

test("W3-N1-AC18: Login IP limiter blocks the 11th request", async () => {
  const { app, apiRouter, conditions } = coreApp(null);

  const routerSpy = vi.spyOn(apiRouter, "handle");

  const attempt = () =>
    request(app)
      .post("/api/v1/auth/login")
      .set("Origin", WEB_ORIGIN)
      .send({});

  try {
    for (let i = 0; i < 10; i++) {
      const res = await attempt();
      assert.equal(res.status, 422);
    }

    const before = conditions.length;

    const blocked = await attempt();

    assert.equal(blocked.status, 429);
    assert.equal(blocked.body.error.code, "RATE_LIMITED");
    assert.ok(Number(blocked.headers["retry-after"]) > 0);
    assert.ok(blocked.headers["x-request-id"]);
    assert.equal(blocked.headers["cache-control"], "no-store");
    assert.equal(conditions.length, before);
  } finally {
    routerSpy.mockRestore();
  }
});
