import { paymentParams, refundCreate } from "../../../../../packages/contracts/schemas/payment.js";
import { send } from "../../../../../packages/server/http.js";

export function mountRefundRoute(router, authorize, refunds) {
  router.post("/internal/payments/:paymentId/refunds", authorize("payments:refund"), async (req, res) => {
    const { paymentId } = paymentParams.parse(req.params);
    return send(res, 202, await refunds.request(paymentId, refundCreate.parse(req.body)));
  });
}
