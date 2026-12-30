import { readFileSync } from "node:fs";
import { Router } from "express";
import swaggerUi from "swagger-ui-express";
import { createApp } from "../../../packages/server/http.js";
import { createServiceApiLimiter } from "../../../packages/server/service-rate-limit.js";
import { createNotificationRouter } from "./modules/jobs/routes.js";

export function createNotificationApp({ apiKey, authorize, service, rateLimits, ...http }) {
  const spec = JSON.parse(readFileSync(new URL("../../../contracts/openapi.notification.json", import.meta.url)));
  spec.servers = [{ url: "/api/v1" }];
  const pageRouter = Router();
  pageRouter.get("/openapi.json", (_req, res) => res.json(spec));
  pageRouter.use("/docs", swaggerUi.serve, swaggerUi.setup(spec, {
    swaggerOptions: { validatorUrl: null, supportedSubmitMethods: [] },
  }));
  return createApp({
    ...http,
    serviceName: "notification",
    apiRouter: createNotificationRouter({ authorize, service, routeLimit: rateLimits?.route }),
    beforeApi: [createServiceApiLimiter(apiKey, rateLimits)],
    pageRouter,
  });
}
