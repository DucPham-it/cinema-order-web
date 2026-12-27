
import { rateLimit } from "express-rate-limit";
import compression from "compression";

import { AppError } from "../../../../packages/server/http.js";

const PASSWORD_WINDOW_MS = 15 * 60 * 1000;
const PASSWORD_LIMIT = 10;

function createLimiter(windowMs, limit, keyGenerator) {
  return rateLimit({
    windowMs,
    limit,
    ...(keyGenerator && { keyGenerator }),

    standardHeaders: "draft-7",
    legacyHeaders: false,

    handler(req, res, next) {
      return next(
        new AppError(
          429,
          "RATE_LIMITED",
          "Quá nhiều yêu cầu",
        ),
      );
    },
  });
}

export function createIpLimiter(windowMs, limit) {
  return createLimiter(windowMs, limit);
}

// Runs after authentication, independently of the IP budget.
export function createPasswordActorLimiter() {
  return createLimiter(PASSWORD_WINDOW_MS, PASSWORD_LIMIT, (req) => req.user.id);
}

export function createHttpSecurity() {
  return {
    // Apply to the entire Core API.
    globalLimiter: createIpLimiter(
      60 * 1000,
      300,
    ),

    loginLimiter: createIpLimiter(
      15 * 60 * 1000,
      10,
    ),

    passwordResetLimiter: createIpLimiter(
      15 * 60 * 1000,
      5,
    ),

    emailVerificationLimiter: createIpLimiter(
      15 * 60 * 1000,
      5,
    ),

    passwordChangeLimiter: createIpLimiter(
      PASSWORD_WINDOW_MS,
      PASSWORD_LIMIT,
    ),

    lookupLimiter: createIpLimiter(
      60 * 1000,
      10,
    ),

    holdLimiter: createIpLimiter(
      60 * 1000,
      30,
    ),

    checkInIpLimiter: createIpLimiter(
      60 * 1000,
      60,
    ),

    communityWriteLimiter: createIpLimiter(
      60 * 1000,
      60,
    ),

    compress: compression({
      threshold: 1024,

      filter(req, res) {
        // Do not compress responses containing authentication data
        // or user credentials.
        if (
          req.method !== "GET" ||
          req.headers.authorization ||
          req.headers.cookie
        ) {
          return false;
        }

        const path = req.originalUrl.split("?")[0];

        if (
          !/^\/api\/v1\/(?:movies|genres|cinemas|showtimes)(?:\/|$)/
            .test(path)
        ) {
          return false;
        }

        return compression.filter(req, res);
      },
    }),
    googleChallengeLimiter: createIpLimiter(
      15 * 60 * 1000,
      20,
    ),
  };
}
