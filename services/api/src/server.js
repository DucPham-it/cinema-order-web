import { readConfig } from "../../../packages/server/config.js";
import { databaseProbe, openDatabase } from "../../../packages/server/db.js";
import { createApp, listen } from "../../../packages/server/http.js";
import { startQueue } from "../../../packages/server/queue-worker.js";
import { createCoreRoutes } from "./app.js";
import { createPaymentClient } from "./modules/payment-events/payment-client.js";
import { createNotificationClient } from "./modules/auth/notification-client.js";
import { createAuthOutboxRepository } from "./modules/auth/outbox-repository.js";
import { createAuthOutboxWorker } from "./modules/auth/outbox-worker.js";

const settings = {
  name: "core",
  schema: "cinema_core",
  healthTable: "movies",
  databaseKey: "CORE_DATABASE_URL",
  portKey: "API_PORT",
  defaultPort: 3000,
  needsOrigin: true,
};

let db;
try {
  const config = readConfig(settings);
  const sendNotification = createNotificationClient();
  db = openDatabase(config.database);
  const bookingClients = process.env.PAYMENT_BASE_URL ? {
    paymentClient: createPaymentClient(),
    notificationClient: {
      async sendNotification({ idempotencyKey, ...input }) {
        const result = await sendNotification(idempotencyKey, input, AbortSignal.timeout(15_000));
        return { status: result.status === "sent" ? 200 : result.status === "processing" ? 202
          : result.code === "NOTIFICATION_HTTP_409" ? 409 : 503 };
      },
    },
  } : undefined;
  const { bookingOutbox, ...routes } = createCoreRoutes({ db, config, bookingClients });
  const app = createApp({
    serviceName: settings.name,
    probe: databaseProbe(db, settings.schema, settings.healthTable),
    webOrigin: config.webOrigin,
    logLevel: config.logLevel,
    trustProxyHops: config.trustProxyHops,
    ...routes,
  });

  const repository = createAuthOutboxRepository(db);
  const worker = createAuthOutboxWorker({ repository, sendNotification });
  // Startup recovery assumes the previous Core process has stopped.
  await repository.recover();
  await bookingOutbox?.recoverOnStartup();
  let stopBooking;
  const server = listen(app, db, config.port, {
    beforeDestroy: () => Promise.all([worker.stop(), stopBooking?.()]),
  });
  server.once("listening", () => {
    worker.start();
    if (bookingOutbox) stopBooking = startQueue(bookingOutbox.runOnce);
  });
} catch {
  await db?.destroy().catch(() => {});
  console.error("Core startup failed. Check service configuration and database migrations.");
  process.exitCode = 1;
}
