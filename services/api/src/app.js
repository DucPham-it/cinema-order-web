import { readFileSync } from "node:fs";
import swaggerUi from "swagger-ui-express";
import { Router } from "express";
import { createCatalogRepository } from "./modules/catalog/repository.js";
import { catalogPaths, createCatalogRouter, createCatalogAdminRouter, createShareRouter } from "./modules/catalog/routes.js";
import { createShowtimesRepository } from "./modules/showtimes/repository.js";
import { createShowtimesService } from "./modules/showtimes/service.js";
import { createShowtimesRouter } from "./modules/showtimes/routes.js";

const contract = JSON.parse(readFileSync(new URL("../../../contracts/openapi.core.json", import.meta.url), "utf8"));

const liveSpec = {
  ...contract,
  info: { ...contract.info, description: "Các API danh mục và lịch chiếu có trong starter." },
  servers: [{ url: "/api/v1" }],
  paths: Object.fromEntries(catalogPaths.map((path) => [path, contract.paths[path]])),
};

export function createCoreRoutes({ db, config }) {
  const catalog = createCatalogRepository(db);
  const showtimesRepository = createShowtimesRepository(db);
  const showtimes = createShowtimesService(showtimesRepository);
  const pageRouter = createShareRouter(catalog, config.webOrigin);
  pageRouter.get("/openapi.json", (_req, res) => res.json(liveSpec));
  pageRouter.use("/docs", swaggerUi.serve, swaggerUi.setup(liveSpec, {
    swaggerOptions: { validatorUrl: null, supportedSubmitMethods: ["get"] },
  }));

  const apiRouter = Router();
  apiRouter.use(createCatalogRouter(catalog));
  apiRouter.use(createCatalogAdminRouter(catalog));
  apiRouter.use(createShowtimesRouter(showtimes));

  return { apiRouter, pageRouter };
}
