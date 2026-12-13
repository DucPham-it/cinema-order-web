import { Router } from "express";

import {
  send,
} from "../../../../../packages/server/http.js";

import { setRefreshCookie, clearRefreshCookie } from "./cookies.js";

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


  router.post("/auth/refresh", async (req, res) => {
    const rawToken = req.cookies?.refresh_token;

    const result = await service.refresh(rawToken);
    setRefreshCookie(
      res, 
      result.refreshToken,
      result.expiresAt
    );

    return send(res, 200, result.data);
  });

  router.post("/auth/logout", async (req, res) => {
    const rawToken = req.cookies?.refresh_token;

    const result = await service.logout(rawToken);
    clearRefreshCookie(res);

    return send(res, 200, result.data);

  });

  return router;
}