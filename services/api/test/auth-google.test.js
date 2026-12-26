import { describe, it, expect, vi } from "vitest";
import { createHash } from "node:crypto";
import request from "supertest";
import cookieParser from "cookie-parser";

import {
  AppError,
  createApp,
} from "../../../packages/server/http.js";

import {
  createAuthService,
} from "../src/modules/auth/service.js";

import {
  createAuthRouter,
} from "../src/modules/auth/routes.js";

// ======================================================
// 1. Constants
// ======================================================

const USER_ID = "00000000-0000-4000-8000-000000000001";

const CREDENTIAL = "mock-google-id-token";

const CHALLENGE_TOKEN = "A".repeat(43);

const COOKIE_NAME = "__Host-google_login_challenge";

function hashChallenge(token) {
  return createHash("sha256")
    .update(token, "utf8")
    .digest("hex");
}

const NONCE = hashChallenge(CHALLENGE_TOKEN);

const IDENTITY = {
  googleSub: "google-user-123",
  email: "customer@gmail.com",
  fullName: "Google Customer",
  nonce: NONCE,
};

// ======================================================
// 2. Test fixtures
// ======================================================

function existingCustomer(overrides = {}) {
  return {
    id: USER_ID,
    email: IDENTITY.email,
    google_sub: IDENTITY.googleSub,
    password_hash: "existing-password-hash",
    full_name: IDENTITY.fullName,
    phone: null,
    role: "customer",
    cinema_id: null,
    email_verified_at: new Date(),
    disabled_at: null,
    auth_version: 1,
    ...overrides,
  };
}

function fixture({
  existingUser = null,
  emailUser = null,
  enabled = true,
} = {}) {
  const now = new Date();
  const trx = {};

  let savedUser = existingUser;

  // Mô phỏng những challenge chưa sử dụng.
  const challenges = new Set([NONCE]);

  const repository = {
    transaction: vi.fn(async (work) => work(trx)),

    currentTime: vi.fn(async () => now),

    lockUserByGoogleSub: vi.fn(
      async (_trx, googleSub) =>
        savedUser?.google_sub === googleSub
          ? savedUser
          : null,
    ),

    lockUserByEmail: vi.fn(
      async (_trx, email) =>
        emailUser?.email === email
          ? emailUser
          : null,
    ),

    lockUserById: vi.fn(
      async (_trx, id) =>
        savedUser?.id === id
          ? savedUser
          : null,
    ),

    insertGoogleCustomer: vi.fn(
      async (_trx, user) => {
        if (
          savedUser?.google_sub === user.google_sub ||
          savedUser?.email === user.email ||
          emailUser?.email === user.email
        ) {
          return undefined;
        }

        savedUser = {
          id: USER_ID,
          phone: null,
          ...user,
        };

        return { id: USER_ID };
      },
    ),

    insertRefreshSession: vi.fn(async () => {}),

    // Google Login Challenge

    deleteExpiredGoogleChallenges: vi.fn(
      async () => 0,
    ),

    insertGoogleChallenge: vi.fn(
      async (_trx, nonce) => {
        challenges.add(nonce);
      },
    ),

    consumeGoogleChallenge: vi.fn(
      async (_trx, nonce) => {
        return challenges.delete(nonce) ? 1 : 0;
      },
    ),
  };

  const verifyGoogleToken = vi.fn(
    async () => IDENTITY,
  );

  const issueAccessToken = vi.fn(
    async () => "fixture-access-token",
  );

  const service = createAuthService({
    repository,
    issueAccessToken,

    verifyGoogleToken: enabled
      ? verifyGoogleToken
      : null,
  });

  return {
    now,
    trx,
    repository,
    service,
    verifyGoogleToken,
    issueAccessToken,
    challenges,

    getUser: () => savedUser,

    setUser: (user) => {
      savedUser = user;
    },
  };
}

function login(f) {
  return f.service.loginWithGoogle(
    {
      credential: CREDENTIAL,
    },
    CHALLENGE_TOKEN,
  );
}

function testApp(f) {
  return createApp({
    serviceName: "auth-google-test",
    logLevel: "silent",
    probe: async () => {},

    beforeApi: [
      cookieParser(),
    ],

    apiRouter: createAuthRouter({
      service: f.service,
    }),
  });
}

// ======================================================
// 3. Google Login business logic
// ======================================================

describe("Google Login", () => {

  it("creates a verified customer on first login", async () => {
    const f = fixture();

    const result = await login(f);

    const user = f.getUser();

    expect(user.google_sub).toBe(IDENTITY.googleSub);
    expect(user.email).toBe(IDENTITY.email);
    expect(user.role).toBe("customer");
    expect(user.cinema_id).toBeNull();
    expect(user.email_verified_at).not.toBeNull();
    expect(user.password_hash).toMatch(/^\$2[aby]\$/);

    expect(result.data.user.emailVerified).toBe(true);
    expect(result.data.user.role).toBe("customer");

    expect(
      f.repository.insertGoogleCustomer,
    ).toHaveBeenCalledTimes(1);

    expect(
      f.repository.insertRefreshSession,
    ).toHaveBeenCalledTimes(1);

    expect(
      f.repository.consumeGoogleChallenge,
    ).toHaveBeenCalledWith(
      f.trx,
      NONCE,
    );
  });

  it("reuses the existing customer on subsequent login", async () => {
    const f = fixture({
      existingUser: existingCustomer(),
    });

    const result = await login(f);

    expect(result.data.user.id).toBe(USER_ID);

    expect(
      f.repository.insertGoogleCustomer,
    ).not.toHaveBeenCalled();

    expect(
      f.repository.insertRefreshSession,
    ).toHaveBeenCalledTimes(1);
  });

  it("rejects invalid Google credentials", async () => {
    const f = fixture();

    f.verifyGoogleToken.mockRejectedValue(
      new AppError(
        401,
        "INVALID_CREDENTIALS",
        "Invalid Google credential",
      ),
    );

    await expect(login(f)).rejects.toMatchObject({
      status: 401,
      code: "INVALID_CREDENTIALS",
    });

    expect(
      f.repository.insertRefreshSession,
    ).not.toHaveBeenCalled();

    expect(
      f.repository.insertGoogleCustomer,
    ).not.toHaveBeenCalled();

    expect(
      f.repository.consumeGoogleChallenge,
    ).not.toHaveBeenCalled();
  });

  it("does not automatically link an existing email", async () => {
    const f = fixture({
      emailUser: existingCustomer({
        google_sub: null,
      }),
    });

    await expect(login(f)).rejects.toMatchObject({
      status: 409,
      code: "EMAIL_ALREADY_EXISTS",
    });

    expect(
      f.repository.insertRefreshSession,
    ).not.toHaveBeenCalled();
  });

  it.each(["staff", "manager", "admin"])(
    "rejects Google login for %s",
    async (role) => {
      const f = fixture({
        emailUser: existingCustomer({
          role,
          google_sub: null,
        }),
      });

      await expect(login(f)).rejects.toMatchObject({
        status: 403,
      });

      expect(
        f.repository.insertRefreshSession,
      ).not.toHaveBeenCalled();
    },
  );

  it("rejects a disabled Google customer", async () => {
    const f = fixture({
      existingUser: existingCustomer({
        disabled_at: new Date(),
      }),
    });

    await expect(login(f)).rejects.toMatchObject({
      status: 403,
      code: "ACCOUNT_NOT_ACTIVE",
    });

    expect(
      f.repository.insertRefreshSession,
    ).not.toHaveBeenCalled();
  });

  it("rejects login when Google login is disabled", async () => {
    const f = fixture({
      enabled: false,
    });

    await expect(login(f)).rejects.toMatchObject({
      status: 403,
      code: "FORBIDDEN",
    });

    expect(
      f.verifyGoogleToken,
    ).not.toHaveBeenCalled();
  });

  it("handles a concurrent Google account insert conflict", async () => {
    const f = fixture();

    // Mô phỏng request khác vừa tạo tài khoản.
    f.repository.insertGoogleCustomer
      .mockImplementationOnce(
        async (_trx, user) => {
          f.setUser({
            id: USER_ID,
            phone: null,
            ...user,
          });

          return undefined;
        },
      );

    const result = await login(f);

    expect(result.data.user.id).toBe(USER_ID);

    expect(
      f.repository.insertRefreshSession,
    ).toHaveBeenCalledTimes(1);
  });

  it("uses the standard access and refresh token policy", async () => {
    const f = fixture({
      existingUser: existingCustomer(),
    });

    const result = await login(f);

    const [, session] =
      f.repository.insertRefreshSession.mock.calls[0];

    expect(result.data.expiresIn).toBe(900);

    expect(session.token_hash).toBe(
      createHash("sha256")
        .update(result.refreshToken)
        .digest("hex"),
    );

    expect(
      session.expires_at.getTime() - f.now.getTime(),
    ).toBe(7 * 24 * 60 * 60 * 1000);

    expect(result.data)
      .not.toHaveProperty("refreshToken");

    expect(result.data.user)
      .not.toHaveProperty("password_hash");

    expect(result.data.user)
      .not.toHaveProperty("google_sub");
  });
});

// ======================================================
// 4. Google Login Challenge and replay protection
// ======================================================

describe("Google Login Challenge", () => {

  it("creates a challenge and stores only its hash", async () => {
    const f = fixture();

    const result =
      await f.service.createGoogleChallenge();

    expect(result.challengeToken)
      .toMatch(/^[A-Za-z0-9_-]{43}$/);

    expect(result.data.nonce)
      .toMatch(/^[a-f0-9]{64}$/);

    expect(result.data.nonce).toBe(
      hashChallenge(result.challengeToken),
    );

    expect(result.data.expiresIn).toBe(300);

    expect(
      f.repository.deleteExpiredGoogleChallenges,
    ).toHaveBeenCalledWith(f.trx);

    expect(
      f.repository.insertGoogleChallenge,
    ).toHaveBeenCalledWith(
      f.trx,
      result.data.nonce,
    );

    expect(result.data)
      .not.toHaveProperty("challengeToken");

    expect(f.challenges.has(result.data.nonce))
      .toBe(true);
  });

  it("creates distinct challenges", async () => {
    const f = fixture();

    const first =
      await f.service.createGoogleChallenge();

    const second =
      await f.service.createGoogleChallenge();

    expect(first.challengeToken)
      .not.toBe(second.challengeToken);

    expect(first.data.nonce)
      .not.toBe(second.data.nonce);
  });

  it("rejects challenge creation when Google login is disabled", async () => {
    const f = fixture({
      enabled: false,
    });

    await expect(
      f.service.createGoogleChallenge(),
    ).rejects.toMatchObject({
      status: 403,
      code: "FORBIDDEN",
    });

    expect(
      f.repository.insertGoogleChallenge,
    ).not.toHaveBeenCalled();
  });

  it("rejects an expired or unavailable challenge", async () => {
    const f = fixture();

    f.repository.consumeGoogleChallenge
      .mockResolvedValue(0);

    await expect(login(f)).rejects.toMatchObject({
      status: 401,
      code: "GOOGLE_CHALLENGE_INVALID",
    });

    expect(
      f.repository.insertRefreshSession,
    ).not.toHaveBeenCalled();

    expect(
      f.repository.insertGoogleCustomer,
    ).not.toHaveBeenCalled();
  });

  it("rejects a mismatched Google nonce", async () => {
    const f = fixture();

    f.verifyGoogleToken.mockResolvedValue({
      ...IDENTITY,
      nonce: "b".repeat(64),
    });

    await expect(login(f)).rejects.toMatchObject({
      status: 401,
      code: "GOOGLE_CHALLENGE_INVALID",
    });

    expect(
      f.repository.consumeGoogleChallenge,
    ).not.toHaveBeenCalled();

    expect(
      f.repository.insertRefreshSession,
    ).not.toHaveBeenCalled();
  });

  it("rejects a missing nonce in Google ID token", async () => {
    const f = fixture();

    f.verifyGoogleToken.mockResolvedValue({
      ...IDENTITY,
      nonce: undefined,
    });

    await expect(login(f)).rejects.toMatchObject({
      status: 401,
      code: "GOOGLE_CHALLENGE_INVALID",
    });

    expect(
      f.repository.insertRefreshSession,
    ).not.toHaveBeenCalled();
  });

  it("rejects a missing challenge cookie", async () => {
    const f = fixture();

    await expect(
      f.service.loginWithGoogle({
        credential: CREDENTIAL,
      }),
    ).rejects.toMatchObject({
      status: 401,
      code: "GOOGLE_CHALLENGE_INVALID",
    });

    expect(
      f.verifyGoogleToken,
    ).not.toHaveBeenCalled();

    expect(
      f.repository.insertRefreshSession,
    ).not.toHaveBeenCalled();
  });

  it("rejects a malformed challenge cookie", async () => {
    const f = fixture();

    await expect(
      f.service.loginWithGoogle(
        {
          credential: CREDENTIAL,
        },
        "invalid-challenge",
      ),
    ).rejects.toMatchObject({
      status: 401,
      code: "GOOGLE_CHALLENGE_INVALID",
    });

    expect(
      f.verifyGoogleToken,
    ).not.toHaveBeenCalled();

    expect(
      f.repository.insertRefreshSession,
    ).not.toHaveBeenCalled();
  });

  it("rejects replay of a previously consumed challenge", async () => {
    const f = fixture({
      existingUser: existingCustomer(),
    });

    const first = await login(f);

    expect(first.data.user.id).toBe(USER_ID);

    expect(f.challenges.has(NONCE)).toBe(false);

    await expect(login(f)).rejects.toMatchObject({
      status: 401,
      code: "GOOGLE_CHALLENGE_INVALID",
    });

    expect(
      f.repository.insertRefreshSession,
    ).toHaveBeenCalledTimes(1);
  });

  it("does not restore a consumed challenge when session creation fails", async () => {
    const f = fixture({
      existingUser: existingCustomer(),
    });

    f.repository.insertRefreshSession
      .mockRejectedValueOnce(
        new Error("Simulated database failure"),
      );

    await expect(login(f)).rejects.toThrow(
      "Simulated database failure",
    );

    expect(f.challenges.has(NONCE)).toBe(false);

    await expect(login(f)).rejects.toMatchObject({
      status: 401,
      code: "GOOGLE_CHALLENGE_INVALID",
    });
  });
});

// ======================================================
// 5. Google Login HTTP API
// ======================================================

describe("Google Login HTTP API", () => {

  it("creates a challenge and sets a secure HttpOnly cookie", async () => {
    const f = fixture();

    const response = await request(testApp(f))
      .post("/api/v1/auth/google/challenge")
      .send({});

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);

    expect(response.body.data.nonce)
      .toMatch(/^[a-f0-9]{64}$/);

    expect(response.body.data.expiresIn).toBe(300);

    expect(response.body.data)
      .not.toHaveProperty("challengeToken");

    const cookie =
      response.headers["set-cookie"][0];

    expect(cookie).toContain(`${COOKIE_NAME}=`);
    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain("Secure");
    expect(cookie).toContain("SameSite=Strict");
    expect(cookie).toContain("Path=/");
    expect(cookie).toContain("Max-Age=300");

    const token = cookie
      .split(";")[0]
      .slice(COOKIE_NAME.length + 1);

    expect(response.body.data.nonce).toBe(
      hashChallenge(token),
    );
  });

  it("returns access token and sets refresh cookie", async () => {
    const f = fixture();

    const response = await request(testApp(f))
      .post("/api/v1/auth/google")
      .set(
        "Cookie",
        `${COOKIE_NAME}=${CHALLENGE_TOKEN}`,
      )
      .send({
        credential: CREDENTIAL,
      });

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);

    expect(response.body.data.accessToken)
      .toBe("fixture-access-token");

    const cookie =
      response.headers["set-cookie"][0];

    expect(cookie).toContain("refresh_token=");
    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain("Secure");
    expect(cookie).toContain("SameSite=Strict");
    expect(cookie).toContain("Path=/api/v1/auth");

    expect(response.body.data)
      .not.toHaveProperty("refreshToken");
  });

  it("rejects a missing credential", async () => {
    const f = fixture();

    const response = await request(testApp(f))
      .post("/api/v1/auth/google")
      .send({});

    expect(response.status).toBe(422);

    expect(
      f.verifyGoogleToken,
    ).not.toHaveBeenCalled();
  });

  it("rejects Google login without a challenge cookie", async () => {
    const f = fixture();

    const response = await request(testApp(f))
      .post("/api/v1/auth/google")
      .send({
        credential: CREDENTIAL,
      });

    expect(response.status).toBe(401);

    expect(response.body.error.code)
      .toBe("GOOGLE_CHALLENGE_INVALID");

    expect(
      f.repository.insertRefreshSession,
    ).not.toHaveBeenCalled();
  });

  it("completes the challenge and Google login flow", async () => {
    const f = fixture();

    const app = testApp(f);

    const challengeResponse = await request(app)
      .post("/api/v1/auth/google/challenge")
      .send({});

    expect(challengeResponse.status).toBe(200);

    const nonce = challengeResponse.body.data.nonce;

    const cookie =
      challengeResponse.headers["set-cookie"][0]
        .split(";")[0];

    // Mô phỏng Google trả ID token đã chứa nonce.
    f.verifyGoogleToken.mockResolvedValue({
      ...IDENTITY,
      nonce,
    });

    const loginResponse = await request(app)
      .post("/api/v1/auth/google")
      .set("Cookie", cookie)
      .send({
        credential: CREDENTIAL,
      });

    expect(loginResponse.status).toBe(200);

    expect(loginResponse.body.data.user.role)
      .toBe("customer");

    expect(
      f.repository.insertRefreshSession,
    ).toHaveBeenCalledTimes(1);

    expect(f.challenges.has(nonce)).toBe(false);

    // Gửi lại cùng credential và challenge.
    const replayResponse = await request(app)
      .post("/api/v1/auth/google")
      .set("Cookie", cookie)
      .send({
        credential: CREDENTIAL,
      });

    expect(replayResponse.status).toBe(401);

    expect(replayResponse.body.error.code)
      .toBe("GOOGLE_CHALLENGE_INVALID");

    expect(
      f.repository.insertRefreshSession,
    ).toHaveBeenCalledTimes(1);
  });
});