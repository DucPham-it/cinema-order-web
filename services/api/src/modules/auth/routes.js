import { Router } from "express";

import {
  send,
} from "../../../../../packages/server/http.js";

import {
  REFRESH_COOKIE_NAME,
  setRefreshCookie,
  clearRefreshCookie,
  GOOGLE_CHALLENGE_COOKIE_NAME,
  setGoogleChallengeCookie, }
from "./cookies.js";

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

  router.post("/auth/google", async (req, res) => {
    const challengeToken =
      req.cookies?.[GOOGLE_CHALLENGE_COOKIE_NAME];

    const result = await service.loginWithGoogle(
      req.body,
      challengeToken,
    );

    setRefreshCookie(
      res,
      result.refreshToken,
      result.expiresAt,
    );

    return send(res, 200, result.data);
  });

  router.post("/auth/refresh", async (req, res) => {
    const rawToken = req.cookies?.[REFRESH_COOKIE_NAME];

    const result = await service.refresh(rawToken);
    setRefreshCookie(
      res,
      result.refreshToken,
      result.expiresAt,
    );

    return send(res, 200, result.data);
  });

  router.post("/auth/logout", async (req, res) => {
    const rawToken = req.cookies?.[REFRESH_COOKIE_NAME];

    const result = await service.logout(rawToken);
    clearRefreshCookie(res);

    return send(res, 200, result.data);
  });

  router.post("/auth/register", async (req, res) => {
    const data = await service.register(req.body);
    return send(res, 202, data);
  });

  router.post("/auth/email-verifications", async (req, res) => {
    const data = await service.verifyEmail(req.body);
    return send(res, 200, data);
  });

  router.post("/auth/email-verification-requests", async (req, res) => {
    const data = await service.requestEmailVerification(req.body);
    return send(res, 202, data);
  });

  router.post("/auth/password-reset-requests", async (req, res) => {
    const data = await service.requestPasswordReset(req.body);
    return send(res, 202, data);
  });

  router.post("/auth/password-resets", async (req, res) => {
    const data = await service.resetPassword(req.body);
    return send(res, 200, data);
  });

  router.post("/auth/google/challenge", async (req, res) => {
    const result = await service.createGoogleChallenge();

    setGoogleChallengeCookie(
      res,
      result.challengeToken,
    );

    return send(res, 200, result.data);
  });

  return router;
}
