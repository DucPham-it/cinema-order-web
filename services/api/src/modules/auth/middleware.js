
import { SignJWT, jwtVerify } from "jose";
import { AppError } from "../../../../../packages/server/http.js";

const ROLES = new Set([
  "customer",
  "staff",
  "manager",
  "admin",
]);

const SCOPED_ROLES = new Set(["staff", "manager"]);

const UUID_REGEX =
  /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

const unauthenticated = () =>
  new AppError(401, "UNAUTHENTICATED", "Authentication required");

const forbidden = () =>
  new AppError(403, "FORBIDDEN", "Unauthorized");

const notFound = () =>
  new AppError(404, "NOT_FOUND", "Resource not found");

// Validate the JWT configuration.
export function readAccessConfig(env = process.env) {
  const secret = env.JWT_ACCESS_SECRET;
  const issuer = env.JWT_ISSUER ?? "cinema-core";
  const audience = env.JWT_AUDIENCE ?? "cinema-web";

  if (
    typeof secret !== "string" ||
    Buffer.byteLength(secret, "utf8") < 32 ||
    !issuer.trim() ||
    !audience.trim() ||
    (
      env.ACCESS_TOKEN_TTL_SECONDS !== undefined &&
      env.ACCESS_TOKEN_TTL_SECONDS !== "900"
    )
  ) {
    throw new Error("Invalid Core access JWT configuration");
  }

  return {
    key: new TextEncoder().encode(secret),
    issuer,
    audience,
  };
}

function toActor(row) {
  if (
    !row ||
    !UUID_REGEX.test(row.id ?? "") ||
    row.disabled_at != null ||
    !ROLES.has(row.role) ||
    !Number.isSafeInteger(row.auth_version) ||
    row.auth_version < 1 ||
    (
      row.role === "customer" &&
      row.email_verified_at == null
    ) ||
    (
      SCOPED_ROLES.has(row.role)
        ? !UUID_REGEX.test(row.cinema_id ?? "")
        : row.cinema_id != null
    )
  ) {
    throw unauthenticated();
  }

  return Object.freeze({
    id: row.id,
    sub: row.id,
    role: row.role,
    cinemaId: row.cinema_id,
    authVersion: row.auth_version,
    emailVerified: row.email_verified_at != null,
  });
}

export function createAuthMiddleware({
  db,
  env = process.env,
  access = readAccessConfig(env),
}) {

  async function issueAccessToken(row) {
    const actor = toActor(row);

    return new SignJWT({
      auth_version: actor.authVersion,
    })
      .setProtectedHeader({
        alg: "HS256",
        typ: "JWT",
      })
      .setSubject(actor.id)
      .setIssuer(access.issuer)
      .setAudience(access.audience)
      .setIssuedAt()
      .setExpirationTime("15m")
      .sign(access.key);
  }


  async function authenticate(req, res, next) {
    const header = req.get("Authorization");

    const match =
      typeof header === "string" &&
      /^Bearer ([^\s,]+)$/i.exec(header);

    if (!match) {
      throw unauthenticated();
    }

    let payload;

    try {
      ({ payload } = await jwtVerify(match[1], access.key, {
        algorithms: ["HS256"],
        issuer: access.issuer,
        audience: access.audience,
        requiredClaims: [
          "sub",
          "iat",
          "exp",
          "auth_version",
        ],
        maxTokenAge: "15m",
      }));

      if (
        typeof payload.sub !== "string" ||
        !UUID_REGEX.test(payload.sub) ||
        !Number.isSafeInteger(payload.auth_version) ||
        payload.auth_version < 1 ||
        payload.exp <= payload.iat ||
        payload.exp - payload.iat > 900
      ) {
        throw new Error("Invalid JWT claims");
      }
    } catch {
      throw unauthenticated();
    }


    const user = await db
      .withSchema("cinema_core")
      .from("users")
      .where({ id: payload.sub })
      .first(
        "id",
        "role",
        "cinema_id",
        "auth_version",
        "email_verified_at",
        "disabled_at",
      );

    const actor = toActor(user);

    if (actor.authVersion !== payload.auth_version) {
      throw unauthenticated();
    }

    req.user = actor;

    return next();
  }


  function optionalAuthenticate(req, res, next) {
    if (req.get("Authorization") === undefined) {
      return next();
    }

    return authenticate(req, res, next);
  }

  return {
    authenticate,
    optionalAuthenticate,
    issueAccessToken,
  };
}

// Validate the allowed roles.
export function authorize(...allowedRoles) {
  if (
    allowedRoles.length === 0 ||
    allowedRoles.some((role) => !ROLES.has(role))
  ) {
    throw new TypeError("Invalid role configuration");
  }

  return (req, res, next) => {
    if (!req.user) {
      throw unauthenticated();
    }

    if (!allowedRoles.includes(req.user.role)) {
      throw forbidden();
    }

    return next();
  };
}


export function cinemaScope(actor) {
  if (!actor) {
    throw unauthenticated();
  }

  if (actor.role === "admin") {
    return null;
  }

  if (
    SCOPED_ROLES.has(actor.role) &&
    actor.cinemaId
  ) {
    return actor.cinemaId;
  }

  throw forbidden();
}


export function assertCinemaScope(actor, actualCinemaId) {
  const scope = cinemaScope(actor);

  if (
    !actualCinemaId ||
    (scope !== null && scope !== actualCinemaId)
  ) {
    throw notFound();
  }
}

export function scopeToCinema(resolveCinemaId) {
  if (typeof resolveCinemaId !== "function") {
    throw new TypeError("Cinema resolver required");
  }

  return async (req, res, next) => {
    cinemaScope(req.user);

    const actualCinemaId = await resolveCinemaId(req);

    assertCinemaScope(req.user, actualCinemaId);

    return next();
  };
}


export function requireOrigin(webOrigin) {
  if (!webOrigin) {
    throw new Error("WEB_ORIGIN is required");
  }

  return (req, res, next) => {
    if (req.get("Origin") !== webOrigin) {
      throw forbidden();
    }

    return next();
  };
}
