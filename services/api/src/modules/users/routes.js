import { Router } from "express";

import {
  send,
} from "../../../../../packages/server/http.js";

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

  return router;
}