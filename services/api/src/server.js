import { readConfig } from "../../../packages/server/config.js";
import { databaseProbe, openDatabase } from "../../../packages/server/db.js";
import { createApp, listen } from "../../../packages/server/http.js";
import { createCoreRoutes } from "./app.js";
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
  const app = createApp({
    serviceName: settings.name,
    probe: databaseProbe(db, settings.schema, settings.healthTable),
    webOrigin: config.webOrigin,
    logLevel: config.logLevel,
    trustProxyHops: config.trustProxyHops,
    ...createCoreRoutes({ db, config }),
  });

  const repository = createAuthOutboxRepository(db);
  const worker = createAuthOutboxWorker({ repository, sendNotification });
  // Startup recovery assumes the previous Core process has stopped.
  await repository.recover();
  const server = listen(app, db, config.port, { beforeDestroy: worker.stop });
  server.once("listening", worker.start);
} catch {
  await db?.destroy().catch(() => {});
  console.error("Core startup failed. Check service configuration and database migrations.");
  process.exitCode = 1;
}
