import { randomBytes, randomUUID } from "node:crypto";
import { hashCredential } from "../credentials/crypto.js";

const TOKEN_TTL_MS = {
  verify_email: 24 * 60 * 60 * 1000,
  reset_password: 30 * 60 * 1000,
};

export const hashEmailToken = hashCredential;

export function createEmailToken(userId, purpose, now) {
  if (!Object.hasOwn(TOKEN_TTL_MS, purpose)) {
    throw new TypeError("Invalid email token purpose");
  }
  const token = randomBytes(32).toString("base64url");

  const row = {
    id: randomUUID(),
    user_id: userId,
    purpose,
    token_hash: hashEmailToken(token),
    expires_at: new Date(
      now.getTime() + TOKEN_TTL_MS[purpose],
    ),
    used_at: null,
  };

  return { token, row };
}
