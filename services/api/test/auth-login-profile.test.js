import {
  beforeAll,
  describe,
  it,
  expect,
  vi,
} from "vitest";

import bcrypt from "bcrypt";
import { createHash } from "node:crypto";
import { Router } from "express";
import request from "supertest";

import {
  createApp,
} from "../../../packages/server/http.js";

import {
  createAuthService,
} from "../src/modules/auth/service.js";

import {
  createAuthRouter,
} from "../src/modules/auth/routes.js";

import {
  createUsersService,
} from "../src/modules/users/service.js";

import {
  createUsersRouter,
} from "../src/modules/users/routes.js";

const PASSWORD = "demo-pass-123";
const EMAIL = "customer@example.test";

const CINEMA_ID =
  "00000000-0000-4000-8000-000000000003";

let passwordHash;

beforeAll(async () => {
  // Low cost only for this isolated unit-test fixture.
  passwordHash = await bcrypt.hash(PASSWORD, 4);
});

function fixture(overrides = {}) {
  const time = Date.now();

  const user = {
    id: "00000000-0000-4000-8000-000000000001",
    email: EMAIL,
    password_hash: passwordHash,
    full_name: "Demo User",
    phone: null,
    role: "customer",
    cinema_id: null,
    email_verified_at: new Date(time),
    disabled_at: null,
    auth_version: 1,
    ...overrides,
  };

  const trx = {};

  const repository = {
    transaction: vi.fn((work) => work(trx)),

    findUserByEmail: vi.fn(
      async () => structuredClone(user),
    ),

    lockUserById: vi.fn(
      async () => structuredClone(user),
    ),

    currentTime: vi.fn(
      async () => new Date(time),
    ),

    insertRefreshSession: vi.fn(async () => {}),
    updatePassword: vi.fn(),
    invalidateOpenEmailTokens: vi.fn(),
    revokeAllRefreshSessions: vi.fn(),
  };

  const usersRepository = {
    findById: vi.fn(
      async () => structuredClone(user),
    ),
    updateProfile: vi.fn(async (_trx, _id, { fullName, phone }) => ({
      ...user, full_name: fullName, phone,
    })),
  };

  const actor = {
    id: user.id,
    authVersion: user.auth_version,
    role: user.role,
    cinemaId: user.cinema_id,
  };

  return {
    time,
    user,
    trx,
    repository,
    usersRepository,
    actor,

    authService: createAuthService({
      repository,

      issueAccessToken: vi.fn(
        async () => "fixture-access-token",
      ),
    }),

    usersService: createUsersService({
      repository: usersRepository,
      authRepository: repository,
    }),
  };
}

const login = (f, password = PASSWORD) =>
  f.authService.login({
    email: EMAIL,
    password,
  });

function testApp(f) {
  const router = Router();

  router.use(
    createAuthRouter({
      service: f.authService,
    }),
  );

  router.use(
    createUsersRouter({
      service: f.usersService,

      // Authentication is stubbed ONLY in this route test.
      auth: {
        authenticate(req, _res, next) {
          req.user = f.actor;
          next();
        },
      },
    }),
  );

  return createApp({
    serviceName: "auth-unit-test",
    logLevel: "silent",
    probe: async () => {},
    apiRouter: router,
  });
}

describe("Login business logic with a mocked repository", () => {
  it("stores a hash and a seven-day session, not the raw token", async () => {
    const f = fixture();
    const result = await login(f);

    const [trx, session] =
      f.repository.insertRefreshSession.mock.calls[0];

    expect(trx).toBe(f.trx);

    expect(
      f.repository.lockUserById,
    ).toHaveBeenCalledWith(
      f.trx,
      f.user.id,
    );

    expect(result.data.expiresIn).toBe(900);

    expect(result.data.user)
      .not.toHaveProperty("password_hash");

    expect(result.data.user)
      .not.toHaveProperty("auth_version");

    expect(result.data)
      .not.toHaveProperty("refreshToken");

    expect(result.refreshToken)
      .toMatch(/^[A-Za-z0-9_-]{43}$/);

    expect(session.token_hash).toBe(
      createHash("sha256")
        .update(result.refreshToken)
        .digest("hex"),
    );

    expect(JSON.stringify(session))
      .not.toContain(result.refreshToken);

    expect(
      session.expires_at.getTime() - f.time,
    ).toBe(7 * 24 * 60 * 60 * 1000);

    expect(session.used_at).toBeNull();
    expect(session.revoked_at).toBeNull();
  });

  it("normalizes email using the shared schema", async () => {
    const f = fixture();

    await f.authService.login({
      email: " CUSTOMER@EXAMPLE.TEST ",
      password: PASSWORD,
    });

    expect(
      f.repository.findUserByEmail,
    ).toHaveBeenCalledWith(EMAIL);
  });

  it("rejects unknown email and incorrect password without creating a session", async () => {
    for (const missing of [true, false]) {
      const f = fixture();

      if (missing) {
        f.repository.findUserByEmail
          .mockResolvedValue(undefined);
      }

      await expect(
        login(
          f,
          missing ? PASSWORD : "incorrect-password",
        ),
      ).rejects.toMatchObject({
        status: 401,
        code: "INVALID_CREDENTIALS",
      });

      expect(
        f.repository.insertRefreshSession,
      ).not.toHaveBeenCalled();
    }
  });

  it.each([
    { email_verified_at: null },
    { disabled_at: new Date() },
  ])(
    "rejects an inactive account after correct password verification",
    async (state) => {
      const f = fixture(state);

      await expect(login(f)).rejects.toMatchObject({
        status: 403,
        code: "ACCOUNT_NOT_ACTIVE",
      });

      expect(
        f.repository.insertRefreshSession,
      ).not.toHaveBeenCalled();
    },
  );

  it.each(["staff", "manager"])(
    "allows unverified active %s",
    async (role) => {
      const f = fixture({
        role,
        cinema_id: CINEMA_ID,
        email_verified_at: null,
      });

      const result = await login(f);

      expect(result.data.user.emailVerified).toBe(false);
      expect(result.data.user.cinemaId).toBe(CINEMA_ID);
    },
  );

  it("does not accept a password longer than 72 UTF-8 bytes", async () => {
    const f = fixture();

    await expect(
      login(f, "a".repeat(73)),
    ).rejects.toMatchObject({
      status: 401,
    });

    expect(f.repository.findUserByEmail).not.toHaveBeenCalled();
    expect(
      f.repository.insertRefreshSession,
    ).not.toHaveBeenCalled();
  });

  it.each(["password_hash", "auth_version"])(
    "rechecks changed %s under the lock",
    async (field) => {
      const f = fixture();

      f.repository.lockUserById.mockResolvedValue({
        ...f.user,

        [field]:
          field === "auth_version"
            ? 2
            : "changed-hash",
      });

      await expect(login(f)).rejects.toMatchObject({
        status: 401,
      });

      expect(
        f.repository.insertRefreshSession,
      ).not.toHaveBeenCalled();
    },
  );

  it("does not convert a database failure into invalid credentials", async () => {
    const f = fixture();

    const failure = new Error(
      "Simulated database failure",
    );

    f.repository.insertRefreshSession
      .mockRejectedValue(failure);

    await expect(login(f)).rejects.toBe(failure);
  });
});

describe("Profile logic and HTTP wiring with mocks", () => {
  it.each(["customer", "staff", "manager", "admin"])(
    "allows an active %s to update their own profile and password",
    async (role) => {
      const f = fixture({
        role,
        email_verified_at: role === "customer" ? new Date() : null,
        cinema_id: ["staff", "manager"].includes(role) ? CINEMA_ID : null,
      });
      const app = testApp(f);
      const profile = await request(app).put("/api/v1/me")
        .send({ fullName: "  Nguyễn Linh  ", phone: null }).expect(200);
      expect(profile.body.data).toMatchObject({
        id: f.actor.id, role, cinemaId: f.actor.cinemaId, fullName: "Nguyễn Linh", phone: null,
      });
      expect(f.usersRepository.updateProfile).toHaveBeenCalledWith(
        f.trx, f.actor.id, { fullName: "Nguyễn Linh", phone: null },
      );
      expect(profile.headers["set-cookie"]).toBeUndefined();

      const newPassword = "á".repeat(36);
      const response = await request(app).put("/api/v1/me/password")
        .send({ currentPassword: PASSWORD, newPassword }).expect(200);
      expect(response.body.data).toEqual({ updated: true });
      const [trx, id, hash] = f.repository.updatePassword.mock.calls[0];
      expect(trx).toBe(f.trx);
      expect(id).toBe(f.actor.id);
      expect(await bcrypt.compare(newPassword, hash)).toBe(true);
      expect(f.repository.invalidateOpenEmailTokens).toHaveBeenCalledWith(
        f.trx, id, "reset_password", new Date(f.time),
      );
      expect(f.repository.revokeAllRefreshSessions).toHaveBeenCalledWith(
        f.trx, id, new Date(f.time),
      );
    },
  );

  it.each([
    { auth_version: 2 },
    { disabled_at: new Date() },
    { email_verified_at: null },
    { role: "admin" },
    { cinema_id: CINEMA_ID },
  ])("rechecks the locked account before either PUT (%o)", async (changes) => {
    const f = fixture();
    f.repository.lockUserById.mockResolvedValue({ ...f.user, ...changes });
    const app = testApp(f);
    for (const [path, body] of [
      ["/me", { fullName: "User", phone: null }],
      ["/me/password", { currentPassword: PASSWORD, newPassword: "Updated-123!" }],
    ]) {
      const response = await request(app).put("/api/v1" + path).send(body).expect(401);
      expect(response.body.error.code).toBe("UNAUTHENTICATED");
      expect(response.headers["set-cookie"]).toBeUndefined();
    }
    expect(f.usersRepository.updateProfile).not.toHaveBeenCalled();
    expect(f.repository.updatePassword).not.toHaveBeenCalled();
  });

  it("rejects a current password that only matches after bcrypt truncation", async () => {
    const prefix = "a".repeat(72);
    const f = fixture({ password_hash: await bcrypt.hash(prefix, 4) });
    const response = await request(testApp(f)).put("/api/v1/me/password")
      .send({ currentPassword: prefix + "x", newPassword: "Updated-123!" }).expect(401);
    expect(response.body.error.code).toBe("INVALID_CREDENTIALS");
    expect(response.headers["set-cookie"]).toBeUndefined();
    expect(f.repository.updatePassword).not.toHaveBeenCalled();
  });

  it("limits password attempts per authenticated user", async () => {
    const f = fixture();
    const app = testApp(f);
    const attempt = () => request(app).put("/api/v1/me/password").send({});
    for (let i = 0; i < 10; i++) await attempt().expect(422);
    const blocked = await attempt().expect(429);
    expect(blocked.body.error.code).toBe("RATE_LIMITED");
    f.actor = { ...f.actor, id: "00000000-0000-4000-8000-000000000002" };
    await attempt().expect(422);
    expect(f.repository.transaction).not.toHaveBeenCalled();
  });

  it("returns only the current user's public DTO", async () => {
    const f = fixture();

    const result =
      await f.usersService.getMe(f.actor);

    expect(
      f.usersRepository.findById,
    ).toHaveBeenCalledWith(f.user.id);

    expect(Object.keys(result).sort()).toEqual(
      [
        "cinemaId",
        "disabled",
        "email",
        "emailVerified",
        "fullName",
        "id",
        "phone",
        "role",
      ].sort(),
    );
  });

  it("rejects a session invalidated after authentication", async () => {
    const f = fixture();

    f.usersRepository.findById.mockResolvedValue({
      ...f.user,
      auth_version: 2,
    });

    await expect(
      f.usersService.getMe(f.actor),
    ).rejects.toMatchObject({
      status: 401,
    });
  });

  it("sets a secure cookie but never includes the refresh token in JSON", async () => {
    const f = fixture();

    const response = await request(testApp(f))
      .post("/api/v1/auth/login")
      .send({
        email: EMAIL,
        password: PASSWORD,
      });

    expect(response.status).toBe(200);

    const cookie =
      response.headers["set-cookie"][0];

    for (const flag of [
      "refresh_token=",
      "Path=/api/v1/auth",
      "HttpOnly",
      "Secure",
      "SameSite=Strict",
    ]) {
      expect(cookie).toContain(flag);
    }

    const rawToken = cookie
      .split(";")[0]
      .split("=")[1];

    expect(response.text).not.toContain(rawToken);

    expect(response.body.data)
      .not.toHaveProperty("refreshToken");
  });

  it("returns 422 for extra login fields", async () => {
    const f = fixture();

    const response = await request(testApp(f))
      .post("/api/v1/auth/login")
      .send({
        email: EMAIL,
        password: PASSWORD,
        role: "admin",
      });

    expect(response.status).toBe(422);

    expect(
      f.repository.insertRefreshSession,
    ).not.toHaveBeenCalled();
  });

  it("mounts GET /me with the supplied authentication middleware", async () => {
    const f = fixture();

    const response = await request(testApp(f))
      .get("/api/v1/me");

    expect(response.status).toBe(200);
    expect(response.body.data.id).toBe(f.user.id);

    expect(response.body.data)
      .not.toHaveProperty("password_hash");
  });
});
