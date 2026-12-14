import express from "express";
import { paymentEvent } from "../../../../../packages/contracts/schemas/payment.js";
import { AppError, send } from "../../../../../packages/server/http.js";
import { createServiceGuard, verifyWebhook } from "../../../../../packages/server/payment-transport.js";

export const paymentEventPath = "/internal/payment-events";

// Mount before express.json(). Booking applies economic identity checks and durable dedup in its transaction.
export function createPaymentEventRouter({ apiKey, publicKey, secret, issuer = "cinema-services", handlePaymentEvent, now = Date.now }) {
  const router = express.Router();
  const authorize = createServiceGuard({
    apiKey, publicKey, issuer, audience: "cinema-core", scope: "payment-events:write",
  });
  router.post(paymentEventPath, authorize, express.raw({ type: "application/json", limit: "100kb", inflate: false }),
    async (req, res) => {
      verifyWebhook(req, secret, now());
      let payload;
      try {
        payload = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(req.body));
      } catch {
        throw new AppError(400, "INVALID_JSON", "JSON không hợp lệ");
      }
      const event = paymentEvent.parse(payload);
      try {
        await handlePaymentEvent(event);
      } catch (error) {
        if (["57014", "ETIMEDOUT", "KnexTimeoutError"].includes(error.code ?? error.name)) {
          throw new AppError(500, "BOOKING_UNAVAILABLE", "Chưa thể xử lý sự kiện thanh toán");
        }
        if (error.status === 409) req.log.warn({ eventId: event.eventId }, "Payment event identity mismatch");
        throw error;
      }
      return send(res, 200, { accepted: true });
    },
  );
  return router;
}
