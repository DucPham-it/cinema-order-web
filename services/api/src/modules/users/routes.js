import { Router } from "express";

import {
  send,
} from "../../../../../packages/server/http.js";
import { createPasswordActorLimiter } from "../../middleware/http-security.js";
import { clearRefreshCookie } from "../auth/cookies.js";

export function createUsersRouter({
  service,
  auth,
}) {
  const router = Router();

  router.get(
    "/me",
    auth.authenticate,
    async (req, res) => {
      const data = await service.getMe(req.user);

      return send(res, 200, data);
    },
  );

  router.put(
    "/me",
    auth.authenticate,
    async (req, res) => {
      const data = await service.updateMe(req.user, req.body);
      return send(res, 200, data);
    },
  );

  router.put(
    "/me/password",
    auth.authenticate,
    createPasswordActorLimiter(),
    async (req, res) => {
      const data = await service.changePassword(req.user, req.body);
      clearRefreshCookie(res);
      return send(res, 200, data);
    },
  );

  return router;
}
