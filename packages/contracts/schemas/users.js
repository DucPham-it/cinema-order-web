
import { z } from "zod";

export const uuidSchema = z.guid();

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email()
  .max(254);

export const fullNameSchema = z
  .string()
  .trim()
  .min(1)
  .max(100);

export const phoneSchema = z
  .string()
  .regex(/^\+?[0-9]{8,15}$/)
  .nullable();

export const roleSchema = z.enum([
  "customer",
  "staff",
  "manager",
  "admin",
]);

export const staffRoleSchema = z.enum([
  "staff",
  "manager",
]);

// Bcrypt processes at most 72 UTF-8 bytes.
// TextEncoder is available in both Node.js and browsers.
export const passwordSchema = z
  .string()
  .min(8)
  .max(72)
  .refine(
    (value) =>
      new TextEncoder().encode(value).length <= 72,
    {
      message: "Password must not exceed 72 UTF-8 bytes",
    },
  )
  .describe(
    "At least 8 characters and at most 72 UTF-8 bytes (Zod refinement).",
  );
// Password used for login or current-password verification
export const loginPasswordSchema = z
  .string()
  .min(1)
  .max(1024);

// User DTO returned to the client
export const userSchema = z.strictObject({
  id: uuidSchema,
  fullName: z.string().min(1).max(100),
  email: z.email().max(254),
  phone: phoneSchema,
  role: roleSchema,
  cinemaId: uuidSchema.nullable(),
  emailVerified: z.boolean(),
  disabled: z.boolean(),
});

// PUT /me
export const updateMeSchema = z.strictObject({
  fullName: fullNameSchema,
  phone: phoneSchema,
});

// POST /admin/users
export const createStaffSchema = z.strictObject({
  email: emailSchema,
  fullName: fullNameSchema,
  role: staffRoleSchema,
  cinemaId: uuidSchema,
  phone: phoneSchema.optional(),
  password: passwordSchema
  .describe(
    "Required; at most 72 UTF-8 bytes according to Zod; " +
    "bcrypt hash on the server; never log, store, or return the plaintext password.",
  )
});

// GET /admin/users
export const listUsersQuerySchema = z.strictObject({
  role: roleSchema.optional(),
  cinemaId: uuidSchema.optional(),

  page: z.coerce
    .number()
    .int()
    .min(1)
    .max(1_000_000)
    .default(1),

  pageSize: z.coerce
    .number()
    .int()
    .min(1)
    .max(100)
    .default(20),
});

export const paginationSchema = z.strictObject({
  page: z.number().int().min(1).max(1_000_000),
  pageSize: z.number().int().min(1).max(100),
  total: z.number().int().nonnegative()
    .max(Number.MAX_SAFE_INTEGER),
});

export const listUsersResponseSchema = z.strictObject({
  items: z.array(userSchema),
  pagination: paginationSchema,
});

// PUT /admin/users/:userId/access
export const updateUserAccessSchema = z
  .strictObject({
    role: roleSchema,
    cinemaId: uuidSchema.nullable(),
    disabled: z.boolean(),
  })
  .superRefine((data, ctx) => {
    const requiresCinema =
      data.role === "staff" ||
      data.role === "manager";

    if (requiresCinema && data.cinemaId === null) {
      ctx.addIssue({
        code: "custom",
        path: ["cinemaId"],
        message: "Staff and Manager require a cinema",
      });
    }

    if (!requiresCinema && data.cinemaId !== null) {
      ctx.addIssue({
        code: "custom",
        path: ["cinemaId"],
        message: "Customer and Admin cannot have a cinema",
      });
    }
  });

// Path parameters
export const userIdParamsSchema = z.strictObject({
  userId: uuidSchema,
});

// PUT /me/password
export const changePasswordSchema = z.strictObject({
  currentPassword: loginPasswordSchema.meta({
    writeOnly: true,
    description: "Verify with bcrypt according to the login policy.",
  }),

  newPassword: passwordSchema.meta({
    writeOnly: true,
  }),
});

export const adminResetPasswordSchema = z.strictObject({
  newPassword: passwordSchema.meta({
    writeOnly: true,
  }),
});

export const passwordUpdatedSchema = z.strictObject({
  updated: z.literal(true),
});
