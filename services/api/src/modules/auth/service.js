import bcrypt from "bcrypt";

import {
  createHash,
  randomBytes,
  randomUUID,
} from "node:crypto";

import {
  loginSchema,
  loginResponseSchema,
  refreshResponseSchema,
  logoutResponseSchema,
} from "../../../../../packages/contracts/schemas/auth.js";

import {
  AppError,
} from "../../../../../packages/server/http.js";

import { toUserDto } from "../users/dto.js";
import { remainingRefreshMs } from "./refresh-expiry.js";

const FAMILY_TTL_MS = 7 * 24 * 60 * 60 * 1000;

let dummyHashPromise;

function dummyPasswordHash() {
  // Generated once; never a real account password.
  // Unknown email still performs a bcrypt comparison.
  dummyHashPromise ??= bcrypt.hash(
    randomBytes(32).toString("hex"),
    12,
  );

  return dummyHashPromise;
}

const invalidCredentials = () =>
  new AppError(
    401,
    "INVALID_CREDENTIALS",
    "Invalid credentials",
  );

export function createAuthService({
  repository,
  issueAccessToken,
}) {
  return {
    async login(rawInput) {
      const input = loginSchema.parse(rawInput);

      // The HTTP schema allows 1-1024 characters for login.
      // Do not authenticate a silently truncated bcrypt input.
      if (
        Buffer.byteLength(input.password, "utf8") > 72
      ) {
        throw invalidCredentials();
      }

      const fallbackHash = await dummyPasswordHash();

      const snapshot = await repository.findUserByEmail(input.email);

      const passwordMatches = await bcrypt.compare(
        input.password,
        snapshot?.password_hash ?? fallbackHash,
      );

      if (!snapshot || !passwordMatches) {
        throw invalidCredentials();
      }

      return repository.transaction(async (trx) => {
        const user = await repository.lockUserById(
          trx,
          snapshot.id,
        );

        // Verification happened before the lock.
        // Recheck its snapshot before creating any session.
        if (
          !user ||
          user.email !== input.email ||
          user.password_hash !== snapshot.password_hash ||
          user.auth_version !== snapshot.auth_version
        ) {
          throw invalidCredentials();
        }

        if (
          user.disabled_at != null ||
          (
            user.role === "customer" &&
            user.email_verified_at == null
          )
        ) {
          throw new AppError(
            403,
            "ACCOUNT_NOT_ACTIVE",
            "Account is inactive or locked",
          );
        }

        const response = loginResponseSchema.safeParse({
          accessToken: await issueAccessToken(user),
          expiresIn: 900,
          user: toUserDto(user),
        });

        if (!response.success) {
          throw new Error("Invalid login response");
        }

        const now = await repository.currentTime(trx);

        const expiresAt = new Date(
          now.getTime() + FAMILY_TTL_MS,
        );

        const refreshToken = randomBytes(32)
          .toString("base64url");

        const tokenHash = createHash("sha256")
          .update(refreshToken, "utf8")
          .digest("hex");

        await repository.insertRefreshSession(trx, {
          id: randomUUID(),
          user_id: user.id,
          family_id: randomUUID(),
          token_hash: tokenHash,
          expires_at: expiresAt,
          used_at: null,
          revoked_at: null,
        });

        // Internal result.
        // The route sends ONLY data in the JSON response.
        return {
          data: response.data,
          refreshToken,
          expiresAt,
        };
      });
    },

    async refresh(rawToken) {
      if (typeof(rawToken) !== "string" ||
          !/^[A-Za-z0-9_-]{43}$/.test(rawToken)) {
        throw new AppError(
            401,
            "UNAUTHENTICATED",
            "Invalid refresh token",
          );
      }

      const tokenHash = createHash("sha256")
        .update(rawToken, "utf8")
        .digest("hex");

      const found = await repository.findRefreshSessionByHash(tokenHash);

      if (!found) {
        throw new AppError(
          401,
          "UNAUTHENTICATED",
          "Refresh token not found"
        )
      }


      const result = await repository.transaction(async(trx) => {
        const user = await repository.lockUserById(trx, found.user_id);
        const session = await repository.lockRefreshSessionById(trx, found.id);

        if (!user || !session ||
            session.user_id !== user.id) {
              throw new AppError(
                401,
                "UNAUTHENTICATED",
                "Invalid refresh token"
              )
        }

        const now = await repository.currentTime(trx);

        if (
          session.revoked_at != null ||
          user.disabled_at != null ||
          (user.role === "customer" && user.email_verified_at == null)
        ) {
          throw new AppError(401, "UNAUTHENTICATED", "Invalid refresh token");
        }

        // SEC-02: commit family revocation even if the replayed token has expired.
        if (session.used_at != null) {
          await repository.revokeRefreshFamily(trx, session.family_id, now);
          return { status: "replayed" };
        }

        remainingRefreshMs(session.expires_at, now);

        const updatedCount = await repository.markRefreshSessionUsed(trx, session.id, now);

        if (updatedCount !== 1) {
          await repository.revokeRefreshFamily(
            trx,
            session.family_id,
            now
          )

          return {status: "replayed"};
        }
        const newToken = randomBytes(32)
          .toString("base64url");

        const newTokenHash = createHash("sha256")
          .update(newToken, "utf8")
          .digest("hex");

        await repository.insertRefreshSession(trx, {
          "id": randomUUID(),
          "user_id": user.id,
          "family_id": session.family_id,
          "token_hash": newTokenHash,
          "expires_at": session.expires_at,
          "used_at": null,
          "revoked_at": null

        });

        const response = refreshResponseSchema.safeParse({
          accessToken: await issueAccessToken(user),
          expiresIn: 900,
        });

        if (!response.success) {
          throw new Error("Invalid refresh response");
        }

        // Roll back the rotation if the family expired while signing the JWT.
        remainingRefreshMs(session.expires_at, await repository.currentTime(trx));

        return {
          data: response.data,
          refreshToken: newToken,
          expiresAt: session.expires_at,
        };
      });

      if (result?.status === "replayed") {
        throw new AppError(
                401,
                "UNAUTHENTICATED",
                "Invalid refresh token"
              )
      }
      return result;
  },

  async logout(rawToken) {
    if (typeof(rawToken) !== "string" ||
          !/^[A-Za-z0-9_-]{43}$/.test(rawToken)) {
        throw new AppError(
            401,
            "UNAUTHENTICATED",
            "Invalid refresh token",
          );
    }

    const tokenHash = createHash("sha256")
      .update(rawToken, "utf8")
      .digest("hex");

    const found = await repository.findRefreshSessionByHash(tokenHash);

    if (!found) {
      throw new AppError(
            401,
            "UNAUTHENTICATED",
            "Invalid refresh token",
          );
    }

    return repository.transaction(async (trx) => {
      const user = await repository.lockUserById(trx, found.user_id);
      const session = await repository.lockRefreshSessionById(trx, found.id);

      if (!user ||
          !session ||
          session.user_id !== user.id
      ) {
        throw new AppError(
            401,
            "UNAUTHENTICATED",
            "Invalid refresh token",
          );
      }

      const now = await repository.currentTime(trx);
      await repository.revokeRefreshFamily(trx, session.family_id, now);

      const response = logoutResponseSchema.safeParse({
        loggedOut: true,
      });

      if (!response.success) {
        throw new Error("Invalid logout response");
      }
      
      return {
        data: response.data,
      }
    });
  }
}}
