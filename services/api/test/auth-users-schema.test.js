import { describe, it, expect } from "vitest";
import { z } from "zod";

import * as auth from "../../../packages/contracts/schemas/auth.js";
import * as users from "../../../packages/contracts/schemas/users.js";

import {
  authModule,
} from "../../../packages/contracts/schemas/auth.metadata.js";

import {
  errorResponseSchema,
} from "../../../packages/contracts/schemas/responses.js";
import {
  usersModule,
} from "../../../packages/contracts/schemas/users.metadata.js";

// ======================================================
// 1. Fixtures
// ======================================================

const USER_ID =
  "00000000-0000-4000-8000-000000000001";

const CINEMA_ID =
  "00000000-0000-4000-8000-000000000003";

const TOKEN = "a".repeat(43);

const VALID_REGISTER = {
  email: "linh@example.test",
  password: "demo-pass-123",
  fullName: "Nguyễn Linh",
};

const VALID_STAFF = {
  email: "staff@example.test",
  fullName: "Nhân viên",
  password: "demo-staff-pass-123",
  role: "staff",
  cinemaId: CINEMA_ID,
};

const VALID_USER = {
  id: USER_ID,
  fullName: "Nguyễn Linh",
  email: "linh@example.test",
  phone: null,
  role: "customer",
  cinemaId: null,
  emailVerified: true,
  disabled: false,
};

const accepts = (schema, input) =>
  expect(schema.safeParse(input).success).toBe(true);

const rejects = (schema, input) =>
  expect(schema.safeParse(input).success).toBe(false);

// ======================================================
// 2. Password validation
// ======================================================

describe("Password validation", () => {
  it.each([
    "12345678",
    "a".repeat(72),
    "ế".repeat(24),
  ])("accepts valid password: %s", (password) => {
    accepts(users.passwordSchema, password);
  });

  it.each([
    "",
    "1234567",
    "a".repeat(73),
    "ế".repeat(25),
  ])("rejects invalid password: %s", (password) => {
    rejects(users.passwordSchema, password);
  });

  it("does not trim or change passwords", () => {
    const password = "  demo-pass-123  ";

    expect(
      users.passwordSchema.parse(password),
    ).toBe(password);
  });

  it("checks UTF-8 byte length, not only character count", () => {
    const password = "ế".repeat(25);

    expect(password.length).toBe(25);

    expect(
      new TextEncoder().encode(password).length,
    ).toBe(75);

    rejects(users.passwordSchema, password);
  });

  it("accepts login password according to OpenAPI", () => {
    accepts(users.loginPasswordSchema, "a");
    accepts(users.loginPasswordSchema, "a".repeat(1024));
  });

  it("rejects login passwords outside allowed length", () => {
    rejects(users.loginPasswordSchema, "");
    rejects(users.loginPasswordSchema, "a".repeat(1025));
  });
});

// ======================================================
// 3. Auth request validation
// ======================================================

describe("Auth request schemas", () => {
  it("accepts valid registration", () => {
    accepts(auth.registerSchema, VALID_REGISTER);
  });

  it("normalizes registration email", () => {
    const result = auth.registerSchema.parse({
      ...VALID_REGISTER,
      email: " LINH@EXAMPLE.TEST ",
    });

    expect(result.email).toBe("linh@example.test");
  });

  it.each([
    "",
    "invalid-email",
    "linh@",
    "linh example.test",
  ])("rejects invalid email: %s", (email) => {
    rejects(auth.registerSchema, {
      ...VALID_REGISTER,
      email,
    });
  });

  it.each([
    "",
    "   ",
    "a".repeat(101),
  ])("rejects invalid full name", (fullName) => {
    rejects(auth.registerSchema, {
      ...VALID_REGISTER,
      fullName,
    });
  });

  it.each([
    ["role", "admin"],
    ["cinemaId", CINEMA_ID],
    ["emailVerified", true],
    ["disabled", false],
    ["authVersion", 1],
  ])("rejects extra registration field: %s", (key, value) => {
    rejects(auth.registerSchema, {
      ...VALID_REGISTER,
      [key]: value,
    });
  });

  it("rejects missing registration password", () => {
    rejects(auth.registerSchema, {
      email: VALID_REGISTER.email,
      fullName: VALID_REGISTER.fullName,
    });
  });

  it("accepts login request", () => {
    accepts(auth.loginSchema, {
      email: VALID_REGISTER.email,
      password: VALID_REGISTER.password,
    });
  });

  it("rejects role injection during login", () => {
    rejects(auth.loginSchema, {
      email: VALID_REGISTER.email,
      password: VALID_REGISTER.password,
      role: "admin",
    });
  });

  it.each([32, 43, 512])(
    "accepts email token length %i",
    (length) => {
      accepts(auth.verifyEmailSchema, {
        token: "a".repeat(length),
      });
    },
  );

  it.each([0, 31, 513])(
    "rejects email token length %i",
    (length) => {
      rejects(auth.verifyEmailSchema, {
        token: "a".repeat(length),
      });
    },
  );

  it("accepts verification resend request", () => {
    accepts(auth.resendVerificationSchema, {
      email: VALID_REGISTER.email,
    });
  });

  it("rejects extra fields in resend request", () => {
    rejects(auth.resendVerificationSchema, {
      email: VALID_REGISTER.email,
      role: "staff",
    });
  });

  it("accepts password reset request", () => {
    accepts(auth.requestPasswordResetSchema, {
      email: VALID_REGISTER.email,
    });
  });

  it("rejects invalid reset request email", () => {
    rejects(auth.requestPasswordResetSchema, {
      email: "invalid",
    });
  });

  it("accepts password reset token and new password", () => {
    accepts(auth.resetPasswordSchema, {
      token: TOKEN,
      newPassword: "demo-new-pass-123",
    });
  });

  it("rejects password reset with invalid password", () => {
    rejects(auth.resetPasswordSchema, {
      token: TOKEN,
      newPassword: "ế".repeat(25),
    });
  });

  it("rejects password reset with invalid token", () => {
    rejects(auth.resetPasswordSchema, {
      token: "short",
      newPassword: "demo-new-pass-123",
    });
  });
});

// ======================================================
// 4. User profile validation
// ======================================================

describe("User profile schemas", () => {
  it.each([
    null,
    "0900000000",
    "+84900000000",
    "12345678",
    "1".repeat(15),
  ])("accepts valid phone: %s", (phone) => {
    accepts(users.updateMeSchema, {
      fullName: "Nguyễn Linh",
      phone,
    });
  });

  it.each([
    "",
    "1234567",
    "1".repeat(16),
    "090-000-0000",
    "abcdefghij",
    "++84900000000",
  ])("rejects invalid phone: %s", (phone) => {
    rejects(users.updateMeSchema, {
      fullName: "Nguyễn Linh",
      phone,
    });
  });

  it("requires phone even when nullable", () => {
    rejects(users.updateMeSchema, {
      fullName: "Nguyễn Linh",
    });
  });

  it.each([
    ["id", USER_ID],
    ["email", "other@example.test"],
    ["role", "admin"],
    ["cinemaId", CINEMA_ID],
    ["emailVerified", true],
    ["disabled", false],
    ["password", "demo-password"],
  ])("rejects unauthorized profile field: %s", (key, value) => {
    rejects(users.updateMeSchema, {
      fullName: "Nguyễn Linh",
      phone: null,
      [key]: value,
    });
  });
});

// ======================================================
// 5. Admin user creation validation
// ======================================================

describe("Admin create Staff/Manager", () => {
  it.each(["staff", "manager"])(
    "accepts role %s",
    (role) => {
      accepts(users.createStaffSchema, {
        ...VALID_STAFF,
        role,
      });
    },
  );

  it.each(["customer", "admin", "guest"])(
    "rejects role %s",
    (role) => {
      rejects(users.createStaffSchema, {
        ...VALID_STAFF,
        role,
      });
    },
  );

  it.each([null, "", "invalid-uuid"])(
    "rejects invalid cinemaId",
    (cinemaId) => {
      rejects(users.createStaffSchema, {
        ...VALID_STAFF,
        cinemaId,
      });
    },
  );

  it("requires initial password", () => {
    const { password, ...input } = VALID_STAFF;

    rejects(users.createStaffSchema, input);
  });

  it("accepts optional phone", () => {
    accepts(users.createStaffSchema, VALID_STAFF);

    accepts(users.createStaffSchema, {
      ...VALID_STAFF,
      phone: null,
    });
  });

  it.each([
    ["emailVerified", true],
    ["disabled", true],
    ["authVersion", 1],
    ["activationToken", TOKEN],
  ])("rejects internal field: %s", (key, value) => {
    rejects(users.createStaffSchema, {
      ...VALID_STAFF,
      [key]: value,
    });
  });
});

// ======================================================
// 6. Role and cinema scope validation
// ======================================================

describe("Update user access schema", () => {
  it.each(["staff", "manager"])(
    "requires cinema for %s",
    (role) => {
      accepts(users.updateUserAccessSchema, {
        role,
        cinemaId: CINEMA_ID,
        disabled: false,
      });

      rejects(users.updateUserAccessSchema, {
        role,
        cinemaId: null,
        disabled: false,
      });
    },
  );

  it.each(["customer", "admin"])(
    "requires null cinema for %s",
    (role) => {
      accepts(users.updateUserAccessSchema, {
        role,
        cinemaId: null,
        disabled: false,
      });

      rejects(users.updateUserAccessSchema, {
        role,
        cinemaId: CINEMA_ID,
        disabled: false,
      });
    },
  );

  it("rejects invalid role", () => {
    rejects(users.updateUserAccessSchema, {
      role: "guest",
      cinemaId: null,
      disabled: false,
    });
  });

  it("rejects non-boolean disabled", () => {
    rejects(users.updateUserAccessSchema, {
      role: "staff",
      cinemaId: CINEMA_ID,
      disabled: "false",
    });
  });

  it("requires all access fields", () => {
    rejects(users.updateUserAccessSchema, {
      role: "staff",
      cinemaId: CINEMA_ID,
    });
  });

  it("rejects extra access fields", () => {
    rejects(users.updateUserAccessSchema, {
      role: "staff",
      cinemaId: CINEMA_ID,
      disabled: false,
      password: "demo-password",
    });
  });
});

// ======================================================
// 7. User list query and path parameters
// ======================================================

describe("Users query and path parameters", () => {
  it("uses default pagination", () => {
    expect(
      users.listUsersQuerySchema.parse({}),
    ).toEqual({
      page: 1,
      pageSize: 20,
    });
  });

  it("converts query strings into integers", () => {
    expect(
      users.listUsersQuerySchema.parse({
        page: "2",
        pageSize: "50",
        role: "staff",
        cinemaId: CINEMA_ID,
      }),
    ).toEqual({
      page: 2,
      pageSize: 50,
      role: "staff",
      cinemaId: CINEMA_ID,
    });
  });

  it("accepts maximum pagination values", () => {
    accepts(users.listUsersQuerySchema, {
      page: "1000000",
      pageSize: "100",
    });
  });

  it.each([
    { page: "0" },
    { page: "-1" },
    { page: "1.5" },
    { page: "abc" },
    { page: "1000001" },
    { pageSize: "0" },
    { pageSize: "101" },
    { pageSize: "2.5" },
    { role: "guest" },
    { cinemaId: "invalid-uuid" },
    { unknown: "value" },
  ])("rejects invalid query: %j", (query) => {
    rejects(users.listUsersQuerySchema, query);
  });

  it("accepts valid userId", () => {
    accepts(users.userIdParamsSchema, {
      userId: USER_ID,
    });
  });

  it("rejects invalid userId", () => {
    rejects(users.userIdParamsSchema, {
      userId: "invalid-uuid",
    });
  });
});

// ======================================================
// 8. Password change and Admin reset
// ======================================================

describe("Password mutation schemas", () => {
  it("accepts self password change", () => {
    accepts(users.changePasswordSchema, {
      currentPassword: "demo-old-pass-123",
      newPassword: "demo-new-pass-456",
    });
  });

  it("requires current password", () => {
    rejects(users.changePasswordSchema, {
      newPassword: "demo-new-pass-456",
    });
  });

  it("rejects invalid new password", () => {
    rejects(users.changePasswordSchema, {
      currentPassword: "demo-old-pass-123",
      newPassword: "123",
    });
  });

  it("accepts Admin password reset", () => {
    accepts(users.adminResetPasswordSchema, {
      newPassword: "demo-new-pass-456",
    });
  });

  it("rejects currentPassword in Admin reset", () => {
    rejects(users.adminResetPasswordSchema, {
      currentPassword: "demo-old-pass-123",
      newPassword: "demo-new-pass-456",
    });
  });

  it("rejects role changes during password mutation", () => {
    rejects(users.adminResetPasswordSchema, {
      newPassword: "demo-new-pass-456",
      role: "admin",
    });
  });

  it("rejects Admin reset password exceeding 72 bytes", () => {
    rejects(users.adminResetPasswordSchema, {
      newPassword: "ế".repeat(25),
    });
  });

  it("requires updated=true in mutation response", () => {
    accepts(users.passwordUpdatedSchema, {
      updated: true,
    });

    rejects(users.passwordUpdatedSchema, {
      updated: false,
    });
  });
});

// ======================================================
// 9. Response DTO security
// ======================================================

describe("Auth/Users response security", () => {
  it("accepts the public User DTO", () => {
    accepts(users.userSchema, VALID_USER);
  });

  it.each([
    ["password", "demo-password"],
    ["password_hash", "demo-hash"],
    ["passwordHash", "demo-hash"],
    ["auth_version", 1],
    ["authVersion", 1],
    ["refreshToken", TOKEN],
    ["tokenHash", "demo-hash"],
  ])("rejects sensitive DTO field: %s", (key, value) => {
    rejects(users.userSchema, {
      ...VALID_USER,
      [key]: value,
    });
  });

  it("accepts active staff without verified email", () => {
    accepts(users.userSchema, {
      ...VALID_USER,
      role: "staff",
      cinemaId: CINEMA_ID,
      emailVerified: false,
      disabled: false,
    });
  });

  it("accepts login response", () => {
    accepts(auth.loginResponseSchema, {
      accessToken: "mock_access_token",
      expiresIn: 900,
      user: VALID_USER,
    });
  });

  it("requires access token TTL of 900 in login response", () => {
    rejects(auth.loginResponseSchema, {
      accessToken: "mock_access_token",
      expiresIn: 3600,
      user: VALID_USER,
    });
  });

  it("rejects refresh token in login response", () => {
    rejects(auth.loginResponseSchema, {
      accessToken: "mock_access_token",
      expiresIn: 900,
      user: VALID_USER,
      refreshToken: TOKEN,
    });
  });

  it("accepts refresh response without User DTO", () => {
    accepts(auth.refreshResponseSchema, {
      accessToken: "mock_access_token",
      expiresIn: 900,
    });
  });

  it("rejects refresh token in refresh response", () => {
    rejects(auth.refreshResponseSchema, {
      accessToken: "mock_access_token",
      expiresIn: 900,
      refreshToken: TOKEN,
    });
  });

  it("rejects User DTO in refresh response", () => {
    rejects(auth.refreshResponseSchema, {
      accessToken: "mock_access_token",
      expiresIn: 900,
      user: VALID_USER,
    });
  });

  it("accepts paginated User DTO list", () => {
    accepts(users.listUsersResponseSchema, {
      items: [VALID_USER],
      pagination: {
        page: 1,
        pageSize: 20,
        total: 1,
      },
    });
  });

  it("accepts standard ErrorResponse", () => {
    accepts(errorResponseSchema, {
      success: false,
      statusCode: 422,
      message: "Dữ liệu không hợp lệ",
      error: {
        code: "VALIDATION_ERROR",
        details: [
          {
            field: "email",
            code: "invalid_format",
          },
        ],
      },
      requestId: "req_demo",
    });
  });

  it("rejects internal stack traces in ErrorResponse", () => {
    rejects(errorResponseSchema, {
      success: false,
      statusCode: 500,
      message: "Lỗi hệ thống",
      error: {
        code: "INTERNAL_ERROR",
        details: [],
        stack: "Internal stack trace",
      },
      requestId: "req_demo",
    });
  });
});

// ======================================================
// 10. Metadata coverage
// ======================================================

const ALL_ROUTES = [
  ...authModule.routes,
  ...usersModule.routes,
];

const findRoute = (method, path) =>
  ALL_ROUTES.find(
    (route) =>
      route.method === method &&
      route.path === path,
  );

const PUBLIC_ERRORS = [400, 409, 413, 422, 429, 500];

const READ_ERRORS = [401, 403, 404, 422, 429, 500];

const WRITE_ERRORS = [
  400, 401, 403, 404, 409, 413, 422, 429, 500,
];

const SESSION_ERRORS = [
  400, 401, 403, 404, 409, 422, 429, 500,
];

const EXPECTED_ROUTES = [
  [
    "post",
    "/auth/register",
    202,
    PUBLIC_ERRORS,
  ],
  [
    "post",
    "/auth/email-verifications",
    200,
    PUBLIC_ERRORS,
  ],
  [
    "post",
    "/auth/email-verification-requests",
    202,
    PUBLIC_ERRORS,
  ],
  [
    "post",
    "/auth/password-reset-requests",
    202,
    PUBLIC_ERRORS,
  ],
  [
    "post",
    "/auth/password-resets",
    200,
    PUBLIC_ERRORS,
  ],
  [
    "post",
    "/auth/login",
    200,
    [400, 401, 403, 409, 413, 422, 429, 500],
  ],
  [
    "post",
    "/auth/refresh",
    200,
    SESSION_ERRORS,
  ],
  [
    "post",
    "/auth/logout",
    200,
    SESSION_ERRORS,
  ],
  [
    "get",
    "/me",
    200,
    READ_ERRORS,
  ],
  [
    "put",
    "/me",
    200,
    WRITE_ERRORS,
  ],
  [
    "put",
    "/me/password",
    200,
    [400, 401, 403, 413, 422, 429, 500],
  ],
  [
    "get",
    "/admin/users",
    200,
    READ_ERRORS,
  ],
  [
    "post",
    "/admin/users",
    201,
    WRITE_ERRORS,
  ],
  [
    "put",
    "/admin/users/{userId}/access",
    200,
    WRITE_ERRORS,
  ],
  [
    "put",
    "/admin/users/{userId}/password",
    200,
    [400, 401, 403, 404, 413, 422, 429, 500],
  ],
];

describe("OpenAPI metadata coverage", () => {
  it("registers both modules under Core", () => {
    expect(authModule.service).toBe("core");
    expect(usersModule.service).toBe("core");
  });

  it("contains exactly ten Auth routes", () => {
    expect(authModule.routes).toHaveLength(10);
  });

  it.each([
    "/auth/google/challenge",
    "/auth/google",
  ])("registers Google OAuth route %s", (path) => {
    const route = findRoute("post", path);

    expect(route).toBeDefined();
    expect(route.responses).toHaveProperty("200");
  });
  it("contains exactly seven Users routes", () => {
    expect(usersModule.routes).toHaveLength(7);
  });

  it("does not contain duplicate method/path pairs", () => {
    const keys = ALL_ROUTES.map(
      (route) => `${route.method}:${route.path}`,
    );

    expect(new Set(keys).size).toBe(keys.length);
  });

  it("does not contain duplicate operationIds", () => {
    const ids = ALL_ROUTES.map(
      (route) => route.operation.operationId,
    );

    expect(ids.every(Boolean)).toBe(true);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it.each(EXPECTED_ROUTES)(
    "%s %s has the expected response statuses",
    (method, path, successStatus, errors) => {
      const route = findRoute(method, path);

      expect(route).toBeDefined();

      const expected = [
        successStatus,
        ...errors,
      ].sort((a, b) => a - b);

      const actual = Object.keys(route.responses)
        .map(Number)
        .sort((a, b) => a - b);

      expect(actual).toEqual(expected);
    },
  );
});

// ======================================================
// 11. Security metadata
// ======================================================

describe("OpenAPI security metadata", () => {
  it.each([
    "/auth/register",
    "/auth/email-verifications",
    "/auth/email-verification-requests",
    "/auth/password-reset-requests",
    "/auth/password-resets",
    "/auth/login",
  ])("%s is public", (path) => {
    const route = findRoute("post", path);

    expect(route.operation.security).toEqual([]);

    expect(
      route.operation["x-permissions"],
    ).toBe("Public");
  });

  it.each([
    "/auth/refresh",
    "/auth/logout",
  ])("%s requires refresh cookie and Origin", (path) => {
    const route = findRoute("post", path);

    expect(route.operation.security).toEqual([
      { refreshCookie: [] },
    ]);

    expect(
      route.operation["x-permissions"],
    ).toBe("Refresh cookie");

    expect(route.operation.parameters).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          name: "Origin",
          in: "header",
          required: true,
        }),
      ]),
    );

    expect(route.body).toBeUndefined();
  });

  it("all Users routes require Bearer authentication", () => {
    for (const route of usersModule.routes) {
      expect(route.operation.security).toEqual([
        { bearerAuth: [] },
      ]);
    }
  });

  it("all Admin Users routes require Admin permission", () => {
    const routes = usersModule.routes.filter(
      (route) => route.path.startsWith("/admin/users"),
    );

    expect(routes).toHaveLength(4);

    for (const route of routes) {
      expect(
        route.operation["x-permissions"],
      ).toBe("Admin");
    }
  });

  it.each([
    ["post", "/auth/login"],
    ["post", "/auth/refresh"],
  ])("%s %s documents secure refresh cookie", (method, path) => {
    const route = findRoute(method, path);

    const cookie =
      route.responses[200].headers["Set-Cookie"].example;

    expect(cookie).toContain("refresh_token=");
    expect(cookie).toContain("Path=/api/v1/auth");
    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain("Secure");
    expect(cookie).toContain("SameSite=Strict");
  });

  it.each([
    ["post", "/auth/logout"],
    ["put", "/me/password"],
  ])("%s %s documents clearing cookie", (method, path) => {
    const route = findRoute(method, path);

    const cookie =
      route.responses[200].headers["Set-Cookie"].example;

    expect(cookie).toContain("refresh_token=;");
    expect(cookie).toContain("Max-Age=0");
    expect(cookie).toContain("Path=/api/v1/auth");
  });

  it("Admin password reset does not clear Admin session", () => {
    const route = findRoute(
      "put",
      "/admin/users/{userId}/password",
    );

    expect(
      route.responses[200].headers?.["Set-Cookie"],
    ).toBeUndefined();
  });
});

// ======================================================
// 12. Business error metadata
// ======================================================

describe("OpenAPI business error metadata", () => {
  it.each([
    "/auth/email-verifications",
    "/auth/password-resets",
  ])("%s declares invalid or expired token", (path) => {
    const route = findRoute("post", path);

    expect(
      route.operation["x-error-codes"][409],
    ).toContain("TOKEN_INVALID_OR_EXPIRED");

    expect(
      route.responses[409].example.error.code,
    ).toBe("TOKEN_INVALID_OR_EXPIRED");
  });

  it("declares login credential and account errors", () => {
    const route = findRoute("post", "/auth/login");

    expect(
      route.responses[401].example.error.code,
    ).toBe("INVALID_CREDENTIALS");

    expect(
      route.responses[403].example.error.code,
    ).toBe("ACCOUNT_NOT_ACTIVE");
  });

  it("declares Staff creation conflict errors", () => {
    const route = findRoute("post", "/admin/users");

    expect(
      route.operation["x-error-codes"][409],
    ).toEqual([
      "EMAIL_ALREADY_EXISTS",
      "CINEMA_INACTIVE",
    ]);
  });

  it("declares role transition and last Admin errors", () => {
    const route = findRoute(
      "put",
      "/admin/users/{userId}/access",
    );

    expect(
      route.operation["x-error-codes"][409],
    ).toEqual([
      "ROLE_TRANSITION_NOT_ALLOWED",
      "LAST_ADMIN",
      "CINEMA_INACTIVE",
    ]);
  });

  it("declares incorrect current password error", () => {
    const route = findRoute("put", "/me/password");

    expect(
      route.operation["x-error-codes"][401],
    ).toContain("INVALID_CREDENTIALS");
  });
});

// ======================================================
// 13. Parameter metadata and runtime consistency
// ======================================================

describe("OpenAPI parameter metadata", () => {
  it("documents all User list query parameters", () => {
    const route = findRoute("get", "/admin/users");

    const parameters = route.operation.parameters;

    expect(
      parameters.map((parameter) => parameter.name),
    ).toEqual([
      "role",
      "cinemaId",
      "page",
      "pageSize",
    ]);

    for (const parameter of parameters) {
      expect(parameter.in).toBe("query");
      expect(parameter.required).toBe(false);
    }

    const role = parameters.find(
      (parameter) => parameter.name === "role",
    );

    expect(role.schema.enum).toEqual(
      users.roleSchema.options,
    );

    const page = parameters.find(
      (parameter) => parameter.name === "page",
    );

    const pageSize = parameters.find(
      (parameter) => parameter.name === "pageSize",
    );

    const defaults =
      users.listUsersQuerySchema.parse({});

    expect(page.schema.default).toBe(defaults.page);
    expect(pageSize.schema.default).toBe(defaults.pageSize);

    for (const parameter of [page, pageSize]) {
      const { name, schema } = parameter;

      accepts(users.listUsersQuerySchema, {
        [name]: String(schema.minimum),
      });

      accepts(users.listUsersQuerySchema, {
        [name]: String(schema.maximum),
      });

      rejects(users.listUsersQuerySchema, {
        [name]: String(schema.minimum - 1),
      });

      rejects(users.listUsersQuerySchema, {
        [name]: String(schema.maximum + 1),
      });
    }
  });

  it.each([
    "/admin/users/{userId}/access",
    "/admin/users/{userId}/password",
  ])("%s documents required UUID path parameter", (path) => {
    const route = findRoute("put", path);

    expect(route.operation.parameters).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          name: "userId",
          in: "path",
          required: true,
          schema: {
            type: "string",
            format: "uuid",
          },
        }),
      ]),
    );

    const parameter = route.operation.parameters.find(
      (item) => item.name === "userId",
    );

    accepts(users.userIdParamsSchema, {
      userId: parameter.example,
    });
  });
});

// ======================================================
// 14. Zod examples and JSON Schema conversion
// Compatible with N5 registry/build.mjs
// ======================================================

describe("OpenAPI generator compatibility", () => {
  it.each(ALL_ROUTES)(
    "$method $path has valid metadata examples",
    (route) => {
      if (route.body) {
        expect(route.bodyExample).toBeDefined();

        accepts(
          route.body,
          route.bodyExample,
        );
      }

      for (
        const [status, response]
        of Object.entries(route.responses)
      ) {
        expect(response.description).toBeTruthy();
        expect(response.schema).toBeDefined();
        expect(response.example).toBeDefined();

        accepts(
          response.schema,
          response.example,
        );

        expect(
          response.example.statusCode,
        ).toBe(Number(status));

        expect(
          response.example.success,
        ).toBe(Number(status) < 400);
      }
    },
  );

  it.each(ALL_ROUTES)(
    "$method $path converts Zod schemas to JSON Schema",
    (route) => {
      if (route.body) {
        const bodySchema = z.toJSONSchema(
          route.body,
          {
            io: "input",
            target: "draft-2020-12",
          },
        );

        expect(bodySchema.type).toBe("object");

        expect(
          bodySchema.additionalProperties,
        ).toBe(false);
      }

      for (
        const response
        of Object.values(route.responses)
      ) {
        const responseSchema = z.toJSONSchema(
          response.schema,
          {
            io: "output",
            target: "draft-2020-12",
          },
        );

        expect(responseSchema.type).toBe("object");

        expect(
          responseSchema.additionalProperties,
        ).toBe(false);

        expect(
          responseSchema.properties.statusCode,
        ).toBeDefined();

        expect(
          responseSchema.properties.success,
        ).toBeDefined();
      }
    },
  );

  it("preserves password constraints in JSON Schema", () => {
    const schema = z.toJSONSchema(
      auth.registerSchema,
      {
        io: "input",
        target: "draft-2020-12",
      },
    );

    expect(
      schema.properties.password.minLength,
    ).toBe(8);

    expect(
      schema.properties.password.maxLength,
    ).toBe(72);
  });

  it("preserves writeOnly in self password change", () => {
    const schema = z.toJSONSchema(
      users.changePasswordSchema,
      {
        io: "input",
        target: "draft-2020-12",
      },
    );

    expect(
      schema.properties.currentPassword.writeOnly,
    ).toBe(true);

    expect(
      schema.properties.newPassword.writeOnly,
    ).toBe(true);
  });

  it("preserves writeOnly in Admin password reset", () => {
    const schema = z.toJSONSchema(
      users.adminResetPasswordSchema,
      {
        io: "input",
        target: "draft-2020-12",
      },
    );

    expect(
      schema.properties.newPassword.writeOnly,
    ).toBe(true);
  });
});
