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
import { createPaymentClient } from "./modules/payment-events/payment-client.js";
import { createNotificationClient } from "./modules/auth/notification-client.js";
import { createAuthOutboxRepository } from "./modules/auth/outbox-repository.js";
import { createAuthOutboxWorker } from "./modules/auth/outbox-worker.js";
import { createBookingOutboxRunner } from "./modules/booking/outbox-runner.js";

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

  const paymentClient = process.env.PAYMENT_BASE_URL ? createPaymentClient() : null;

  db = openDatabase(config.database);

  const {
    bookingModule,
    ...coreRoutes
  } = createCoreRoutes({
    db,
    config,
    paymentClient,
    notificationClient: sendNotification,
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

  // Chỉ tạo runner hoạt động khi đã có Payment Client.
  const bookingRunner = paymentClient
    ? createBookingOutboxRunner({
        worker: bookingModule.outboxWorker,
      })
    : null;

  // Startup recovery giả định tiến trình Core cũ đã dừng.
  // Hoàn tất recovery trước khi server nhận request.
  await authOutboxRepository.recover();

  if (bookingRunner) {
    await bookingModule.outboxWorker.recoverOnStartup();
  } else {
    console.warn(
      "Booking outbox is disabled: Payment client is not configured.",
    );
  }

  const server = listen(app, db, config.port, {
    beforeDestroy: async () => {
      await Promise.all([
        authWorker.stop(),
        bookingRunner?.stop(),
      ]);
    },
  });

  // Chỉ đăng ký một callback khởi động các worker.
  server.once("listening", () => {
    authWorker.start();
    bookingRunner?.start();
  });
} catch {
  await db?.destroy().catch(() => {});

  console.error(
    "Core startup failed. Check service configuration and database migrations.",
  );

  process.exitCode = 1;
}
