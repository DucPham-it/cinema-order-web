import { readFileSync } from "node:fs";

import { readConfig } from "../../../packages/server/config.js";

import {
  databaseProbe,
  openDatabase,
} from "../../../packages/server/db.js";

import {
  createApp,
  listen,
} from "../../../packages/server/http.js";

import {
  createMailSender,
  readMailConfig,
} from "./modules/jobs/mail.js";

import {
  createNotificationRouter,
  createServiceGuard,
  recoverNotificationJobs,
} from "./modules/jobs/routes.js";

const settings = {
  name: "notification",
  schema: "cinema_notification",
  healthTable: "notification_jobs",
  databaseKey: "NOTIFICATION_DATABASE_URL",
  portKey: "NOTIFICATION_PORT",
  defaultPort: 3002,
};

let db;

try {
  const config = readConfig(settings);
  const mailConfig = readMailConfig();

  const publicKeyFile =
    process.env.CORE_SERVICE_PUBLIC_KEY_FILE;

  const authorize = createServiceGuard({
    serviceKey:
      process.env.CORE_TO_NOTIFICATION_API_KEY,

    corePublicKey:
      process.env.CORE_SERVICE_PUBLIC_KEY ||
      (
        publicKeyFile &&
        readFileSync(publicKeyFile, "utf8")
      ),

    // Preserve the existing service issuer configuration.
    issuer:
      process.env.SERVICE_TOKEN_ISSUER ||
      "cinema-services",
  });

  const sendMail = createMailSender(mailConfig);

  db = openDatabase(config.database);

  // The previous process MUST have stopped before this startup.
  await recoverNotificationJobs(db);

  const app = createApp({
    serviceName: settings.name,

    probe: databaseProbe(
      db,
      settings.schema,
      settings.healthTable,
    ),

    logLevel: config.logLevel,
    trustProxyHops: config.trustProxyHops,

    apiRouter: createNotificationRouter({
      db,
      authorize,
      config: mailConfig,
      sendMail,
    }),
  });

  listen(app, db, config.port);
} catch {
  if (db) {
    await db.destroy().catch(() => {});
  }

  // Never print database URLs, credentials or mail payloads.
  console.error(
    "Notification startup failed. " +
      "Check configuration and database migrations.",
  );

  process.exitCode = 1;
}