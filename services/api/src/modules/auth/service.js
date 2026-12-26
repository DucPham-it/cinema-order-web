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
  registerSchema,
  verifyEmailSchema,
  resendVerificationSchema,
  requestPasswordResetSchema,
  resetPasswordSchema,
  acceptedSchema,
  verifiedSchema,
  resetPasswordResponseSchema,
  googleLoginSchema,
} from "../../../../../packages/contracts/schemas/auth.js";

import {
  AppError,
} from "../../../../../packages/server/http.js";

import { toUserDto } from "../users/dto.js";
import { remainingRefreshMs } from "./refresh-expiry.js";
import { createEmailToken, hashEmailToken } from "./email-token.js";
import { canReceiveEmail } from "./email-actions.js";
import { withEmailAction } from "./email-action-queue.js";
import {
  assertPasswordLength,
  checkPassword,
  hashPassword,
  invalidCredentials,
  replacePassword,
} from "./password.js";

const FAMILY_TTL_MS = 7 * 24 * 60 * 60 * 1000;

let dummyHashPromise;

function dummyPasswordHash() {
  // Generated once; never a real account password.
  // Unknown email still performs a bcrypt comparison.
  dummyHashPromise ??= hashPassword(randomBytes(32).toString("hex"));

  return dummyHashPromise;
}

const invalidEmailToken = () =>
  new AppError(409, "TOKEN_INVALID_OR_EXPIRED", "Invalid or expired token");

export function createAuthService({
  repository,
  issueAccessToken,
  emailActions,
  verifyGoogleToken=null,
}) {
  // The caller has just inserted the user or holds its row lock.
  async function queueActionEmail(trx, user, purpose) {
    const now = await repository.currentTime(trx);
    const action = createEmailToken(user.id, purpose, now);
    await repository.invalidateOpenEmailTokens(trx, user.id, purpose, now);
    await repository.insertEmailToken(trx, action.row);
    await repository.insertOutboxEvent(trx, emailActions.createEvent(user.email, action));
  }

  async function requestActionEmail(email, purpose) {
    await withEmailAction(email, () => repository.transaction(async (trx) => {
      const user = await repository.lockUserByEmail(trx, email);
      if (canReceiveEmail(user, purpose)) {
        await queueActionEmail(trx, user, purpose);
      }
    }));
    return acceptedSchema.parse({ accepted: true });
  }

  async function consumeEmailToken(token, purpose, newPassword) {
    const tokenHash = hashEmailToken(token);
    const found = await repository.findEmailTokenByHash(tokenHash);
    if (!found || found.purpose !== purpose || found.used_at != null) {
      throw invalidEmailToken();
    }

    // Keep bcrypt outside the transaction. Recheck the token after acquiring both locks.
    const passwordHash = purpose === "reset_password"
      ? await hashPassword(newPassword)
      : null;

    await repository.transaction(async (trx) => {
      const user = await repository.lockUserById(trx, found.user_id);
      const saved = await repository.lockEmailTokenById(trx, found.id);
      const now = await repository.currentTime(trx);
      if (
        !canReceiveEmail(user, purpose) ||
        !saved || saved.user_id !== user.id ||
        saved.purpose !== purpose || saved.token_hash !== tokenHash ||
        saved.used_at != null || new Date(saved.expires_at) <= now
      ) {
        throw invalidEmailToken();
      }

      const used = await repository.markEmailTokenUsed(trx, found.id, now);
      if (used !== 1) throw invalidEmailToken();

      if (purpose === "verify_email") {
        await repository.invalidateOpenEmailTokens(trx, user.id, purpose, now);
        await repository.setEmailVerified(trx, user.id, now);
      } else {
        await replacePassword(repository, trx, user.id, passwordHash, now);
      }
    });
  }

  async function createGoogleLoginSession(trx, user) {
    if (user.role !== "customer") {
      throw new AppError(
        403,
        "FORBIDDEN",
        "Google login is only available for customers",
      );
    }

    return createLoginSession(trx, user);
  }
  async function createLoginSession(trx, user) {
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

    return {
      data: response.data,
      refreshToken,
      expiresAt,
    };
  }
  return {
    async login(rawInput) {
      const input = loginSchema.parse(rawInput);
      assertPasswordLength(input.password);

      const fallbackHash = await dummyPasswordHash();

      const snapshot = await repository.findUserByEmail(
        input.email,
      );

      await checkPassword(
        input.password,
        snapshot?.password_hash ?? fallbackHash,
      );

      if (!snapshot) {
        throw invalidCredentials();
      }

      return repository.transaction(async (trx) => {
        const user = await repository.lockUserById(
          trx,
          snapshot.id,
        );

        if (
          !user ||
          user.email !== input.email ||
          user.password_hash !== snapshot.password_hash ||
          user.auth_version !== snapshot.auth_version
        ) {
          throw invalidCredentials();
        }

        return createLoginSession(trx, user);
      });
    },

    async createGoogleChallenge() {
      if (!verifyGoogleToken) {
        throw new AppError(
          403,
          "FORBIDDEN",
          "Google login is not enabled",
        );
      }

      const challengeToken = randomBytes(32)
        .toString("base64url");

      const nonce = hashGoogleChallenge(challengeToken);

      await repository.transaction(async (trx) => {
        await repository.deleteExpiredGoogleChallenges(trx);

        await repository.insertGoogleChallenge(
          trx,
          nonce,
        );
      });

      return {
        data: {
          nonce,
          expiresIn: 300,
        },
        challengeToken,
      };
    },

    async loginWithGoogle(rawInput, challengeToken) {
      const input = googleLoginSchema.parse(rawInput);

      if (!verifyGoogleToken) {
        throw new AppError(
          403,
          "FORBIDDEN",
          "Google login is not enabled",
        );
      }

      if (
        typeof challengeToken !== "string" ||
        !/^[A-Za-z0-9_-]{43}$/.test(challengeToken)
      ) {
        throw invalidGoogleChallenge();
      }
      // Xác thực ID token bên ngoài transaction.
      const identity = await verifyGoogleToken(
        input.credential,
      );

      const expectedNonce =
        hashGoogleChallenge(challengeToken);

      if (identity.nonce !== expectedNonce) {
        throw invalidGoogleChallenge();
      }

      const consumed = await repository.transaction(
        async (trx) =>
          repository.consumeGoogleChallenge(
            trx,
            expectedNonce,
          ),
      );

      if (consumed !== 1) {
        throw invalidGoogleChallenge();
      }
      // Trường hợp tài khoản Google đã tồn tại.
      const existingSession = await repository.transaction(
        async (trx) => {
          const user = await repository.lockUserByGoogleSub(
            trx,
            identity.googleSub,
          );

          if (!user) return null;

          return createGoogleLoginSession(trx, user);
        },
      );

      if (existingSession) {
        return existingSession;
      }

      // Tạo mật khẩu ngẫu nhiên cho tài khoản mới.
      // Không lưu mật khẩu gốc và không gửi cho người dùng.
      const passwordHash = await hashPassword(
        randomBytes(32).toString("hex"),
      );

      return repository.transaction(async (trx) => {

        // Kiểm tra lại sau khi hash mật khẩu,
        // đề phòng request khác đã tạo tài khoản.
        let user = await repository.lockUserByGoogleSub(
          trx,
          identity.googleSub,
        );

        if (user) {
          return createGoogleLoginSession(trx, user);
        }

        const now = await repository.currentTime(trx);

        const created = await repository.insertGoogleCustomer(
          trx,
          {
            email: identity.email,
            google_sub: identity.googleSub,
            full_name: identity.fullName,
            password_hash: passwordHash,
            role: "customer",
            cinema_id: null,
            email_verified_at: now,
            disabled_at: null,
            auth_version: 1,
          },
        );

        if (created) {
          user = await repository.lockUserById(
            trx,
            created.id,
          );
        } else {
          // Request đồng thời có thể đã tạo user.
          user = await repository.lockUserByGoogleSub(
            trx,
            identity.googleSub,
          );
        }

        if (!user) {
          const existingUser =
            await repository.lockUserByEmail(
              trx,
              identity.email,
            );

          if (existingUser) {
            if (
              existingUser.role !== "customer" ||
              existingUser.disabled_at != null
            ) {
              throw new AppError(
                403,
                "FORBIDDEN",
                "Google login is not available for this account",
              );
            }

            throw new AppError(
              409,
              "EMAIL_ALREADY_EXISTS",
              "Email already belongs to an existing account",
            );
          }

          throw new Error("Failed to create Google customer");
        }

        return createGoogleLoginSession(trx, user);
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
  },

    async register(rawInput) {
      const input = registerSchema.parse(rawInput);
      const passwordHash = await hashPassword(input.password);

      await repository.transaction(async (trx) => {
        const created = await repository.insertCustomer(trx, {
          email: input.email,
          password_hash: passwordHash,
          full_name: input.fullName,
          role: "customer",
          cinema_id: null,
          email_verified_at: null,
          disabled_at: null,
          auth_version: 1,
        });

        if (created) {
          await queueActionEmail(trx, { id: created.id, email: input.email }, "verify_email");
        }
      });

      // A duplicate email gets the same response and leaves the account untouched.
      return acceptedSchema.parse({ accepted: true });
    },

    async verifyEmail(rawInput) {
      const { token } = verifyEmailSchema.parse(rawInput);
      await consumeEmailToken(token, "verify_email");
      return verifiedSchema.parse({ verified: true });
    },

    async requestEmailVerification(rawInput) {
      const { email } = resendVerificationSchema.parse(rawInput);
      return requestActionEmail(email, "verify_email");
    },

    async requestPasswordReset(rawInput) {
      const { email } = requestPasswordResetSchema.parse(rawInput);
      return requestActionEmail(email, "reset_password");
    },

    async resetPassword(rawInput) {
      const { token, newPassword } = resetPasswordSchema.parse(rawInput);
      await consumeEmailToken(token, "reset_password", newPassword);
      return resetPasswordResponseSchema.parse({ updated: true });
    },
  };
}
function hashGoogleChallenge(token) {
  return createHash("sha256")
    .update(token, "utf8")
    .digest("hex");
}

const invalidGoogleChallenge = () =>
  new AppError(
    401,
    "GOOGLE_CHALLENGE_INVALID",
    "Invalid or expired Google login challenge",
  );