import { Router } from "express";

import {
  send,
} from "../../../../../packages/server/http.js";

import { setRefreshCookie } from "./cookies.js";

export function createAuthRouter({ service }) {
  const router = Router();

  router.post("/auth/login", async (req, res) => {
    const result = await service.login(req.body);

    setRefreshCookie(
      res,
      result.refreshToken,
      result.expiresAt,
    );

    return send(res, 200, result.data);
  });

  return router;
}