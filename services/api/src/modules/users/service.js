import {
  changePasswordSchema,
  passwordUpdatedSchema,
  updateMeSchema,
} from "../../../../../packages/contracts/schemas/users.js";
import { AppError } from "../../../../../packages/server/http.js";
import {
  assertPasswordLength,
  checkPassword,
  hashPassword,
  replacePassword,
} from "../auth/password.js";
import { toUserDto } from "./dto.js";

const unauthenticated = () =>
  new AppError(
    401,
    "UNAUTHENTICATED",
    "Authentication required",
  );

function assertCurrentUser(actor, user) {
  if (
    !user ||
    user.id !== actor.id ||
    user.disabled_at != null ||
    user.auth_version !== actor.authVersion ||
    user.role !== actor.role ||
    (user.cinema_id ?? null) !== (actor.cinemaId ?? null) ||
    (user.role === "customer" && user.email_verified_at == null)
  ) {
    throw unauthenticated();
  }
}

export function createUsersService({ repository, authRepository }) {
  // Use the same row lock and lock order as refresh and email reset.
  function withLockedUser(actor, work) {
    return authRepository.transaction(async (trx) => {
      const user = await authRepository.lockUserById(trx, actor.id);
      assertCurrentUser(actor, user);
      return work(trx, user);
    });
  }

  return {
    async getMe(actor) {
      if (!actor?.id) throw unauthenticated();
      const user = await repository.findById(actor.id);
      assertCurrentUser(actor, user);
      return toUserDto(user);
    },

    async updateMe(actor, rawInput) {
      if (!actor?.id) throw unauthenticated();
      const profile = updateMeSchema.parse(rawInput);

      return withLockedUser(actor, async (trx, user) => {
        const updated = await repository.updateProfile(trx, user.id, profile);
        return toUserDto(updated);
      });
    },

    async changePassword(actor, rawInput) {
      if (!actor?.id) throw unauthenticated();
      const { currentPassword, newPassword } = changePasswordSchema.parse(rawInput);
      assertPasswordLength(currentPassword);

      return withLockedUser(actor, async (trx, user) => {
        await checkPassword(currentPassword, user.password_hash);
        const hash = await hashPassword(newPassword);
        const now = await authRepository.currentTime(trx);
        await replacePassword(authRepository, trx, user.id, hash, now);
        return passwordUpdatedSchema.parse({ updated: true });
      });
    },
  };
}
