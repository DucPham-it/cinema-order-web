import express from "express";
import { AppError, send } from "../../../../../packages/server/http.js";
import { createServiceGuard } from "../../../../../packages/server/service-auth.js";
import { parseSignedPaymentEvent } from "./transport.js";

export const paymentEventPath = "/internal/payment-events";

// Mount before express.json(). Booking applies economic identity checks and durable dedup in its transaction.
export function createPaymentEventRouter({ apiKey, publicKey, secret, issuer = "cinema-services", handlePaymentEvent, now = Date.now }) {
  const router = express.Router();
  const authorize = createServiceGuard({
    apiKey, publicKey, issuer, audience: "cinema-core", scope: "payment-events:write",
  });
  router.post(paymentEventPath, authorize, express.raw({ type: "application/json", limit: "100kb", inflate: false }),
    async (req, res) => {
      const event = parseSignedPaymentEvent(req, secret, now());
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
