import { readFileSync } from "node:fs";
import { Router } from "express";
import swaggerUi from "swagger-ui-express";
import cookieParser from "cookie-parser";

import { createCatalogRepository } from "./modules/catalog/repository.js";
import {
  catalogPaths,
  adminCatalogPaths,
  createCatalogRouter,
  createCatalogAdminRouter,
  createShareRouter,
} from "./modules/catalog/routes.js";

import { createShowtimesRepository } from "./modules/showtimes/repository.js";
import { createShowtimesService } from "./modules/showtimes/service.js";
import {
  operationsShowtimesPaths,
  createShowtimesRouter,
} from "./modules/showtimes/routes.js";

import {
  readAccessConfig,
  createAuthMiddleware,
  authorize,
  requireOrigin,
} from "./modules/auth/middleware.js";

import { validateCoreSecrets } from "./modules/credentials/crypto.js";
import { AppError } from "../../../packages/server/http.js";
import { readServiceKey, readTransportSecret } from "../../../packages/server/payment-transport.js";
import { createPaymentEventRouter, paymentEventPath } from "./modules/payment-events/routes.js";
import { createHttpSecurity } from "./middleware/http-security.js";

const contract = JSON.parse(
  readFileSync(
    new URL("../../../contracts/openapi.core.json", import.meta.url),
    "utf8",
  ),
);

const implementedPaths = [
  ...catalogPaths,
  ...adminCatalogPaths,
  ...operationsShowtimesPaths,
];

const liveSpec = {
  ...contract,
  info: {
    ...contract.info,
    description: "Core API: Catalog, Admin và Showtimes.",
  },
  servers: [{ url: "/api/v1" }],
  paths: Object.fromEntries(
    implementedPaths.map((path) => [path, contract.paths[path]]),
  ),
};

export function createCoreRoutes({ db, config, handlePaymentEvent, env = process.env }) {
  // Kiểm tra cấu hình bảo mật
  const access = readAccessConfig(env);
  validateCoreSecrets(env);

  const apiRouter = Router();
  const security = createHttpSecurity();
  const auth = createAuthMiddleware({ db, access, env });

  // Rate limiting
  apiRouter.post("/auth/login", security.loginLimiter);

  apiRouter.post(
    ["/auth/password-reset-requests", "/auth/password-resets"],
    security.passwordResetLimiter,
  );

  apiRouter.post(
    [
      "/auth/register",
      "/auth/email-verifications",
      "/auth/email-verification-requests",
    ],
    security.emailVerificationLimiter,
  );

  apiRouter.put(
    ["/me/password", "/admin/users/:userId/password"],
    security.passwordChangeLimiter,
  );

  // N1: Origin validation
  apiRouter.post(
    ["/auth/refresh", "/auth/logout"],
    requireOrigin(config.webOrigin),
  );

  apiRouter.post("/bookings/lookup", security.lookupLimiter);
  apiRouter.post("/showtimes/:showtimeId/holds", security.holdLimiter);
  apiRouter.patch("/holds/:holdId", security.holdLimiter);
  apiRouter.post("/ticket-check-ins", security.checkInIpLimiter);

  // Catalog
  const catalog = createCatalogRepository(db);

  // Showtime operations
  const showtimesRepository = createShowtimesRepository(db);
  const showtimes = createShowtimesService(showtimesRepository);

  // Public catalog
  apiRouter.use(createCatalogRouter(catalog));

  // Admin catalog
  apiRouter.use(
    "/admin",
    auth.authenticate,
    authorize("admin"),
  );
  apiRouter.use(createCatalogAdminRouter(catalog));

// Showtime operations
apiRouter.use(
  "/operations/showtimes",
  auth.authenticate,
);

apiRouter.use(
  createShowtimesRouter(
    showtimes,
    showtimesRepository,
  ),
);

  const paymentEventsEnabled = handlePaymentEvent || env.PAYMENT_TO_CORE_API_KEY ||
    env.PAYMENT_WEBHOOK_HMAC_SECRET || env.PAYMENT_SERVICE_PUBLIC_KEY || env.PAYMENT_SERVICE_PUBLIC_KEY_FILE;
  const paymentEvents = paymentEventsEnabled ? createPaymentEventRouter({
    issuer: env.SERVICE_TOKEN_ISSUER || "cinema-services",
    apiKey: readTransportSecret(env, "PAYMENT_TO_CORE_API_KEY"),
    publicKey: readServiceKey(env, "PAYMENT_SERVICE_PUBLIC_KEY"),
    secret: readTransportSecret(env, "PAYMENT_WEBHOOK_HMAC_SECRET"),
    handlePaymentEvent: handlePaymentEvent ?? (() => {
      throw new AppError(500, "BOOKING_UNAVAILABLE", "Chưa thể xử lý sự kiện thanh toán");
    }),
  }) : null;
  const spec = paymentEvents ? {
    ...liveSpec, paths: { ...liveSpec.paths, [paymentEventPath]: contract.paths[paymentEventPath] },
  } : liveSpec;

  // Swagger and share pages
  const pageRouter = createShareRouter(catalog, config.webOrigin);

  pageRouter.get("/openapi.json", (_req, res) => {
    res.json(spec);
  });

  pageRouter.use(
    "/docs",
    swaggerUi.serve,
    swaggerUi.setup(spec, {
      swaggerOptions: {
        validatorUrl: null,
        supportedSubmitMethods: ["get"],
      },
    }),
  );

  return {
    apiRouter,
    pageRouter,
    beforeApi: [
      security.globalLimiter,
      ...(paymentEvents ? [paymentEvents] : []),
      security.compress,
      cookieParser(),
    ],
  };
}
