import * as schemas from "./auth.js";

import {
  successResponse,
  errorResponses,
} from "./responses.js";

// Preserve existing imports during the refactor.
// These are re-exports, not duplicate implementations.
export {
  successEnvelopeSchema,
  errorResponseSchema,
  successResponse,
  errorResponse,
  errorResponses,
} from "./responses.js";

// ======================================================
// 1. Error status codes
// ======================================================

const PUBLIC_ERRORS = [
  400, 409, 413, 422, 429, 500,
];

const LOGIN_ERRORS = [
  400, 401, 403, 409, 413, 422, 429, 500,
];

const SESSION_ERRORS = [
  400, 401, 403, 404, 409, 422, 429, 500,
];

// ======================================================
// 2. Business error overrides
// ======================================================

const TOKEN_ERRORS = {
  409: {
    code: "TOKEN_INVALID_OR_EXPIRED",
    description: "TOKEN_INVALID_OR_EXPIRED",
  },
};

const LOGIN_ERROR_OVERRIDES = {
  401: {
    code: "INVALID_CREDENTIALS",
    message: "Invalid credentials",
  },

  403: {
    code: "ACCOUNT_NOT_ACTIVE",
    message: "Account is inactive or locked",
  },
};

// ======================================================
// 3. Cookie and header metadata
// ======================================================

const REFRESH_COOKIE_HEADERS = {
  "Set-Cookie": {
    schema: {
      type: "string",
    },

    example:
      "refresh_token=mock_refresh_token; " +
      "Path=/api/v1/auth; " +
      "Max-Age=604800; " +
      "HttpOnly; Secure; SameSite=Strict",
  },
};

const CLEAR_COOKIE_HEADERS = {
  "Set-Cookie": {
    schema: {
      type: "string",
    },

    example:
      "refresh_token=; " +
      "Path=/api/v1/auth; " +
      "Max-Age=0; " +
      "HttpOnly; Secure; SameSite=Strict",
  },
};

const ORIGIN_PARAMETER = {
  name: "Origin",
  in: "header",
  required: true,

  schema: {
    type: "string",
  },

  example: "http://localhost:5173",
};

// ======================================================
// 4. Request and response examples
// ======================================================

const DEMO_EMAIL = "linh@example.test";

const DEMO_TOKEN =
  "demo_abcdefghijklmnopqrstuvwxyz0123456789";

const DEMO_USER = {
  id: "00000000-0000-4000-8000-000000000001",
  fullName: "Linh Nguyen",
  email: DEMO_EMAIL,
  phone: "0900000000",
  role: "customer",
  cinemaId: null,
  emailVerified: true,
  disabled: false,
};

// ======================================================
// 5. Shared authentication policy
// ======================================================

const AUTH_POLICY =
  "Customer requires verified email to login. " +
  "Active Staff/Manager directly created by Admin " +
  "may login and refresh even when emailVerified=false " +
  "(email_verified_at null). " +
  "Disabled/locked accounts are rejected. " +
  "Preserve auth_version, refresh rotation, revoke, " +
  "and role/cinema scope.";

// ======================================================
// 6. Operation metadata helpers
// ======================================================

function publicOperation(
  operationId,
  summary,
  description,
  extra = {},
) {
  return {
    operationId,
    summary,
    tags: ["auth"],
    "x-permissions": "Public",
    security: [],
    description,
    ...extra,
  };
}

function sessionOperation(
  operationId,
  summary,
  description,
) {
  return {
    operationId,
    summary,
    tags: ["auth"],
    "x-permissions": "Refresh cookie",

    security: [
      {
        refreshCookie: [],
      },
    ],

    description,

    parameters: [
      ORIGIN_PARAMETER,
    ],
  };
}

// ======================================================
// 7. Auth module
// Interface follows the N5 registry from PR #16.
// Response schemas and helpers come from responses.js.
// ======================================================

export const authModule = {
  service: "core",

  routes: [
    // --------------------------------------------------
    // POST /auth/register
    // --------------------------------------------------

    {
      method: "post",
      path: "/auth/register",

      operation: publicOperation(
        "post_auth_register",
        "Register",

        "Customers only; trim and lowercase email, " +
          "hash password with bcrypt. " +
          "Always return 202 for an existing email " +
          "without changing its role or password. " +
          "Create a 24-hour verification token and " +
          "outbox entry in the same transaction.",
      ),

      body: schemas.registerSchema,

      bodyExample: {
        email: DEMO_EMAIL,
        password: "demo-pass-123",
        fullName: "Linh Nguyen",
      },

      responses: {
        202: successResponse(
          202,
          schemas.acceptedSchema,
          {
            accepted: true,
          },
        ),

        ...errorResponses(PUBLIC_ERRORS),
      },
    },

    // --------------------------------------------------
    // POST /auth/email-verifications
    // --------------------------------------------------

    {
      method: "post",
      path: "/auth/email-verifications",

      operation: publicOperation(
        "post_auth_email_verifications",
        "Verify email",

        "Use the single-use verify_email token " +
          "within 24 hours; lock the token and user, " +
          "then set email_verified_at. " +
          "Do not activate staff accounts.",

        {
          "x-error-codes": {
            409: [
              "TOKEN_INVALID_OR_EXPIRED",
            ],
          },
        },
      ),

      body: schemas.verifyEmailSchema,

      bodyExample: {
        token: DEMO_TOKEN,
      },

      responses: {
        200: successResponse(
          200,
          schemas.verifiedSchema,
          {
            verified: true,
          },
        ),

        ...errorResponses(
          PUBLIC_ERRORS,
          TOKEN_ERRORS,
        ),
      },
    },

    // --------------------------------------------------
    // POST /auth/email-verification-requests
    // --------------------------------------------------

    {
      method: "post",
      path: "/auth/email-verification-requests",

      operation: publicOperation(
        "post_auth_email_verification_requests",
        "Request another verification email",

        "Always return 202; only unverified customers " +
          "receive a new 24-hour token that invalidates " +
          "the old token; create the outbox entry atomically.",
      ),

      body: schemas.resendVerificationSchema,

      bodyExample: {
        email: DEMO_EMAIL,
      },

      responses: {
        202: successResponse(
          202,
          schemas.acceptedSchema,
          {
            accepted: true,
          },
        ),

        ...errorResponses(PUBLIC_ERRORS),
      },
    },

    // --------------------------------------------------
    // POST /auth/password-reset-requests
    // --------------------------------------------------

    {
      method: "post",
      path: "/auth/password-reset-requests",

      operation: publicOperation(
        "post_auth_password_reset_requests",
        "Request a password reset",

        "Always return 202; only verified, unlocked " +
          "customers receive a new 30-minute token " +
          "that invalidates the old token; " +
          "create the outbox entry atomically.",
      ),

      body: schemas.requestPasswordResetSchema,

      bodyExample: {
        email: DEMO_EMAIL,
      },

      responses: {
        202: successResponse(
          202,
          schemas.acceptedSchema,
          {
            accepted: true,
          },
        ),

        ...errorResponses(PUBLIC_ERRORS),
      },
    },

    // --------------------------------------------------
    // POST /auth/password-resets
    // --------------------------------------------------

    {
      method: "post",
      path: "/auth/password-resets",

      operation: publicOperation(
        "post_auth_password_resets",
        "Reset password with a single-use token",

        "Use the single-use reset_password token " +
          "within 30 minutes; update the bcrypt hash " +
          "and increment auth_version, revoke all " +
          "refresh families, and invalidate old reset tokens. " +
          "Active customers only; lock the user to serialize " +
          "this operation with refresh and password changes.",

        {
          "x-error-codes": {
            409: [
              "TOKEN_INVALID_OR_EXPIRED",
            ],
          },
        },
      ),

      body: schemas.resetPasswordSchema,

      bodyExample: {
        token: DEMO_TOKEN,
        newPassword: "demo-pass-456",
      },

      responses: {
        200: successResponse(
          200,
          schemas.resetPasswordResponseSchema,
          {
            updated: true,
          },
        ),

        ...errorResponses(
          PUBLIC_ERRORS,
          TOKEN_ERRORS,
        ),
      },
    },

    // --------------------------------------------------
    // POST /auth/login
    // --------------------------------------------------

    {
      method: "post",
      path: "/auth/login",

      operation: publicOperation(
        "post_auth_login",
        "Log in and set the refresh cookie",

        "Invalid email/password returns 401; a correct " +
          "password for an unverified customer or " +
          "disabled/locked account returns 403. " +
          "Active Staff/Manager accounts created by " +
          "Admin can log in even when emailVerified=false. " +
          "JWT HS256 15m, iss/aud/exp/auth_version, " +
          "Check role, scope, disabled state, and version " +
          "in the DB on every request; refresh hash 7d, " +
          "cookie Secure HttpOnly SameSite Strict." +
          "\n\nAuth policy: " +
          AUTH_POLICY,
      ),

      body: schemas.loginSchema,

      bodyExample: {
        email: DEMO_EMAIL,
        password: "demo-pass-123",
      },

      responses: {
        200: successResponse(
          200,
          schemas.loginResponseSchema,
          {
            accessToken: "mock_access_token",
            expiresIn: 900,
            user: DEMO_USER,
          },
          REFRESH_COOKIE_HEADERS,
        ),

        ...errorResponses(
          LOGIN_ERRORS,
          LOGIN_ERROR_OVERRIDES,
        ),
      },
    },

    {
      method: "post",
      path: "/auth/google",

      operation: publicOperation(
        "post_auth_google",
        "Sign in with Google",

        "Verify a Google ID token. " +
          "Customers only. Create a new customer " +
          "if the Google identity and email are not registered. " +
          "Do not automatically link existing email accounts. " +
          "Require Origin to match WEB_ORIGIN. " +
          "Issue the standard access token and refresh cookie.",

        {
          parameters: [
            ORIGIN_PARAMETER,
          ],
        },
      ),

      body: schemas.googleLoginSchema,

      bodyExample: {
        credential: "mock_google_id_token",
      },

      responses: {
        200: successResponse(
          200,
          schemas.loginResponseSchema,
          {
            accessToken: "mock_access_token",
            expiresIn: 900,
            user: DEMO_USER,
          },
          REFRESH_COOKIE_HEADERS,
        ),

        ...errorResponses(
          LOGIN_ERRORS,
          {
            401: {
              code: "INVALID_CREDENTIALS",
              message: "Invalid Google credential",
            },

            403: {
              code: "FORBIDDEN",
              message: "Google login is not available",
              description:
                "FORBIDDEN or ACCOUNT_NOT_ACTIVE",
            },

            409: {
              code: "EMAIL_ALREADY_EXISTS",
              message:
                "Email already belongs to an existing account",
            },
          },
        ),
      },
    },

    {
      method: "post",
      path: "/auth/google/challenge",

      operation: publicOperation(
        "post_auth_google_challenge",
        "Create Google login challenge",

        "Create a single-use Google login nonce " +
          "with a five-minute expiry. " +
          "Bind the nonce to an HttpOnly cookie. " +
          "Require Origin to match WEB_ORIGIN.",

        {
          parameters: [ORIGIN_PARAMETER],
        },
      ),

      responses: {
        200: successResponse(
          200,
          schemas.googleChallengeResponseSchema,
          {
            nonce: "a".repeat(64),
            expiresIn: 300,
          },
          {
            "Set-Cookie": {
              schema: { type: "string" },
              example:
                "__Host-google_login_challenge=mock_token; " +
                "Path=/; Max-Age=300; HttpOnly; " +
                "Secure; SameSite=Strict",
            },
          },
        ),

        ...errorResponses([400, 403, 413, 429, 500]),
      },
    },

    // --------------------------------------------------
    // POST /auth/refresh
    // --------------------------------------------------

    {
      method: "post",
      path: "/auth/refresh",

      operation: sessionOperation(
        "post_auth_refresh",
        "Rotate the refresh cookie",

        "Require Origin to match WEB_ORIGIN and rotate " +
          "the token hash in a transaction; token reuse " +
          "revokes the entire family and returns 401. " +
          "The family has an absolute seven-day TTL " +
          "with no extension. " +
          "Disabled/locked accounts or unverified " +
          "customers receive 401; Active Staff/Manager " +
          "accounts with emailVerified=false can still " +
          "refresh normally.\n\nAuth policy: " +
          AUTH_POLICY,
      ),

      responses: {
        200: successResponse(
          200,
          schemas.refreshResponseSchema,
          {
            accessToken: "mock_access_token_2",
            expiresIn: 900,
          },
          REFRESH_COOKIE_HEADERS,
        ),

        ...errorResponses(SESSION_ERRORS),
      },
    },

    // --------------------------------------------------
    // POST /auth/logout
    // --------------------------------------------------

    {
      method: "post",
      path: "/auth/logout",

      operation: sessionOperation(
        "post_auth_logout",
        "Revoke the session and clear the cookie",

        "Require Origin to match WEB_ORIGIN; revoke " +
          "the refresh family and clear the cookie. " +
          "The client clears the access token from memory. " +
          "Existing access tokens last at most 15 minutes " +
          "and remain subject to current auth_version " +
          "and account status checks.",
      ),

      responses: {
        200: successResponse(
          200,
          schemas.logoutResponseSchema,
          {
            loggedOut: true,
          },
          CLEAR_COOKIE_HEADERS,
        ),

        ...errorResponses(SESSION_ERRORS),
      },
    },
  ],
};