import { Router } from "express";

import {
  send,
} from "../../../../../packages/server/http.js";
import { createPasswordActorLimiter } from "../../middleware/http-security.js";
import { clearRefreshCookie } from "../auth/cookies.js";

export const adminUsersPaths = [
  "/admin/users",
  "/admin/users/{userId}/access",
  "/admin/users/{userId}/password",
];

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

// Mounted after the shared /admin authentication and role guards.
export function createUsersAdminRouter({ service }) {
  const router = Router();

  router.get("/admin/users", async (req, res) => {
    const data = await service.listUsers(req.user, req.query);
    return send(res, 200, data);
  });

  router.post("/admin/users", async (req, res) => {
    const data = await service.createStaff(req.user, req.body);
    return send(res, 201, data);
  });

  router.put("/admin/users/:userId/access", async (req, res) => {
    const data = await service.updateUserAccess(req.user, req.params, req.body);
    return send(res, 200, data);
  });

  router.put(
    "/admin/users/:userId/password",
    createPasswordActorLimiter(),
    async (req, res) => {
      const data = await service.adminResetPassword(req.user, req.params, req.body);
      return send(res, 200, data);
    },
  );

  return router;
}
