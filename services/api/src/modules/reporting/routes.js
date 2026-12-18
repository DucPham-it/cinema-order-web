import { Router } from "express";
import { salesReportQuerySchema } from "../../../../../packages/contracts/schemas/operations.js";
import { send } from "../../../../../packages/server/http.js";
import { authorize } from "../auth/middleware.js";
import { createReportingRepository } from "./repository.js";
import { createReportingService } from "./service.js";

export const reportingPaths = ["/operations/reports/sales"];

export function createReportingRouter({ db, auth }) {
  const router = Router();
  const service = createReportingService(createReportingRepository(db));
  router.get("/operations/reports/sales", auth.authenticate, authorize("manager", "admin"), async (req, res) =>
    send(res, 200, await service.getSales(salesReportQuerySchema.parse(req.query), req.user)));
  return router;
}
