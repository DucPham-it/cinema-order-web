import bcrypt from "bcrypt";
import { AppError } from "../../../../../packages/server/http.js";

const PASSWORD_COST = 12;

export const invalidCredentials = () =>
  new AppError(401, "INVALID_CREDENTIALS", "Invalid credentials");

export function hashPassword(password) {
  return bcrypt.hash(password, PASSWORD_COST);
}

// The login and current-password schemas accept more than bcrypt can compare.
export function assertPasswordLength(password) {
  if (Buffer.byteLength(password, "utf8") > 72) throw invalidCredentials();
}

export async function checkPassword(password, hash) {
  if (!(await bcrypt.compare(password, hash))) throw invalidCredentials();
}

// Both reset and self-service changes must hold the user lock until commit.
export async function replacePassword(repository, trx, userId, hash, now) {
  await repository.updatePassword(trx, userId, hash);
  await repository.invalidateOpenEmailTokens(trx, userId, "reset_password", now);
  await repository.revokeAllRefreshSessions(trx, userId, now);
}
