
import { z } from "zod";

import {
  emailSchema,
  fullNameSchema,
  passwordSchema,
  loginPasswordSchema,
  userSchema,
} from "./users.js";

export const emailTokenSchema = z
  .string()
  .min(32)
  .max(512);

// POST /auth/register
export const registerSchema = z.strictObject({
  email: emailSchema,
  password: passwordSchema,
  fullName: fullNameSchema,
});

// POST /auth/login
export const loginSchema = z.strictObject({
  email: emailSchema,
  password: loginPasswordSchema,
});

// POST /auth/google
export const googleLoginSchema = z.strictObject({
  credential: z.string().min(1).max(8192),
});

export const googleChallengeResponseSchema =
  z.strictObject({
    nonce: z.string().regex(/^[a-f0-9]{64}$/),
    expiresIn: z.literal(300),
});

// POST /auth/email-verifications
export const verifyEmailSchema = z.strictObject({
  token: emailTokenSchema,
});

// POST /auth/email-verification-requests
export const resendVerificationSchema = z.strictObject({
  email: emailSchema,
});

// POST /auth/password-reset-requests
export const requestPasswordResetSchema = z.strictObject({
  email: emailSchema,
});

// POST /auth/password-resets
export const resetPasswordSchema = z.strictObject({
  token: emailTokenSchema,
  newPassword: passwordSchema,
});

// Response data: HTTP 202
export const acceptedSchema = z.strictObject({
  accepted: z.boolean(),
});

// Verify email response
export const verifiedSchema = z.strictObject({
  verified: z.boolean(),
});

// Reset password response
export const resetPasswordResponseSchema = z.strictObject({
  updated: z.boolean(),
});

// Login response
export const loginResponseSchema = z.strictObject({
  accessToken: z.string().min(1).max(4096),
  expiresIn: z.literal(900),
  user: userSchema,
});

// Refresh response
export const refreshResponseSchema = z.strictObject({
  accessToken: z.string().min(1).max(500),
  expiresIn: z.number().int().min(0).max(2147483647),
});

// Logout response
export const logoutResponseSchema = z.strictObject({
  loggedOut: z.boolean(),
});
