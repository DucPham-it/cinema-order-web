import { createHmac } from "node:crypto";

export function webhookSignature(secret, timestamp, bytes) {
  return createHmac("sha256", secret).update(timestamp + ".", "ascii").update(bytes).digest("hex");
}
