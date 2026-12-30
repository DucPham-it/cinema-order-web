import pinoHttp from "pino-http";
import { readConfig } from "../../../packages/server/config.js";
import {
  databaseProbe,
  openDatabase,
} from "../../../packages/server/db.js";
import {
  createApp,
  listen,
} from "../../../packages/server/http.js";

import { createCoreRoutes } from "./app.js";
import { createNotificationClient } from "./modules/auth/notification-client.js";
import { createAuthOutboxRepository } from "./modules/auth/outbox-repository.js";
import { createAuthOutboxWorker } from "./modules/auth/outbox-worker.js";
import { createBookingOutboxRunner } from "./modules/booking/outbox-runner.js";
import { createPaymentClient } from "./modules/booking/payment-client.js";
import { createCatalogRepository } from "./modules/catalog/repository.js";
import { createSeatWebSocket, readSeatWebSocketConfig } from "./modules/realtime/seat-websocket.js";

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
let seatWebSocket;

try {
  const config = readConfig(settings);
  const seatWebSocketConfig = readSeatWebSocketConfig(process.env, config.webOrigin);
  const sendNotification = createNotificationClient();
  const paymentClient = createPaymentClient({
    logger: pinoHttp({ level: config.logLevel }).logger,
  });

  db = openDatabase(config.database);
  if (seatWebSocketConfig.enabled) {
    const catalog = createCatalogRepository(db);
    seatWebSocket = createSeatWebSocket({
      ...seatWebSocketConfig,
      webOrigin: config.webOrigin,
      isPublicShowtime: catalog.showtimeById,
    });
  }

  const {
    bookingModule,
    ...coreRoutes
  } = createCoreRoutes({
    db,
    config,
    paymentClient,
    notificationClient: sendNotification,
    publishSeatUpdate: seatWebSocket?.publishSeatUpdate,
  });

  const app = createApp({
    serviceName: settings.name,
    probe: databaseProbe(
      db,
      settings.schema,
      settings.healthTable,
    ),
    webOrigin: config.webOrigin,
    logLevel: config.logLevel,
    trustProxyHops: config.trustProxyHops,
    ...coreRoutes,
  });

  // Auth outbox: email xác thực và đặt lại mật khẩu.
  const authOutboxRepository = createAuthOutboxRepository(db);

  const authWorker = createAuthOutboxWorker({
    repository: authOutboxRepository,
    sendNotification,
  });

  const bookingRunner = createBookingOutboxRunner({
    worker: bookingModule.outboxWorker,
  });

  // Startup recovery giả định tiến trình Core cũ đã dừng.
  // Hoàn tất recovery trước khi server nhận request.
  await authOutboxRepository.recover();
  await bookingModule.outboxWorker.recoverOnStartup();

  const server = listen(app, db, config.port, {
    beforeClose: seatWebSocket?.close,
    beforeDestroy: async () => {
      await Promise.all([authWorker.stop(), bookingRunner.stop()]);
    },
  });
  seatWebSocket?.attach(server);

  server.once("listening", () => {
    authWorker.start();
    bookingRunner.start();
  });
} catch {
  seatWebSocket?.close();
  await db?.destroy().catch(() => {});

  console.error(
    "Core startup failed. Check service configuration and database migrations.",
  );

  process.exitCode = 1;
}
