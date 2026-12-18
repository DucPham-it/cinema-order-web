
import { describe, it, expect } from "vitest";
import { createHmac } from "node:crypto";

import {
  createCredentialCrypto,
  createOutboxCrypto,
  validateCoreSecrets,
  normalizeQrTokenInput,
  verifyCredentialHash,
} from "../src/modules/credentials/crypto.js";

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


describe("W3-N1-AC15: Credential and ticket validation", () => {
  const crypto = createCredentialCrypto(env);

  it.each(["hold", "booking"])(
    "rejects invalid UUID for %s",
    (purpose) => {
      expect(() =>
        crypto.issueCredential(purpose, "invalid-uuid"),
      ).toThrow(TypeError);

      expect(() =>
        crypto.issueCredential(purpose, ""),
      ).toThrow(TypeError);
    },
  );

  it.each(["hold", "booking"])(
    "normalizes UUID casing for %s",
    (purpose) => {
      const id = "abcdefab-1234-4000-8000-abcdefabcdef";

      const lower = crypto.issueCredential(purpose, id);
      const upper = crypto.issueCredential(
        purpose,
        id.toUpperCase(),
      );

      expect(lower).toEqual(upper);
    },
  );

  it.each([
    ["ABCDE", "ABCDE8P3"],
    ["EDCBA", "EDCBA463"],
    ["XY789", "XY789DHJ"],
  ])(
    "derives the expected HMAC base27 ticket for %s",
    (publicCode, expected) => {
      const token =
        crypto.deriveTicketQrToken(publicCode);

      expect(token).toBe(expected);

      expect(
        crypto.verifyTicketSignature(
          publicCode,
          expected.slice(5),
        ),
      ).toBe(true);
    },
  );

  it("rejects malformed ticket public codes", () => {
    for (const code of [
      "ABCD",
      "ABCDEF",
      "ABCD0",
      "",
      null,
    ]) {
      expect(() =>
        crypto.deriveTicketQrToken(code),
      ).toThrow(TypeError);
    }
  });

  it("normalizes and verifies a formatted ticket", () => {
    const normalized =
      normalizeQrTokenInput(" abcd-e8p3 ");

    expect(normalized).toBe("ABCDE8P3");

    expect(
      crypto.verifyTicketSignature(
        normalized.slice(0, 5),
        normalized.slice(5),
      ),
    ).toBe(true);
  });
});


describe("W3-N1-AC16: Fixed keys and fail-closed", () => {
  it("preserves booking credentials after restart", () => {
    const first = createCredentialCrypto(env);
    const restarted = createCredentialCrypto({ ...env });

    expect(
      restarted.issueCredential("booking", ID),
    ).toEqual(
      first.issueCredential("booking", ID),
    );
  });

  it("rejects an existing ticket with a different secret", () => {
    const original = createCredentialCrypto(env);

    const changed = createCredentialCrypto({
      ...env,
      TICKET_SECRET: Buffer.alloc(32, 4).toString("base64"),
    });

    const token = original.deriveTicketQrToken("ABCDE");

    expect(
      changed.verifyTicketSignature(
        token.slice(0, 5),
        token.slice(5),
      ),
    ).toBe(false);
  });

  it.each(["verify_email", "reset_password"])(
    "decrypts the original %s link after restart",
    (template) => {
      const original = createOutboxCrypto(env);
      const restarted = createOutboxCrypto({ ...env });

      const actionUrl =
        "https://example.test/action?token=test-only";

      const envelope = original.encryptOutboxAction(
        ID,
        template,
        actionUrl,
      );

      expect(
        restarted.decryptOutboxAction(
          ID,
          template,
          envelope,
        ),
      ).toBe(actionUrl);

      expect(JSON.stringify(envelope))
        .not.toContain(actionUrl);
    },
  );

  it("rejects an incorrect outbox key", () => {
    const original = createOutboxCrypto(env);

    const wrong = createOutboxCrypto({
      ...env,
      CORE_OUTBOX_KEY: Buffer.alloc(32, 5).toString("base64"),
    });

    const envelope = original.encryptOutboxAction(
      ID,
      "verify_email",
      "https://example.test/verify?token=test-only",
    );

    expect(() =>
      wrong.decryptOutboxAction(
        ID,
        "verify_email",
        envelope,
      ),
    ).toThrow();
  });

  it("rejects a tampered authentication tag", () => {
    const crypto = createOutboxCrypto(env);

    const envelope = crypto.encryptOutboxAction(
      ID,
      "verify_email",
      "https://example.test/verify?token=test-only",
    );

    const tag = Buffer.from(envelope.tag, "base64");

    tag[0] ^= 1;

    expect(() =>
      crypto.decryptOutboxAction(
        ID,
        "verify_email",
        {
          ...envelope,
          tag: tag.toString("base64"),
        },
      ),
    ).toThrow();
  });

  it("rejects incorrect AAD", () => {
    const crypto = createOutboxCrypto(env);

    const envelope = crypto.encryptOutboxAction(
      ID,
      "verify_email",
      "https://example.test/verify?token=test-only",
    );

    const wrongId =
      "00000000-0000-4000-8000-000000000002";

    expect(() =>
      crypto.decryptOutboxAction(
        wrongId,
        "verify_email",
        envelope,
      ),
    ).toThrow();

    expect(() =>
      crypto.decryptOutboxAction(
        ID,
        "reset_password",
        envelope,
      ),
    ).toThrow();
  });
});