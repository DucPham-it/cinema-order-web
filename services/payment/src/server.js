import { readConfig } from "../../../packages/server/config.js";
import { databaseProbe, openDatabase } from "../../../packages/server/db.js";
import { listen } from "../../../packages/server/http.js";
import { readServiceKey, readServiceSecret } from "../../../packages/server/service-auth.js";
import { startQueueWorker } from "../../../packages/server/queue-worker.js";
import { createPaymentApp } from "./app.js";
import { createPaymentService } from "./modules/payments/service.js";
import { createRefundService } from "./modules/refunds/service.js";
import { readWebhookConfig } from "./modules/webhooks/config.js";
import { createWebhookQueue, createWebhookSender } from "./modules/webhooks/service.js";

const env = process.env;
const config = readConfig({ databaseKey: "PAYMENT_DATABASE_URL", portKey: "PAYMENT_PORT", defaultPort: 3001 });
const issuer = env.SERVICE_TOKEN_ISSUER || "cinema-services";
const simulationEnabled = env.PAYMENT_SIMULATION_ENABLED === "true";
const inbound = {
  issuer, apiKey: readServiceSecret(env, "CORE_TO_PAYMENT_API_KEY"),
  publicKey: readServiceKey(env, "CORE_SERVICE_PUBLIC_KEY"),
};
const outbound = {
  ...readWebhookConfig(env), issuer, apiKey: readServiceSecret(env, "PAYMENT_TO_CORE_API_KEY"),
  secret: readServiceSecret(env, "PAYMENT_WEBHOOK_HMAC_SECRET"),
  privateKey: readServiceKey(env, "PAYMENT_SERVICE_PRIVATE_KEY", true),
};

const db = openDatabase(config.database);
const refunds = createRefundService({ db });
const webhookQueue = createWebhookQueue({ db, deliver: createWebhookSender(outbound) });

try {
  await webhookQueue.recover();
  const app = createPaymentApp({
    logLevel: config.logLevel,
    trustProxyHops: config.trustProxyHops,
    probe: databaseProbe(db, "cinema_payment", "payments"),
    inbound, simulationEnabled, payments: createPaymentService({ db }), refunds,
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
