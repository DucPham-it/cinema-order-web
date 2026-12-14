import { createHash, createHmac, createPrivateKey, createPublicKey, timingSafeEqual } from "node:crypto";
import { readFileSync } from "node:fs";
import { jwtVerify, SignJWT } from "jose";
import { AppError } from "./http.js";

const digest = value => createHash("sha256").update(value).digest();

export function readServiceKey(env, name, privateKey = false) {
  const pem = env[name]?.replaceAll("\\n", "\n") ||
    (env[name + "_FILE"] && readFileSync(env[name + "_FILE"], "utf8"));
  if (!pem) throw new Error("Missing " + name + " or " + name + "_FILE");
  const key = privateKey ? createPrivateKey(pem) : createPublicKey(pem);
  if (key.asymmetricKeyType !== "ed25519") throw new Error(name + " must use Ed25519");
  return key;
}

export function readTransportSecret(env, name) {
  const value = env[name];
  if (!value || Buffer.byteLength(value) < 32) throw new Error("Set " + name + " to at least 32 bytes");
  return value;
}

export function createServiceGuard({ apiKey, publicKey, issuer, audience, scope }) {
  const expected = digest(apiKey);
  return async (req, _res, next) => {
    const token = /^Bearer ([^ ]+)$/i.exec(req.get("Authorization") ?? "")?.[1];
    if (!token || !timingSafeEqual(digest(req.get("X-API-Key") ?? ""), expected)) {
      throw new AppError(401, "SERVICE_AUTH_REQUIRED", "Thiếu xác thực dịch vụ");
    }
    let payload;
    try {
      ({ payload } = await jwtVerify(token, publicKey, {
        algorithms: ["EdDSA"], issuer, audience, requiredClaims: ["iat", "exp"], maxTokenAge: 60,
      }));
      if (payload.exp <= payload.iat || payload.exp - payload.iat > 60) throw new Error("Invalid token lifetime");
    } catch {
      throw new AppError(401, "INVALID_SERVICE_TOKEN", "Token dịch vụ không hợp lệ");
    }
    if (typeof payload.scope !== "string" || !payload.scope.split(" ").includes(scope)) {
      throw new AppError(403, "SERVICE_SCOPE_REQUIRED", "Dịch vụ chưa có quyền thực hiện thao tác");
    }
    next();
  };
}

export function serviceToken({ privateKey, issuer, audience, scope, seconds }) {
  return new SignJWT({ scope }).setProtectedHeader({ alg: "EdDSA", typ: "JWT" })
    .setIssuer(issuer).setAudience(audience).setIssuedAt(seconds).setExpirationTime(seconds + 60)
    .sign(privateKey);
}

export function webhookSignature(secret, timestamp, bytes) {
  return createHmac("sha256", secret).update(timestamp + ".", "ascii").update(bytes).digest("hex");
}

export function verifyWebhook(req, secret, now) {
  const timestamp = req.get("X-Webhook-Timestamp") ?? "";
  const signature = req.get("X-Webhook-Signature") ?? "";
  if (!Buffer.isBuffer(req.body) || !/^\d{1,12}$/.test(timestamp) ||
      Math.abs(Math.floor(now / 1000) - Number(timestamp)) > 300 || !/^[a-f0-9]{64}$/i.test(signature) ||
      !timingSafeEqual(Buffer.from(signature, "hex"), Buffer.from(webhookSignature(secret, timestamp, req.body), "hex"))) {
    throw new AppError(401, "INVALID_WEBHOOK_SIGNATURE", "Chữ ký webhook không hợp lệ");
  }
}
