import { createHash, createPublicKey, timingSafeEqual } from "node:crypto";
import { jwtVerify } from "jose";
import { AppError } from "../../../../../packages/server/http.js";

const digest = (value) => createHash("sha256").update(value).digest();

export function createServiceGuard({
  serviceKey,
  corePublicKey,
  issuer = "cinema-services",
}) {
  if (typeof serviceKey !== "string" || serviceKey.trim().length < 32) {
    throw new Error(
      "Set a random CORE_TO_NOTIFICATION_API_KEY " +
        "of at least 32 characters",
    );
  }

  if (!corePublicKey) {
    throw new Error("Set CORE_SERVICE_PUBLIC_KEY");
  }

  const publicKey = createPublicKey(
    corePublicKey.replaceAll("\\n", "\n"),
  );

  if (publicKey.asymmetricKeyType !== "ed25519") {
    throw new Error("Use an Ed25519 public key for Core");
  }

  const expected = digest(serviceKey);

  return async (req, _res, next) => {
    const actual = digest(req.get("X-API-Key") ?? "");

    const token =
      /^Bearer ([^ ]+)$/i.exec(
        req.get("Authorization") ?? "",
      )?.[1];

    if (!timingSafeEqual(actual, expected) || !token) {
      throw new AppError(
        401,
        "SERVICE_AUTH_REQUIRED",
        "Service authentication required",
      );
    }

    let payload;

    try {
      ({ payload } = await jwtVerify(token, publicKey, {
        algorithms: ["EdDSA"],
        issuer,
        audience: "cinema-notification",
        requiredClaims: ["iat", "exp"],
        maxTokenAge: "60s",
        clockTolerance: 5,
      }));

      if (
        !Number.isSafeInteger(payload.iat) ||
        !Number.isSafeInteger(payload.exp) ||
        payload.exp - payload.iat > 60 ||
        payload.exp <= payload.iat
      ) {
        throw new Error("Invalid token lifetime");
      }
    } catch {
      throw new AppError(
        401,
        "INVALID_SERVICE_TOKEN",
        "Invalid service token",
      );
    }

    if (
      typeof payload.scope !== "string" ||
      !payload.scope.split(" ").includes("notifications:send")
    ) {
      throw new AppError(
        403,
        "SERVICE_SCOPE_REQUIRED",
        "Notification scope required",
      );
    }

    next();
  };
}
