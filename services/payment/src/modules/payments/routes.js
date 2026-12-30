import { Router } from "express";
import { paymentCreate, paymentParams, simulationCreate } from "../../../../../packages/contracts/schemas/payment.js";
import { AppError, send } from "../../../../../packages/server/http.js";
import { createServiceGuard } from "../../../../../packages/server/service-auth.js";
import { createServiceRouteLimiter } from "../../../../../packages/server/service-rate-limit.js";
import { mountRefundRoute } from "../refunds/routes.js";

export function createPaymentRouter({ payments, refunds, apiKey, publicKey, issuer, simulationEnabled = false, routeLimit }) {
  const router = Router();
  const authorize = scope => createServiceGuard({ apiKey, publicKey, issuer, audience: "cinema-payment", scope });

  router.post("/internal/payments", authorize("payments:create"), createServiceRouteLimiter("payment-create", routeLimit), async (req, res) =>
    send(res, 201, await payments.create(paymentCreate.parse(req.body))),
  );
  router.post("/internal/payments/:paymentId/simulations", authorize("payments:simulate"), createServiceRouteLimiter("payment-simulate", routeLimit), async (req, res) => {
    if (!simulationEnabled) throw new AppError(403, "SIMULATION_DISABLED", "Mô phỏng thanh toán chưa được bật");
    const { paymentId } = paymentParams.parse(req.params);
    const { outcome } = simulationCreate.parse(req.body);
    return send(res, 202, await payments.simulate(paymentId, outcome));
  });
  mountRefundRoute(router, authorize, refunds, routeLimit);
  return router;
}
