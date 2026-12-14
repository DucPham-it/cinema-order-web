import { AppError } from "../../../../../packages/server/http.js";

export function remainingRefreshMs(expiresAt, now) {
  const remaining = new Date(expiresAt).getTime() - now.getTime();

  // Express rounds Max-Age down to whole seconds. Zero deletes the cookie.
  if (!Number.isFinite(remaining) || remaining < 1000) {
    throw new AppError(401, "UNAUTHENTICATED", "Invalid refresh token");
  }

  return remaining;
}
