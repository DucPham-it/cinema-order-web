
import {
  createHash,
  createHmac,
  randomInt,
  timingSafeEqual,
} from "node:crypto";

import { AppError } from "../../../../../packages/server/http.js";

export const TICKET_ALPHABET =
  "ABCDEFGHJKMNPQRTUVWXY346789";

const PUBLIC_CODE_REGEX =
  /^[ABCDEFGHJKMNPQRTUVWXY346789]{5}$/;

const SIGNATURE_REGEX =
  /^[ABCDEFGHJKMNPQRTUVWXY346789]{3}$/;

const QR_TOKEN_REGEX =
  /^[ABCDEFGHJKMNPQRTUVWXY346789]{8}$/;

const UUID_REGEX =
  /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

// Validate the base64 secret and its decoded length.
function decodeKey(raw, name, exact = true) {
  if (
    typeof raw !== "string" ||
    !/^[A-Za-z0-9+/]+={0,2}$/.test(raw)
  ) {
    throw new Error(`Invalid configuration: ${name}`);
  }

  const key = Buffer.from(raw, "base64");

  const canonical =
    key.toString("base64").replace(/=+$/, "") ===
    raw.replace(/=+$/, "");

  if (
    !canonical ||
    (exact ? key.length !== 32 : key.length < 32)
  ) {
    throw new Error(`Invalid configuration: ${name}`);
  }

  return key;
}

function assertIndependentKeys(keys) {
  for (let i = 0; i < keys.length; i++) {
    for (let j = i + 1; j < keys.length; j++) {
      if (keys[i].equals(keys[j])) {
        throw new Error("Core secrets must be independent");
      }
    }
  }
}

// AC15: Validate all three keys when Core starts.
export function validateCoreSecrets(env = process.env) {
  const credentialKey = decodeKey(
    env.CORE_CREDENTIAL_KEY,
    "CORE_CREDENTIAL_KEY",
  );

  const outboxKey = decodeKey(
    env.CORE_OUTBOX_KEY,
    "CORE_OUTBOX_KEY",
  );

  const ticketKey = decodeKey(
    env.TICKET_SECRET,
    "TICKET_SECRET",
    false,
  );

  assertIndependentKeys([
    credentialKey,
    outboxKey,
    ticketKey,
  ]);
}

// Hash the credential before storing it in the database.
export function hashCredential(token) {
  return createHash("sha256")
    .update(token, "utf8")
    .digest("hex");
}

// Verify a credential against its stored hash.
export function verifyCredentialHash(token, storedHash) {
  if (
    typeof token !== "string" ||
    token.length < 32 ||
    token.length > 512 ||
    typeof storedHash !== "string" ||
    !/^[0-9a-f]{64}$/.test(storedHash)
  ) {
    return false;
  }

  return timingSafeEqual(
    Buffer.from(hashCredential(token), "hex"),
    Buffer.from(storedHash, "hex"),
  );
}

// Generate a five-character random public code.
export function issueTicketPublicCode() {
  return Array.from(
    { length: 5 },
    () => TICKET_ALPHABET[
      randomInt(TICKET_ALPHABET.length)
    ],
  ).join("");
}

// Normalize a ticket code entered or pasted by staff.
export function normalizeQrTokenInput(raw) {
  if (
    typeof raw !== "string" ||
    raw.length < 8 ||
    raw.length > 64
  ) {
    throw new AppError(
      422,
      "VALIDATION_ERROR",
      "Dữ liệu không hợp lệ",
    );
  }

  const normalized = raw
    .toUpperCase()
    .replace(/[-\s]/g, "");

  if (!QR_TOKEN_REGEX.test(normalized)) {
    throw new AppError(
      422,
      "VALIDATION_ERROR",
      "Dữ liệu không hợp lệ",
    );
  }

  return normalized;
}

export function createCredentialCrypto(env = process.env) {
  const credentialKey = decodeKey(
    env.CORE_CREDENTIAL_KEY,
    "CORE_CREDENTIAL_KEY",
  );

  const ticketKey = decodeKey(
    env.TICKET_SECRET,
    "TICKET_SECRET",
    false,
  );

  assertIndependentKeys([
    credentialKey,
    ticketKey,
  ]);

  // Create or recreate a hold token or booking code.
  function issueCredential(purpose, id) {
    if (
      !["hold", "booking"].includes(purpose) ||
      typeof id !== "string" ||
      !UUID_REGEX.test(id)
    ) {
      throw new TypeError(
        "Invalid credential purpose or id",
      );
    }

    // v1 identifies the format namespace, not a key version.
    const input =
      `cinema:v1:${purpose}:${id.toLowerCase()}`;

    const token = createHmac("sha256", credentialKey)
      .update(input, "utf8")
      .digest("base64url");

    return {
      token,
      tokenHash: hashCredential(token),
    };
  }

  // Recreate the ticket code from five public and three HMAC characters.
  function deriveTicketQrToken(publicCode) {
    if (
      typeof publicCode !== "string" ||
      !PUBLIC_CODE_REGEX.test(publicCode)
    ) {
      throw new TypeError("Invalid ticket public code");
    }

    const digest = createHmac("sha256", ticketKey)
      .update(publicCode, "utf8")
      .digest("hex");

    let value = BigInt(`0x${digest}`) % (27n ** 3n);

    let signature = "";

    for (let i = 0; i < 3; i++) {
      const index = Number(value % 27n);

      signature = TICKET_ALPHABET[index] + signature;

      value /= 27n;
    }

    return publicCode + signature;
  }

  // Verify the ticket code's HMAC signature.
  function verifyTicketSignature(publicCode, signature) {
    if (
      typeof publicCode !== "string" ||
      !PUBLIC_CODE_REGEX.test(publicCode) ||
      typeof signature !== "string" ||
      !SIGNATURE_REGEX.test(signature)
    ) {
      return false;
    }

    const expected =
      deriveTicketQrToken(publicCode).slice(5);

    return timingSafeEqual(
      Buffer.from(expected, "utf8"),
      Buffer.from(signature, "utf8"),
    );
  }

  return Object.freeze({
    issueCredential,
    hashCredential,
    verifyCredentialHash,
    issueTicketPublicCode,
    deriveTicketQrToken,
    verifyTicketSignature,
    normalizeQrTokenInput,
  });
}
