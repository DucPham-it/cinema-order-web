import { Router } from "express";
import swaggerUi from "swagger-ui-express";
import { readFileSync } from "node:fs";
import { readConfig } from "../../../packages/server/config.js";
import { databaseProbe, openDatabase } from "../../../packages/server/db.js";
import { createApp, listen } from "../../../packages/server/http.js";
import { readServiceKey, readServiceSecret } from "../../../packages/server/service-auth.js";
import { startQueueWorker } from "../../../packages/server/queue-worker.js";
import { createPaymentRouter } from "./modules/payments/routes.js";
import { createPaymentService } from "./modules/payments/service.js";
import { createRefundService } from "./modules/refunds/service.js";
import { createWebhookQueue, createWebhookSender } from "./modules/webhooks/service.js";

const env = process.env;
const config = readConfig({ databaseKey: "PAYMENT_DATABASE_URL", portKey: "PAYMENT_PORT", defaultPort: 3001 });
const issuer = env.SERVICE_TOKEN_ISSUER || "cinema-services";
const simulationEnabled = env.PAYMENT_SIMULATION_ENABLED === "true";
const base = new URL(env.CORE_BASE_URL || "http://localhost:3000/api/v1");
if (!["http:", "https:"].includes(base.protocol) || base.username || base.password || base.search || base.hash ||
    (env.NODE_ENV === "production" && base.protocol !== "https:")) {
  throw new Error("Invalid CORE_BASE_URL");
}
const callback = base.href.replace(/\/$/, "") + "/internal/payment-events";
const inbound = {
  issuer, apiKey: readServiceSecret(env, "CORE_TO_PAYMENT_API_KEY"),
  publicKey: readServiceKey(env, "CORE_SERVICE_PUBLIC_KEY"),
};
const outbound = {
  issuer, url: callback, apiKey: readServiceSecret(env, "PAYMENT_TO_CORE_API_KEY"),
  secret: readServiceSecret(env, "PAYMENT_WEBHOOK_HMAC_SECRET"),
  privateKey: readServiceKey(env, "PAYMENT_SERVICE_PRIVATE_KEY", true),
};

const db = openDatabase(config.database);
const refunds = createRefundService({ db });
const webhookQueue = createWebhookQueue({ db, deliver: createWebhookSender(outbound) });
const apiRouter = createPaymentRouter({
  ...inbound, simulationEnabled, payments: createPaymentService({ db }), refunds,
});
const spec = JSON.parse(readFileSync(new URL("../../../contracts/openapi.payment.json", import.meta.url)));
spec.servers = [{ url: "/api/v1" }];
const pageRouter = Router();
pageRouter.get("/openapi.json", (_req, res) => res.json(spec));
pageRouter.use("/docs", swaggerUi.serve, swaggerUi.setup(spec, {
  swaggerOptions: { validatorUrl: null, supportedSubmitMethods: [] },
}));

try {
  await webhookQueue.recover();
  const app = createApp({
    serviceName: "payment", logLevel: config.logLevel,
    probe: databaseProbe(db, "cinema_payment", "payments"), apiRouter, pageRouter,
  });
  const stoppers = [];
  const server = listen(app, db, config.port, {
    beforeDestroy: () => Promise.all(stoppers.map(stop => stop())),
  });
  server.once("listening", () => {
    stoppers.push(startQueueWorker(refunds.runNext), startQueueWorker(webhookQueue.runNext));
  });
} catch (error) {
  await db.destroy().catch(() => {});
  console.error("Payment startup failed. Check the database connection and migrations.", error.code ?? error.name);
  process.exitCode = 1;
}
