import { Router } from "express";
import { send } from "../../../../../packages/server/http.js";
import { createNotificationRepository } from "./repository.js";
import { createNotificationService } from "./service.js";

export { createServiceGuard } from "./service-guard.js";
export { recoverNotificationJobs } from "./repository.js";

export function createNotificationRouter({ authorize, db, service, ...options }) {
  const jobs = service ?? createNotificationService({
    ...options,
    repository: createNotificationRepository(db),
  });
  const router = Router();

  router.post("/internal/notifications", authorize, async (req, res) => {
    const result = await jobs.deliver(req.get("Idempotency-Key"), req.body, req.log);
    if (result.retryAfter) res.set("Retry-After", String(result.retryAfter));
    return send(res, result.status, result.data);
  });

  return router;
}
