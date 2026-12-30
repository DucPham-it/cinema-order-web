import { Router } from "express";
import swaggerUi from "swagger-ui-express";
import { readFileSync } from "node:fs";
import { createApp } from "../../../packages/server/http.js";
import { createServiceApiLimiter } from "../../../packages/server/service-rate-limit.js";
import { createPaymentRouter } from "./modules/payments/routes.js";

export function createPaymentApp({ inbound, payments, refunds, simulationEnabled, rateLimits, ...http }) {
  const spec = JSON.parse(readFileSync(new URL("../../../contracts/openapi.payment.json", import.meta.url)));
  spec.servers = [{ url: "/api/v1" }];
  const pageRouter = Router();
  pageRouter.get("/openapi.json", (_req, res) => res.json(spec));
  pageRouter.use("/docs", swaggerUi.serve, swaggerUi.setup(spec, {
    swaggerOptions: { validatorUrl: null, supportedSubmitMethods: [] },
  }));
  return createApp({
    ...http,
    serviceName: "payment",
    apiRouter: createPaymentRouter({ ...inbound, payments, refunds, simulationEnabled, routeLimit: rateLimits?.route }),
    beforeApi: [createServiceApiLimiter(inbound.apiKey, rateLimits)],
    pageRouter,
  });
}
