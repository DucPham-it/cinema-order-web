
import { ZodError } from "zod";

import {
  AppError,
  send,
} from "../../../../../packages/server/http.js";

const WINDOW_MS = 5 * 60 * 1000;
const MAX_FAILURES = 5;

const ALLOWED_ROLES = new Set([
  "staff",
  "manager",
  "admin",
]);

export function createCheckInLimiter({
  now = Date.now,
} = {}) {
  const windows = new Map();
  const tails = new Map();

  // Remove expired entries.
  function removeExpired(account) {
    const entry = windows.get(account);

    if (
      entry &&
      entry.until <= now() &&
      !tails.has(account)
    ) {
      clearTimeout(entry.timer);
      windows.delete(account);
    }
  }

  // Record a failed attempt.
  function recordFailure(account) {
    let entry = windows.get(account);

    if (!entry || entry.until <= now()) {
      if (entry) {
        clearTimeout(entry.timer);
      }

      entry = {
        failures: 0,
        until: now() + WINDOW_MS,
      };

      entry.timer = setTimeout(
        () => removeExpired(account),
        WINDOW_MS,
      );

      entry.timer.unref?.();

      windows.set(account, entry);
    }

    entry.failures++;
  }

  // Queue the entire check-in operation by account.
  function wrap(operation) {
    if (typeof operation !== "function") {
      throw new TypeError("Check-in operation required");
    }

    return async (req, res) => {
      if (!req.user?.sub) {
        throw new AppError(
          401,
          "UNAUTHENTICATED",
          "Yêu cầu xác thực",
        );
      }

      if (!ALLOWED_ROLES.has(req.user.role)) {
        throw new AppError(
          403,
          "FORBIDDEN",
          "Không có quyền truy cập",
        );
      }

      const account = req.user.sub;

      // Process requests for the same account sequentially.
      const previous =
        tails.get(account) ?? Promise.resolve();

      let release;

      const tail = new Promise((resolve) => {
        release = resolve;
      });

      tails.set(account, tail);

      await previous;

      try {
        const entry = windows.get(account);

        // Check the limit before validation and database access.
        if (
          entry &&
          entry.until > now() &&
          entry.failures >= MAX_FAILURES
        ) {
          const retryAfter = Math.max(
            1,
            Math.ceil((entry.until - now()) / 1000),
          );

          res.set("Retry-After", String(retryAfter));

          throw new AppError(
            429,
            "RATE_LIMITED",
            "Quá nhiều yêu cầu",
          );
        }

        let result;

        try {
          result = await operation(req);
        } catch (error) {
          // Count only 422 and 404 errors.
          if (
            error instanceof ZodError ||
            (
              error instanceof AppError &&
              [422, 404].includes(error.status)
            )
          ) {
            recordFailure(account);
          }

          throw error;
        }

        // The operation must return a success result
        // instead of sending the HTTP response itself.
        if (
          !result ||
          !Number.isInteger(result.status) ||
          result.status < 200 ||
          result.status >= 300
        ) {
          throw new TypeError(
            "Check-in operation must return a success result",
          );
        }

        return send(
          res,
          result.status,
          result.data,
          result.message,
        );
      } finally {
        if (tails.get(account) === tail) {
          tails.delete(account);
        }

        release();

        removeExpired(account);
      }
    };
  }

  return Object.freeze({ wrap });
}
