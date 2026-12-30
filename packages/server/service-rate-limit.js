import { ipKeyGenerator, rateLimit } from "express-rate-limit";
import { AppError } from "./http.js";
import { matchServiceApiKey } from "./service-auth.js";

function limiter(identifier, limit, keyGenerator) {
  return rateLimit({
    // The first outbox retry is later than the end of this window.
    windowMs: 1000,
    identifier,
    limit,
    keyGenerator,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    handler(_req, _res, next) {
      next(new AppError(429, "RATE_LIMITED", "Quá nhiều yêu cầu"));
    },
  });
}

export function createServiceApiLimiter(apiKey, { general = 20, core = 120 } = {}) {
  const matchesKey = matchServiceApiKey(apiKey);
  const budgetKey = Symbol("service rate limit budget");
  return limiter("api", req => req[budgetKey] === "core" ? core : general, req => {
    // Give the known API key its own bounded budget, separate from traffic
    // sharing an ingress IP. The route guard still verifies the JWT and scope.
    req[budgetKey] = matchesKey(req) ? "core" : `ip:${ipKeyGenerator(req.ip)}`;
    return req[budgetKey];
  });
}

export function createServiceRouteLimiter(identifier, limit = 60) {
  // Each route has its own store and is called after authentication.
  return limiter(identifier, limit, () => "core");
}
