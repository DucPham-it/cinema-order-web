import { randomUUID } from "node:crypto";
import { createOutboxCrypto } from "../credentials/crypto.js";

const ACTION_PATHS = {
  verify_email: "/verify-email",
  reset_password: "/reset-password",
};

export function canReceiveEmail(user, purpose) {
  if (!user || user.role !== "customer" || user.disabled_at != null) return false;
  if (purpose === "verify_email") return user.email_verified_at == null;
  return purpose === "reset_password" && user.email_verified_at != null;
}

export function createEmailActions({ webOrigin, env = process.env }) {
  const { encryptOutboxAction } = createOutboxCrypto(env);
  const origin = new URL(webOrigin).origin;

  function createEvent(recipient, { token, row }) {
    const id = randomUUID();
    const template = row.purpose;
    const url = new URL(ACTION_PATHS[template], origin);
    url.searchParams.set("token", token);

    return {
      id,
      kind: "notification.send",
      dedup_key: row.id,
      payload: {
        template,
        recipient,
        emailTokenId: row.id,
        expiresAt: row.expires_at.toISOString(),
        envelope: encryptOutboxAction(id, template, url.href),
      },
    };
  }

  return { createEvent };
}
