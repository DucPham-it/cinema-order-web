import { timingSafeEqual } from "node:crypto";
import { paymentEvent } from "../../../../../packages/contracts/schemas/payment.js";
import { AppError } from "../../../../../packages/server/http.js";
import { webhookSignature } from "../../../../../packages/server/webhook-signature.js";

export function parseSignedPaymentEvent(req, secret, now) {
  const timestamp = req.get("X-Webhook-Timestamp") ?? "";
  const signature = req.get("X-Webhook-Signature") ?? "";
  if (!Buffer.isBuffer(req.body) || !/^\d{1,12}$/.test(timestamp) ||
      Math.abs(Math.floor(now / 1000) - Number(timestamp)) > 300 || !/^[a-f0-9]{64}$/i.test(signature) ||
      !timingSafeEqual(Buffer.from(signature, "hex"), Buffer.from(webhookSignature(secret, timestamp, req.body), "hex"))) {
    throw new AppError(401, "INVALID_WEBHOOK_SIGNATURE", "Chữ ký webhook không hợp lệ");
  }

  let payload;
  try {
    payload = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(req.body));
  } catch {
    throw new AppError(400, "INVALID_JSON", "JSON không hợp lệ");
  }
  return paymentEvent.parse(payload);
}
