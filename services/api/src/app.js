
import { readFileSync } from "node:fs";
import { Router } from "express";
import swaggerUi from "swagger-ui-express";
import cookieParser from "cookie-parser";

import { createCatalogRepository } from "./modules/catalog/repository.js";

import {
  catalogPaths,
  createCatalogRouter,
  createShareRouter,
} from "./modules/catalog/routes.js";

import {
  readAccessConfig,
  requireOrigin,
} from "./modules/auth/middleware.js";

import {
  validateCoreSecrets,
} from "./modules/credentials/crypto.js";

import {
  createHttpSecurity,
} from "./middleware/http-security.js";

const contract = JSON.parse(
  readFileSync(
    new URL(
      "../../../contracts/openapi.core.json",
      import.meta.url,
    ),
    "utf8",
  ),
);

const liveSpec = {
  ...contract,
  info: {
    ...contract.info,
    description: "Các API danh mục và lịch chiếu có trong starter.",
  },
  servers: [{ url: "/api/v1" }],
  paths: Object.fromEntries(
    catalogPaths.map((path) => [
      path,
      contract.paths[path],
    ]),
  ),
};

export function createCoreRoutes({ db, config }) {
  // Validate the JWT configuration and three Core keys at startup.
  readAccessConfig();
  validateCoreSecrets();

  const apiRouter = Router();
  const security = createHttpSecurity();

  // Rate limit authentication requests.
  apiRouter.post(
    "/auth/login",
    security.loginLimiter,
  );

  apiRouter.post(
    [
      "/auth/password-reset-requests",
      "/auth/password-resets",
    ],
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
    [
      "/me/password",
      "/admin/users/:userId/password",
    ],
    security.passwordChangeLimiter,
  );

  // Check the Origin header for cookie-based API requests.
  apiRouter.post(
    ["/auth/refresh", "/auth/logout"],
    requireOrigin(config.webOrigin),
  );

  // Rate limit business API requests.
  apiRouter.post(
    "/bookings/lookup",
    security.lookupLimiter,
  );

  apiRouter.post(
    "/showtimes/:showtimeId/holds",
    security.holdLimiter,
  );

  apiRouter.patch(
    "/holds/:holdId",
    security.holdLimiter,
  );

  apiRouter.post(
    "/ticket-check-ins",
    security.checkInIpLimiter,
  );

  // Catalog starter
  const catalog = createCatalogRepository(db);

  apiRouter.use(createCatalogRouter(catalog));

  const pageRouter = createShareRouter(
    catalog,
    config.webOrigin,
  );

  pageRouter.get(
    "/openapi.json",
    (_req, res) => res.json(liveSpec),
  );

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
    beforeApi: [
      security.globalLimiter,
      security.compress,
      cookieParser(),
    ],
  };
}
