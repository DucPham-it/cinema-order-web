import { randomUUID } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { createUsersService } from "../src/modules/users/service.js";

function fixture(role = "staff") {
  const actor = { id: randomUUID(), role: "admin", cinemaId: null, authVersion: 1 };
  const admin = {
    id: actor.id, role: "admin", cinema_id: null, auth_version: 1, disabled_at: null,
  };
  const target = {
    id: randomUUID(), role, cinema_id: ["staff", "manager"].includes(role) ? randomUUID() : null,
    disabled_at: null, auth_version: 1,
  };
  const trx = {};
  const repository = {
    lockAdminTargets: vi.fn(async () => [admin, target]),
    lockCinema: vi.fn(),
    updateAccess: vi.fn(),
  };
  const authRepository = {
    transaction: vi.fn((work) => work(trx)),
    updatePassword: vi.fn(),
    revokeAllRefreshSessions: vi.fn(),
  };
  return {
    actor, admin, target, repository, authRepository,
    service: createUsersService({ repository, authRepository }),
  };
}

describe("Admin account permissions", () => {
  it.each([
    { auth_version: 2 },
    { disabled_at: new Date() },
    { role: "customer" },
  ])("rechecks the Admin after taking the locks (%o)", async (change) => {
    const f = fixture();
    Object.assign(f.admin, change);
    const params = { userId: f.target.id };
    const access = { role: "manager", cinemaId: f.target.cinema_id, disabled: false };
    const password = { newPassword: "Updated-123!" };
    const stale = { status: 401, code: "UNAUTHENTICATED" };
    await expect(f.service.updateUserAccess(f.actor, params, access)).rejects.toMatchObject(stale);
    await expect(f.service.adminResetPassword(f.actor, params, password)).rejects.toMatchObject(stale);
    expect(f.repository.updateAccess).not.toHaveBeenCalled();
    expect(f.authRepository.updatePassword).not.toHaveBeenCalled();
    expect(f.authRepository.revokeAllRefreshSessions).not.toHaveBeenCalled();
  });

  it.each([
    ["customer", "admin"], ["customer", "staff"], ["customer", "manager"],
    ["admin", "customer"], ["admin", "staff"], ["admin", "manager"],
    ["staff", "admin"], ["staff", "customer"],
    ["manager", "admin"], ["manager", "customer"],
  ])("rejects role changes from %s to %s", async (from, to) => {
    const f = fixture(from);
    const input = {
      role: to, cinemaId: ["staff", "manager"].includes(to) ? randomUUID() : null, disabled: false,
    };
    await expect(f.service.updateUserAccess(f.actor, { userId: f.target.id }, input))
      .rejects.toMatchObject({ status: 409, code: "ROLE_TRANSITION_NOT_ALLOWED" });
    expect(f.repository.lockCinema).not.toHaveBeenCalled();
    expect(f.repository.updateAccess).not.toHaveBeenCalled();
    expect(f.authRepository.revokeAllRefreshSessions).not.toHaveBeenCalled();
  });

  it("does not count a disabled Admin as a replacement for the last active Admin", async () => {
    const f = fixture("admin");
    f.target.disabled_at = new Date();
    const input = { role: "admin", cinemaId: null, disabled: true };
    await expect(f.service.updateUserAccess(f.actor, { userId: f.actor.id }, input))
      .rejects.toMatchObject({ status: 409, code: "LAST_ADMIN" });
    expect(f.repository.updateAccess).not.toHaveBeenCalled();
    expect(f.authRepository.revokeAllRefreshSessions).not.toHaveBeenCalled();
  });
});
