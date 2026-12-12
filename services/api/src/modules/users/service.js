import {
  AppError,
} from "../../../../../packages/server/http.js";

import { toUserDto } from "./dto.js";

const unauthenticated = () =>
  new AppError(
    401,
    "UNAUTHENTICATED",
    "Authentication required",
  );

export function createUsersService({ repository }) {
  return {
    async getMe(actor) {
      if (!actor?.id) {
        throw unauthenticated();
      }

      const user = await repository.findById(actor.id);

      // Recheck the current record, not client-supplied
      // user IDs, roles or account status.
      if (
        !user ||
        user.disabled_at != null ||
        user.auth_version !== actor.authVersion ||
        user.role !== actor.role ||
        (user.cinema_id ?? null) !==
          (actor.cinemaId ?? null) ||
        (
          user.role === "customer" &&
          user.email_verified_at == null
        )
      ) {
        throw unauthenticated();
      }

      return toUserDto(user);
    },
  };
}