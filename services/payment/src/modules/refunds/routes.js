import { paymentParams, refundCreate } from "../../../../../packages/contracts/schemas/payment.js";
import { send } from "../../../../../packages/server/http.js";
import { createServiceRouteLimiter } from "../../../../../packages/server/service-rate-limit.js";

export function mountRefundRoute(router, authorize, refunds, routeLimit) {
  router.post("/internal/payments/:paymentId/refunds", authorize("payments:refund"), createServiceRouteLimiter("payment-refund", routeLimit), async (req, res) => {
    const { paymentId } = paymentParams.parse(req.params);
    return send(res, 202, await refunds.request(paymentId, refundCreate.parse(req.body)));
  });
}
