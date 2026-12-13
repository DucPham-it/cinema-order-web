import {
  adminResetPasswordSchema,
  changePasswordSchema,
  createStaffSchema,
  listUsersQuerySchema,
  listUsersResponseSchema,
  passwordUpdatedSchema,
  updateMeSchema,
  updateUserAccessSchema,
  userIdParamsSchema,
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

const forbidden = () => new AppError(403, "FORBIDDEN", "Access denied");
const notFound = () => new AppError(404, "NOT_FOUND", "Resource not found");
const isStaffRole = (role) => role === "staff" || role === "manager";

function requireAdmin(actor) {
  if (!actor?.id) throw unauthenticated();
  if (actor.role !== "admin") throw forbidden();
}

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

  async function activeCinemaId(trx, id) {
    const cinema = await repository.lockCinema(trx, id);
    if (!cinema) throw notFound();
    if (cinema.status !== "active") {
      throw new AppError(409, "CINEMA_INACTIVE", "Cinema is inactive");
    }
    return cinema.id;
  }

  function withAdminTarget(actor, params, disablingAdmin, work) {
    const targetId = userIdParamsSchema.parse(params).userId.toLowerCase();
    // For a different target the locked, active caller is already a remaining Admin.
    const selfLock = disablingAdmin && actor.id === targetId;
    return authRepository.transaction(async (trx) => {
      const rows = await repository.lockAdminTargets(trx, actor.id, targetId, selfLock);
      assertCurrentUser(actor, rows.find((row) => row.id === actor.id));
      const target = rows.find((row) => row.id === targetId);
      if (!target) throw notFound();

      if (selfLock) {
        const otherAdmin = rows.some((row) =>
          row.id !== target.id && row.role === "admin" && row.disabled_at == null);
        if (!otherAdmin) {
          throw new AppError(409, "LAST_ADMIN", "At least one active Admin is required");
        }
      }
      return work(trx, target);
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

    async listUsers(actor, rawQuery) {
      requireAdmin(actor);
      const query = listUsersQuerySchema.parse(rawQuery);
      const { rows, total } = await repository.listUsers(query);
      const response = listUsersResponseSchema.safeParse({
        items: rows.map(toUserDto),
        pagination: { page: query.page, pageSize: query.pageSize, total },
      });
      if (!response.success) throw new Error("Invalid user list response");
      return response.data;
    },

    async createStaff(actor, rawInput) {
      requireAdmin(actor);
      const input = createStaffSchema.parse(rawInput);
      const passwordHash = await hashPassword(input.password);
      return withLockedUser(actor, async (trx) => {
        const cinemaId = await activeCinemaId(trx, input.cinemaId);
        const created = await repository.insertStaff(trx, {
          email: input.email,
          full_name: input.fullName,
          phone: input.phone ?? null,
          role: input.role,
          cinema_id: cinemaId,
          password_hash: passwordHash,
          email_verified_at: null,
          disabled_at: null,
        });
        if (!created) {
          throw new AppError(409, "EMAIL_ALREADY_EXISTS", "Email already exists");
        }
        return toUserDto(created);
      });
    },

    async updateUserAccess(actor, params, rawInput) {
      requireAdmin(actor);
      const { role, cinemaId, disabled } = updateUserAccessSchema.parse(rawInput);
      const disablingAdmin = role === "admin" && disabled;
      return withAdminTarget(actor, params, disablingAdmin, async (trx, target) => {
        if (target.role !== role && !(isStaffRole(target.role) && isStaffRole(role))) {
          throw new AppError(409, "ROLE_TRANSITION_NOT_ALLOWED", "Role change is not allowed");
        }

        const assignedId = cinemaId === null ? null : await activeCinemaId(trx, cinemaId);
        if (
          target.role === role &&
          target.cinema_id === assignedId &&
          (target.disabled_at != null) === disabled
        ) {
          return toUserDto(target);
        }

        const now = await authRepository.currentTime(trx);
        const updated = await repository.updateAccess(trx, target.id, {
          role,
          cinemaId: assignedId,
          disabledAt: disabled ? target.disabled_at ?? now : null,
        });
        await authRepository.revokeAllRefreshSessions(trx, target.id, now);
        return toUserDto(updated);
      });
    },

    async adminResetPassword(actor, params, rawInput) {
      requireAdmin(actor);
      const { newPassword } = adminResetPasswordSchema.parse(rawInput);
      return withAdminTarget(actor, params, false, async (trx, target) => {
        if (!isStaffRole(target.role)) throw forbidden();
        const hash = await hashPassword(newPassword);
        const now = await authRepository.currentTime(trx);
        await replacePassword(authRepository, trx, target.id, hash, now);
        return passwordUpdatedSchema.parse({ updated: true });
      });
    },
  };
}
