import {
  adminCommunityPaths,
  communityPaths,
  createCommunityAdminRouter,
  createCommunityRouter,
} from "./modules/community/routes.js";
import { readFileSync } from "node:fs";
import { Router } from "express";
import swaggerUi from "swagger-ui-express";
import cookieParser from "cookie-parser";
import { createGoogleVerifier } from "./modules/auth/google.js";

import { createCatalogRepository } from "./modules/catalog/repository.js";
import { createMovieBenchmarkRouter } from "./modules/catalog/benchmark.js";
import {
  catalogPaths,
  adminCatalogPaths,
  createCatalogRouter,
  createCatalogAdminRouter,
} from "./modules/catalog/routes.js";

import {
  bookingPaths,
  createBookingModule,
} from "./modules/booking/routes.js";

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

import {
  operationsPaths,
  createOperationsRouter,
} from "./modules/operations/routes.js";

import {
  reportingPaths,
  createReportingRouter,
} from "./modules/reporting/routes.js";

import {
  createAuthRepository,
} from "./modules/auth/repository.js";

import {
  createAuthService,
} from "./modules/auth/service.js";

import {
  createAuthRouter,
} from "./modules/auth/routes.js";

import {
  createUsersRepository,
} from "./modules/users/repository.js";

import {
  createUsersService,
} from "./modules/users/service.js";

import {
  adminUsersPaths,
  createUsersAdminRouter,
  createUsersRouter,
} from "./modules/users/routes.js";

import { createCredentialCrypto, validateCoreSecrets } from "./modules/credentials/crypto.js";
import { readServiceKey, readServiceSecret } from "../../../packages/server/service-auth.js";
import { createPaymentEventRouter, paymentEventPath } from "./modules/payment-events/routes.js";
import { createEmailActions } from "./modules/auth/email-actions.js";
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
  ...adminUsersPaths,
  ...operationsShowtimesPaths,
  ...bookingPaths,
  ...operationsPaths,
  ...reportingPaths,
  ...communityPaths,
  ...adminCommunityPaths,
];

const authPaths = [
  "/auth/register",
  "/auth/email-verifications",
  "/auth/email-verification-requests",
  "/auth/password-reset-requests",
  "/auth/password-resets",
  "/auth/login",
  "/auth/refresh",
  "/auth/logout",
  "/auth/google",
  "/auth/google/challenge",
];

const liveSpec = {
  ...contract,
  info: {
    ...contract.info,
    description: "Core API: Auth, Users, Catalog, Admin, Showtimes, Booking, Tickets, Operations và Reporting.",
  },
  servers: [{ url: "/api/v1" }],
  paths: {
    ...Object.fromEntries(
      implementedPaths.map((path) => [path, contract.paths[path]]),
    ),
    ...Object.fromEntries(
      authPaths.map((path) => [path, { post: contract.paths[path].post }]),
    ),
    "/me": {
      get: contract.paths["/me"].get,
      put: contract.paths["/me"].put,
    },
    "/me/password": { put: contract.paths["/me/password"].put },
  },
};

export function createCoreRoutes({
  db,
  config,
  paymentClient = null,
  notificationClient = null,
  handlePaymentEvent,
  publishSeatUpdate,
  env = process.env,
}) {
  // Kiểm tra cấu hình bảo mật
  const access = readAccessConfig(env);
  validateCoreSecrets(env);

  const apiRouter = Router();
  const security = createHttpSecurity();
  const auth = createAuthMiddleware({ db, access, env });

  // Rate limiting
  apiRouter.post(
    ["/auth/login", "/auth/google"],
    security.loginLimiter,
  );

  apiRouter.post(
    "/auth/google/challenge",
    security.googleChallengeLimiter,
  );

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
    ["/auth/refresh", "/auth/logout", "/auth/google", "/auth/google/challenge"],
    requireOrigin(config.webOrigin),
);

  apiRouter.post("/bookings/lookup", security.lookupLimiter);
  apiRouter.post("/showtimes/:showtimeId/holds", security.holdLimiter);
  apiRouter.patch("/holds/:holdId", security.holdLimiter);
  apiRouter.post("/ticket-check-ins", security.checkInIpLimiter);


  const authRepository = createAuthRepository(db);

  const googleClientId = env.GOOGLE_CLIENT_ID?.trim();

  const authService = createAuthService({
    repository: authRepository,

    issueAccessToken: auth.issueAccessToken,

    emailActions: createEmailActions({
      webOrigin: config.webOrigin,
      env,
    }),

    verifyGoogleToken: googleClientId
      ? createGoogleVerifier(googleClientId)
      : null,
  });

  const usersService = createUsersService({
    repository: createUsersRepository(db),
    authRepository,
  });

  apiRouter.use(createAuthRouter({ service: authService }));
  apiRouter.use(createUsersRouter({ service: usersService, auth }));

  // Catalog
  const catalog = createCatalogRepository(db);

  // Showtime operations
  const showtimesRepository = createShowtimesRepository(db);
  const showtimes = createShowtimesService(showtimesRepository);

  // Public catalog
  apiRouter.use(createCatalogRouter(catalog));

  // Shared Admin routes
  apiRouter.use(
    "/admin",
    auth.authenticate,
    authorize("admin"),
  );
  apiRouter.use(createUsersAdminRouter({ service: usersService }));
  apiRouter.use(createCatalogAdminRouter(catalog));
  apiRouter.use(createCommunityAdminRouter({ db, writeLimiter: security.communityWriteLimiter }));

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

  const bookingModule = createBookingModule({
    db,
    auth,
    env,
    paymentClient,
    notificationClient,
    publishSeatUpdate,
  });

  // Attendees and ticket check-in
  apiRouter.use(createOperationsRouter({ db, auth, credentials: createCredentialCrypto(env) }));

  // Sales reporting
  apiRouter.use(createReportingRouter({ db, auth }));

  apiRouter.use(createCommunityRouter({
    db, auth, env, writeLimiter: security.communityWriteLimiter,
  }));

  apiRouter.use(bookingModule.router);

  const paymentEventsEnabled = handlePaymentEvent || env.PAYMENT_TO_CORE_API_KEY ||
    env.PAYMENT_WEBHOOK_HMAC_SECRET || env.PAYMENT_SERVICE_PUBLIC_KEY || env.PAYMENT_SERVICE_PUBLIC_KEY_FILE;
  const paymentEvents = paymentEventsEnabled ? createPaymentEventRouter({
    issuer: env.SERVICE_TOKEN_ISSUER || "cinema-services",
    apiKey: readServiceSecret(env, "PAYMENT_TO_CORE_API_KEY"),
    publicKey: readServiceKey(env, "PAYMENT_SERVICE_PUBLIC_KEY"),
    secret: readServiceSecret(env, "PAYMENT_WEBHOOK_HMAC_SECRET"),
    handlePaymentEvent: handlePaymentEvent ?? bookingModule.handlePaymentEvent,
  }) : null;
  const spec = paymentEvents ? {
    ...liveSpec, paths: { ...liveSpec.paths, [paymentEventPath]: contract.paths[paymentEventPath] },
  } : liveSpec;

  const pageRouter = Router();
  pageRouter.use(createMovieBenchmarkRouter(catalog));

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
    bookingModule,
    beforeApi: [
      security.globalLimiter,
      ...(paymentEvents ? [paymentEvents] : []),
      security.compress,
      cookieParser(),
    ],
  };
}
