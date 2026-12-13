
import { describe, it, expect } from "vitest";
import { createHmac } from "node:crypto";

import {
  createCredentialCrypto,
  validateCoreSecrets,
  normalizeQrTokenInput,
  verifyCredentialHash,
} from "../src/modules/credentials/crypto.js";

const env = {
  CORE_CREDENTIAL_KEY:
    Buffer.alloc(32, 1).toString("base64"),

  CORE_OUTBOX_KEY:
    Buffer.alloc(32, 2).toString("base64"),

  TICKET_SECRET:
    Buffer.alloc(32, 3).toString("base64"),
};

const ID = "00000000-0000-4000-8000-000000000001";

describe("Core secret configuration", () => {
  it("accepts valid independent keys", () => {
    expect(() => validateCoreSecrets(env)).not.toThrow();
  });

  it.each([
    "CORE_CREDENTIAL_KEY",
    "CORE_OUTBOX_KEY",
    "TICKET_SECRET",
  ])("rejects missing or invalid %s", (name) => {
    expect(() =>
      validateCoreSecrets({
        ...env,
        [name]: "",
      }),
    ).toThrow();

    expect(() =>
      validateCoreSecrets({
        ...env,
        [name]: "invalid",
      }),
    ).toThrow();
  });

  it("rejects duplicate keys", () => {
    expect(() =>
      validateCoreSecrets({
        ...env,
        CORE_OUTBOX_KEY: env.CORE_CREDENTIAL_KEY,
      }),
    ).toThrow();
  });

  it.each(["JWT_ACCESS_SECRET", "PAYMENT_WEBHOOK_HMAC_SECRET"])(
    "keeps CORE_OUTBOX_KEY independent of %s",
    (name) => {
      expect(() => validateCoreSecrets({ ...env, [name]: env.CORE_OUTBOX_KEY })).toThrow();
    },
  );
});

describe("Hold and Booking credentials", () => {
  const crypto = createCredentialCrypto(env);

  it("generates the correct HMAC token", () => {
    const result = crypto.issueCredential("hold", ID);

    const expected = createHmac(
      "sha256",
      Buffer.from(env.CORE_CREDENTIAL_KEY, "base64"),
    )
      .update(`cinema:v1:hold:${ID}`)
      .digest("base64url");

    expect(result.token).toBe(expected);
    expect(result.token).toHaveLength(43);
    expect(result.tokenHash).toHaveLength(64);
    expect(result).not.toHaveProperty("keyVersion");
  });

  it("separates hold and booking purposes", () => {
    const hold = crypto.issueCredential("hold", ID);
    const booking = crypto.issueCredential("booking", ID);

    expect(hold.token).not.toBe(booking.token);
  });

  it("preserves credentials after restart", () => {
    const original = crypto.issueCredential("hold", ID);

    const restarted = createCredentialCrypto(env);

    expect(
      restarted.issueCredential("hold", ID),
    ).toEqual(original);
  });

  it("verifies correct and incorrect credentials", () => {
    const { token, tokenHash } =
      crypto.issueCredential("hold", ID);

    expect(
      verifyCredentialHash(token, tokenHash),
    ).toBe(true);

    expect(
      verifyCredentialHash("a".repeat(43), tokenHash),
    ).toBe(false);
  });

  it("rejects invalid purposes", () => {
    expect(() =>
      crypto.issueCredential("ticket", ID),
    ).toThrow();
  });
});

describe("Ticket credentials", () => {
  const crypto = createCredentialCrypto(env);

  it("generates canonical ticket codes", () => {
    const publicCode = crypto.issueTicketPublicCode();
    const token = crypto.deriveTicketQrToken(publicCode);

    expect(publicCode).toMatch(
      /^[ABCDEFGHJKMNPQRTUVWXY346789]{5}$/,
    );

    expect(token).toMatch(
      /^[ABCDEFGHJKMNPQRTUVWXY346789]{8}$/,
    );

    expect(token.startsWith(publicCode)).toBe(true);
  });

  it("preserves the ticket after restart", () => {
    const token = crypto.deriveTicketQrToken("ABCDE");

    const restarted = createCredentialCrypto(env);

    expect(
      restarted.deriveTicketQrToken("ABCDE"),
    ).toBe(token);
  });

  it("verifies the ticket signature", () => {
    const token = crypto.deriveTicketQrToken("ABCDE");

    expect(
      crypto.verifyTicketSignature(
        "ABCDE",
        token.slice(5),
      ),
    ).toBe(true);
  });

  it("rejects incorrect signatures", () => {
    const token = crypto.deriveTicketQrToken("ABCDE");

    const wrongSignature =
      (token[5] === "A" ? "B" : "A") +
      token.slice(6);

    expect(
      crypto.verifyTicketSignature(
        "ABCDE",
        wrongSignature,
      ),
    ).toBe(false);
  });

  it("normalizes ticket input", () => {
    expect(
      normalizeQrTokenInput(" abcd-efgh "),
    ).toBe("ABCDEFGH");
  });

  it("rejects invalid ticket input", () => {
    expect(() =>
      normalizeQrTokenInput("ABCD0000"),
    ).toThrow(
      expect.objectContaining({ status: 422 }),
    );
  });

  it("rejects an incorrect public code with the original signature", () => {
  const token = crypto.deriveTicketQrToken("ABCDE");

  const originalSignature = token.slice(5);
  const wrongPublicCode = "ABCDF";

  expect(
    crypto.verifyTicketSignature(
      wrongPublicCode,
      originalSignature,
    ),
  ).toBe(false);
});
});
