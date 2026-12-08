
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

// Validate and decode a base64 key.
function decodeKey(raw, name, exact = true) {
  if (
    typeof raw !== "string" ||
    !/^[A-Za-z0-9+/]+={0,2}$/.test(raw)
  ) {
    throw new Error(`Invalid configuration: ${name}`);
  }

  const bytes = Buffer.from(raw, "base64");

  const canonical =
    bytes.toString("base64").replace(/=+$/, "") ===
    raw.replace(/=+$/, "");

  if (
    !canonical ||
    (exact ? bytes.length !== 32 : bytes.length < 32)
  ) {
    throw new Error(`Invalid configuration: ${name}`);
  }

  return bytes;
}

function versionOf(raw) {
  if (
    !/^[1-9][0-9]*$/.test(String(raw)) ||
    !Number.isSafeInteger(Number(raw))
  ) {
    throw new Error("Invalid credential key version");
  }

  return Number(raw);
}

// Hash the token before storing it in the database.
export function hashCredential(token) {
  return createHash("sha256")
    .update(token, "utf8")
    .digest("hex");
}

// Verify the credential without comparing strings directly.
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


export function issueTicketPublicCode() {
  return Array.from(
    { length: 5 },
    () => TICKET_ALPHABET[randomInt(TICKET_ALPHABET.length)],
  ).join("");
}

export function normalizeQrTokenInput(raw) {
  if (
    typeof raw !== "string" ||
    raw.length < 8 ||
    raw.length > 64
  ) {
    throw new AppError(
      422,
      "VALIDATION_ERROR",
      "Invalid input",
    );
  }

  const normalized = raw
    .replace(/[-\s]/g, "")
    .toUpperCase();

  if (!QR_TOKEN_REGEX.test(normalized)) {
    throw new AppError(
      422,
      "VALIDATION_ERROR",
      "Invalid input",
    );
  }

  return normalized;
}

export function createCredentialCrypto(env = process.env) {
  const activeKeyVersion = versionOf(
    env.CORE_CREDENTIAL_ACTIVE_KEY_VERSION,
  );

  let parsed;

  try {
    parsed = JSON.parse(env.CORE_CREDENTIAL_KEYS_JSON);
  } catch {
    throw new Error(
      "Invalid configuration: CORE_CREDENTIAL_KEYS_JSON",
    );
  }

  if (
    !parsed ||
    typeof parsed !== "object" ||
    Array.isArray(parsed)
  ) {
    throw new Error(
      "Invalid configuration: CORE_CREDENTIAL_KEYS_JSON",
    );
  }

  const keys = new Map(
    Object.entries(parsed).map(([version, key]) => [
      versionOf(version),
      decodeKey(key, "CORE_CREDENTIAL_KEYS_JSON"),
    ]),
  );

  if (!keys.has(activeKeyVersion)) {
    throw new Error("Active credential key missing");
  }

  
  const ticketSecret = decodeKey(
    env.TICKET_SECRET,
    "TICKET_SECRET",
    false,
  );

  if (
    [...keys.values()].some(
      (key) => key.equals(ticketSecret),
    )
  ) {
    throw new Error(
      "TICKET_SECRET must be independent of credential keys",
    );
  }

  function issueCredential(
    purpose,
    id,
    keyVersion = activeKeyVersion,
  ) {
    if (
      !["hold", "booking"].includes(purpose) ||
      typeof id !== "string" ||
      !UUID_REGEX.test(id)
    ) {
      throw new TypeError("Invalid credential purpose or id");
    }

    const version = versionOf(keyVersion);
    const key = keys.get(version);

    if (!key) {
      throw new AppError(
        503,
        "SERVICE_UNAVAILABLE",
        "Service temporarily unavailable",
      );
    }

    const input =
      `cinema:v1:${purpose}:${id.toLowerCase()}:${version}`;

    const token = createHmac("sha256", key)
      .update(input, "utf8")
      .digest("base64url");

    return {
      token,
      tokenHash: hashCredential(token),
      keyVersion: version,
    };
  }

  // Derive the ticket token from five public characters and three HMAC characters.
  function deriveTicketQrToken(publicCode) {
    if (
      typeof publicCode !== "string" ||
      !PUBLIC_CODE_REGEX.test(publicCode)
    ) {
      throw new TypeError("Invalid ticket public code");
    }

    const digest = createHmac("sha256", ticketSecret)
      .update(publicCode, "utf8")
      .digest("hex");

    // Interpret the full digest as an unsigned BigInt.
    let value = BigInt(`0x${digest}`) % (27n ** 3n);

    let signature = "";

    for (let i = 0; i < 3; i++) {
      const index = Number(value % 27n);

      signature = TICKET_ALPHABET[index] + signature;

      value /= 27n;
    }

    return publicCode + signature;
  }

  // Verify the ticket token's HMAC signature.
  function verifyTicketSignature(publicCode, signature) {
    if (
      typeof publicCode !== "string" ||
      !PUBLIC_CODE_REGEX.test(publicCode) ||
      typeof signature !== "string" ||
      !SIGNATURE_REGEX.test(signature)
    ) {
      return false;
    }

    const expected = deriveTicketQrToken(publicCode).slice(5);

    return timingSafeEqual(
      Buffer.from(expected, "utf8"),
      Buffer.from(signature, "utf8"),
    );
  }

  return Object.freeze({
    activeKeyVersion,
    issueCredential,
    hashCredential,
    verifyCredentialHash,
    issueTicketPublicCode,
    deriveTicketQrToken,
    verifyTicketSignature,
    normalizeQrTokenInput,
  });
}
