import { createApp } from "../../packages/server/http.js";
import { createMovieBenchmarkRouter } from "../../services/api/src/modules/catalog/benchmark.js";
import { createCatalogRouter } from "../../services/api/src/modules/catalog/routes.js";
import { catalog } from "./catalog-fixture.js";

createApp({
  serviceName: "benchmark-fixture",
  logLevel: "silent",
  apiRouter: createCatalogRouter(catalog),
  pageRouter: createMovieBenchmarkRouter(catalog),
}).listen(4094, "127.0.0.1");
