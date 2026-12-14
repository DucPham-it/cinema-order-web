import { randomBytes, randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { createOutboxCrypto } from "../src/modules/credentials/crypto.js";
import { createEmailActions } from "../src/modules/auth/email-actions.js";
import { createEmailToken } from "../src/modules/auth/email-token.js";

const env = { CORE_OUTBOX_KEY: randomBytes(32).toString("base64") };
const webOrigin = "https://cinema.example.test";
const email = "customer@example.test";

describe("Customer email action encryption", () => {
  it("uses a fresh IV, verifies the tag and binds the message to the event and purpose", () => {
    const { encryptOutboxAction } = createOutboxCrypto(env);
    const { decryptOutboxAction } = createOutboxCrypto(env);
    const id = randomUUID();
    const url = webOrigin + "/verify-email?token=example";
    const envelope = encryptOutboxAction(id, "verify_email", url);
    expect(encryptOutboxAction(id, "verify_email", url).iv).not.toBe(envelope.iv);
    expect(Buffer.from(envelope.iv, "base64")).toHaveLength(12);
    expect(Buffer.from(envelope.tag, "base64")).toHaveLength(16);
    expect(decryptOutboxAction(id, "verify_email", envelope)).toBe(url);
    expect(() => decryptOutboxAction(randomUUID(), "verify_email", envelope)).toThrow();
    expect(() => decryptOutboxAction(id, "reset_password", envelope)).toThrow();
    for (const field of ["iv", "ciphertext", "tag"]) {
      const bytes = Buffer.from(envelope[field], "base64");
      bytes[0] ^= 1;
      const changed = { ...envelope, [field]: bytes.toString("base64") };
      expect(() => decryptOutboxAction(id, "verify_email", changed)).toThrow();
    }
  });

  it("does not issue staff activation tokens", () => {
    expect(() => createEmailToken(randomUUID(), "activate_staff", new Date())).toThrow();
  });

  it.each(["verify_email", "reset_password"])("queues an encrypted link for %s", (purpose) => {
    const action = createEmailToken(randomUUID(), purpose, new Date());
    const event = createEmailActions({ webOrigin, env }).createEvent(email, action);
    expect(event).toMatchObject({
      kind: "notification.send",
      dedup_key: action.row.id,
      payload: { template: purpose, recipient: email, emailTokenId: action.row.id },
    });
    expect(JSON.stringify(event)).not.toContain(action.token);
    const { decryptOutboxAction } = createOutboxCrypto(env);
    const link = new URL(decryptOutboxAction(event.id, purpose, event.payload.envelope));
    expect(link.origin).toBe(webOrigin);
    expect(link.pathname).toBe(purpose === "verify_email" ? "/verify-email" : "/reset-password");
    expect(link.searchParams.get("token")).toBe(action.token);
  });
});
