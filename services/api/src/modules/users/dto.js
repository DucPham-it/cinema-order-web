import {
  userSchema,
} from "../../../../../packages/contracts/schemas/users.js";

export function toUserDto(row) {
  const result = userSchema.safeParse({
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    phone: row.phone ?? null,
    role: row.role,
    cinemaId: row.cinema_id ?? null,
    emailVerified: row.email_verified_at != null,
    disabled: row.disabled_at != null,
  });

  if (!result.success) {
    // Invalid server output is a server error,
    // not a request validation error.
    throw new Error("Invalid User DTO");
  }

  return result.data;
}