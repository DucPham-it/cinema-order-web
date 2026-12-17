import { Router } from "express";
import { attendeesQuerySchema, checkInBodySchema, operationIdSchema } from "../../../../../packages/contracts/schemas/operations.js";
import { send } from "../../../../../packages/server/http.js";
import { authorize } from "../auth/middleware.js";
import { createCheckInLimiter } from "../auth/check-in-limiter.js";
import { createCredentialCrypto } from "../credentials/crypto.js";
import { createOperationsRepository } from "./repository.js";
import { createOperationsService } from "./service.js";

export const operationsPaths = ["/operations/showtimes/{showtimeId}/attendees", "/ticket-check-ins"];

export function createOperationsRouter({ db, auth, credentials = createCredentialCrypto() }) {
  const router = Router();
  const service = createOperationsService(createOperationsRepository(db), credentials);
  const roles = authorize("staff", "manager", "admin");
  const limiter = createCheckInLimiter();

  router.get("/operations/showtimes/:showtimeId/attendees", auth.authenticate, roles, async (req, res) =>
    send(res, 200, await service.listAttendees(
      operationIdSchema.parse(req.params.showtimeId), attendeesQuerySchema.parse(req.query), req.user,
    )));
  router.post("/ticket-check-ins", auth.authenticate, roles, limiter.wrap(async (req) => ({
    status: 201,
    data: await service.checkIn(checkInBodySchema.parse(req.body).qrToken, req.user),
  })));
  return router;
}
