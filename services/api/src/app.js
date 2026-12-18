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

import { validateCoreSecrets } from "./modules/credentials/crypto.js";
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
  notificationClient = null 
}) {
  // Kiểm tra cấu hình bảo mật
  readAccessConfig();
  validateCoreSecrets();

  const apiRouter = Router();
  const security = createHttpSecurity();
  const auth = createAuthMiddleware({ db });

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


  const authRepository = createAuthRepository(db);
  const authService = createAuthService({
    repository: authRepository,
    issueAccessToken: auth.issueAccessToken,
    emailActions: createEmailActions({ webOrigin: config.webOrigin }),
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
  paymentClient,
  notificationClient,
});

// Attendees and ticket check-in
apiRouter.use(createOperationsRouter({ db, auth }));

// Sales reporting
apiRouter.use(createReportingRouter({ db, auth }));

apiRouter.use(bookingModule.router);

  // Swagger and share pages
  const pageRouter = createShareRouter(catalog, config.webOrigin);

  pageRouter.get("/openapi.json", (_req, res) => {
    res.json(liveSpec);
  });

  pageRouter.use(
    "/docs",
    swaggerUi.serve,
    swaggerUi.setup(liveSpec, {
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
      security.compress,
      cookieParser(),
    ],
  };
}
