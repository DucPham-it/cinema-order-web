
import * as schemas from "./users.js";

import {
  successResponse,
  errorResponses,
} from "./auth.metadata.js";

// ======================================================
// 1. Shared metadata constants
// ======================================================

const READ_ERRORS = [
  401,
  403,
  404,
  422,
  429,
  500,
];

const WRITE_ERRORS = [
  400,
  401,
  403,
  404,
  409,
  413,
  422,
  429,
  500,
];

const CHANGE_PASSWORD_ERRORS = [
  400,
  401,
  403,
  413,
  422,
  429,
  500,
];

const ADMIN_RESET_PASSWORD_ERRORS = [
  400,
  401,
  403,
  404,
  413,
  422,
  429,
  500,
];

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

// ======================================================
// 2. Examples
// ======================================================

const CUSTOMER_ID =
  "00000000-0000-4000-8000-000000000001";

const STAFF_ID =
  "00000000-0000-4000-8000-000000000002";

const CINEMA_ID =
  "00000000-0000-4000-8000-000000000003";

const DEMO_CUSTOMER = {
  id: CUSTOMER_ID,
  fullName: "Linh Nguyen",
  email: "linh@example.test",
  phone: "0900000000",
  role: "customer",
  cinemaId: null,
  emailVerified: true,
  disabled: false,
};

const DEMO_STAFF = {
  id: STAFF_ID,
  fullName: "Staff Member",
  email: "staff@example.test",
  phone: null,
  role: "staff",
  cinemaId: CINEMA_ID,
  emailVerified: false,
  disabled: false,
};

const DEMO_MANAGER = {
  ...DEMO_STAFF,
  role: "manager",
  emailVerified: true,
};

const DEMO_USER_LIST = {
  items: [
    DEMO_STAFF,
  ],

  pagination: {
    page: 1,
    pageSize: 20,
    total: 1,
  },
};

// ======================================================
// 3. Error response overrides
// ======================================================

const CREATE_STAFF_ERROR_OVERRIDES = {
  401: {
    message: "Valid authentication is required",
  },

  403: {
    message: "Permission denied",
  },

  409: {
    code: "EMAIL_ALREADY_EXISTS",

    description:
      "EMAIL_ALREADY_EXISTS, CINEMA_INACTIVE",
  },
};

const UPDATE_ACCESS_ERROR_OVERRIDES = {
  409: {
    code: "ROLE_TRANSITION_NOT_ALLOWED",

    description:
      "ROLE_TRANSITION_NOT_ALLOWED, " +
      "LAST_ADMIN, CINEMA_INACTIVE",
  },
};

const CHANGE_PASSWORD_ERROR_OVERRIDES = {
  401: {
    description:
      "UNAUTHENTICATED or INVALID_CREDENTIALS " +
      "(incorrect current password)",
  },
};

const ADMIN_RESET_PASSWORD_ERROR_OVERRIDES = {
  403: {
    description:
      "FORBIDDEN: caller is not an admin or the target " +
      "is not Staff/Manager",
  },
};

// ======================================================
// 4. Parameters
// ======================================================

const USER_ID_PARAMETER = {
  name: "userId",

  in: "path",

  required: true,

  schema: {
    type: "string",
    format: "uuid",
  },

  example: STAFF_ID,
};

const LIST_USERS_PARAMETERS = [
  {
    name: "role",

    in: "query",

    required: false,

    schema: {
      type: "string",
      enum: schemas.roleSchema.options,
    },

    example: "staff",
  },

  {
    name: "cinemaId",

    in: "query",

    required: false,

    schema: {
      type: "string",
      format: "uuid",
    },

    example: CINEMA_ID,
  },

  {
    name: "page",

    in: "query",

    required: false,

    schema: {
      type: "integer",
      minimum: 1,
      maximum: 1000000,
      default: 1,
    },

    example: 1,
  },

  {
    name: "pageSize",

    in: "query",

    required: false,

    schema: {
      type: "integer",
      minimum: 1,
      maximum: 100,
      default: 20,
    },

    example: 20,
  },
];

// ======================================================
// 5. Operation metadata helpers
// ======================================================

function userOperation(
  operationId,
  summary,
  description,
  extra = {},
) {
  return {
    operationId,

    summary,

    tags: ["auth"],

    "x-permissions": "User",

    security: [
      {
        bearerAuth: [],
      },
    ],

    description,

    ...extra,
  };
}

function adminOperation(
  operationId,
  summary,
  description,
  extra = {},
) {
  return {
    operationId,

    summary,

    tags: ["auth"],

    "x-permissions": "Admin",

    security: [
      {
        bearerAuth: [],
      },
    ],

    description,

    ...extra,
  };
}

// ======================================================
// 6. Shared password mutation policy
// ======================================================

const PASSWORD_MUTATION_POLICY =
  "New passwords require at least 8 characters and at most 72 UTF-8 bytes, " +
  "enforced by Zod refinement and bcrypt. " +

  "Lock the user in a transaction and recheck the caller's permissions, " +
  "status, and auth_version; " +

  "update password_hash and increment auth_version, " +
  "revoke all of the target's refresh families, " +
  "and invalidate any unused reset_password tokens. " +

  "Use the same user lock as refresh and email reset " +
  "so old sessions cannot be revived. " +

  "Reject old JWTs immediately based on auth_version. " +

  "Do not change role, cinema scope, email_verified_at, or disabled_at; " +
  "do not send email or log/return passwords or hashes. " +

  "Do not add tables, columns, or templates. " +

  "Keep customer verification and reset emails unchanged.";

// ======================================================
// 7. Users Module
// Interface follows the N5 registry from PR #16
// ======================================================

export const usersModule = {
  service: "core",

  routes: [
    // --------------------------------------------------
    // GET /me
    // --------------------------------------------------

    {
      method: "get",

      path: "/me",

      operation: userOperation(
        "get_me",

        "Get profile",

        "Return the current user's fullName, email, and phone for autofill; " +
          "exclude hashes and tokens.",
      ),

      responses: {
        200: successResponse(
          200,
          schemas.userSchema,
          DEMO_CUSTOMER,
        ),

        ...errorResponses(
          READ_ERRORS,
        ),
      },
    },

    // --------------------------------------------------
    // PUT /me
    // --------------------------------------------------

    {
      method: "put",

      path: "/me",

      operation: userOperation(
        "put_me",

        "Update profile",

        "Update only fullName and phone. Profile phone may be null; " +
          "checkout requires a phone number.",
      ),

      body: schemas.updateMeSchema,

      bodyExample: {
        fullName: "Linh Nguyen",
        phone: "0900000000",
      },

      responses: {
        200: successResponse(
          200,
          schemas.userSchema,
          DEMO_CUSTOMER,
        ),

        ...errorResponses(
          WRITE_ERRORS,
        ),
      },
    },

    // --------------------------------------------------
    // PUT /me/password
    // --------------------------------------------------

    {
      method: "put",

      path: "/me/password",

      operation: userOperation(
        "put_me_password",

        "Change own password",

        "Active users (Customer/Staff/Manager/Admin) " +
          "can change their own password using currentPassword/newPassword. " +

          "Verify the current password with bcrypt under the user lock; " +
          "an incorrect password returns 401 INVALID_CREDENTIALS. " +

          "On success, return 200 with data.updated=true and " +
          "clear the refresh cookie as on logout; " +

          "the client clears access tokens, session data, and cache, " +
          "then requires a new login. " +

          "Do not automatically refresh or retry on INVALID_CREDENTIALS. " +

          PASSWORD_MUTATION_POLICY,

        {
          "x-error-codes": {
            401: [
              "UNAUTHENTICATED",
              "INVALID_CREDENTIALS",
            ],
          },
        },
      ),

      body: schemas.changePasswordSchema,

      bodyExample: {
        currentPassword: "demo-old-pass-123",
        newPassword: "demo-new-pass-456",
      },

      responses: {
        200: successResponse(
          200,
          schemas.passwordUpdatedSchema,

          {
            updated: true,
          },

          CLEAR_COOKIE_HEADERS,
        ),

        ...errorResponses(
          CHANGE_PASSWORD_ERRORS,

          CHANGE_PASSWORD_ERROR_OVERRIDES,
        ),
      },
    },

    // --------------------------------------------------
    // GET /admin/users
    // --------------------------------------------------

    {
      method: "get",

      path: "/admin/users",

      operation: adminOperation(
        "get_admin_users",

        "List accounts",

        "System-wide Admin access; " +
          "filter by role/cinemaId and " +
          "sort by created_at DESC, then id.",

        {
          parameters: LIST_USERS_PARAMETERS,
        },
      ),

      responses: {
        200: successResponse(
          200,
          schemas.listUsersResponseSchema,
          DEMO_USER_LIST,
        ),

        ...errorResponses(
          READ_ERRORS,
        ),
      },
    },

    // --------------------------------------------------
    // POST /admin/users
    // --------------------------------------------------

    {
      method: "post",

      path: "/admin/users",

      operation: adminOperation(
        "post_admin_users",

        "Create Staff/Manager account",

        "Admin creates active Staff/Manager accounts directly, " +
          "hashes the initial password with bcrypt, and allows immediate login; " +

          "do not use a staff activation email. " +

          "emailVerified remains false until verification, " +
          "which does not block Staff/Manager login.",

        {
          tags: ["admin"],

          "x-error-codes": {
            409: [
              "EMAIL_ALREADY_EXISTS",
              "CINEMA_INACTIVE",
            ],
          },
        },
      ),

      body: schemas.createStaffSchema,

      bodyExample: {
        email: "staff@example.test",
        fullName: "Staff Member",
        role: "staff",
        cinemaId: CINEMA_ID,
        password: "demo-staff-pass-123",
      },

      responses: {
        201: successResponse(
          201,
          schemas.userSchema,
          DEMO_STAFF,
        ),

        ...errorResponses(
          WRITE_ERRORS,

          CREATE_STAFF_ERROR_OVERRIDES,
        ),
      },
    },

    // --------------------------------------------------
    // PUT /admin/users/{userId}/access
    // --------------------------------------------------

    {
      method: "put",

      path: "/admin/users/{userId}/access",

      operation: adminOperation(
        "put_admin_users_userId_access",

        "Change role and cinema scope",

        "Customer/Admin roles cannot be changed; " +
          "Staff and Manager roles can be switched when the cinema is active; " +

          "Customer/Admin must have cinemaId=null; " +
          "do not disable the last active admin. " +

          "Changing role, cinema, or disabled status increments auth_version " +
          "and revokes refresh tokens.",

        {
          parameters: [
            USER_ID_PARAMETER,
          ],

          "x-error-codes": {
            409: [
              "ROLE_TRANSITION_NOT_ALLOWED",
              "LAST_ADMIN",
              "CINEMA_INACTIVE",
            ],
          },
        },
      ),

      body: schemas.updateUserAccessSchema,

      bodyExample: {
        role: "manager",
        cinemaId: CINEMA_ID,
        disabled: false,
      },

      responses: {
        200: successResponse(
          200,
          schemas.userSchema,
          DEMO_MANAGER,
        ),

        ...errorResponses(
          WRITE_ERRORS,

          UPDATE_ACCESS_ERROR_OVERRIDES,
        ),
      },
    },

    // --------------------------------------------------
    // PUT /admin/users/{userId}/password
    // --------------------------------------------------

    {
      method: "put",

      path: "/admin/users/{userId}/password",

      operation: adminOperation(
        "put_admin_users_userId_password",

        "Admin resets a Staff/Manager password",

        "Only an active Admin can reset a Staff/Manager password " +
          "by userId with newPassword; " +

          "the target's current password is not required. " +

          "A Customer/Admin target returns 403 FORBIDDEN; " +
          "a missing target returns 404 NOT_FOUND. " +

          "A disabled target's password can be reset " +
          "without automatically unlocking the account. " +

          "On success, return 200 with data.updated=true " +
          "without clearing the Admin session. " +

          PASSWORD_MUTATION_POLICY,

        {
          parameters: [
            USER_ID_PARAMETER,
          ],
        },
      ),

      body: schemas.adminResetPasswordSchema,

      bodyExample: {
        newPassword: "demo-staff-reset-456",
      },

      responses: {
        200: successResponse(
          200,
          schemas.passwordUpdatedSchema,

          {
            updated: true,
          },
        ),

        ...errorResponses(
          ADMIN_RESET_PASSWORD_ERRORS,

          ADMIN_RESET_PASSWORD_ERROR_OVERRIDES,
        ),
      },
    },
  ],
};
