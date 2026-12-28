import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { api } from "../../api/client.js";
import { useSession } from "../../app/providers.jsx";
import { setLanguage } from "../../lib/i18n.js";
import { AdminUsers } from "./users.jsx";

vi.mock("../../app/providers.jsx", () => ({ useSession: vi.fn() }));
const cinemaA = "00000000-0000-4000-8000-000000000001";
const cinemaB = "00000000-0000-4000-8000-000000000002";
const staff = { id: "s1", fullName: "Nhân viên A", email: "a@example.test", role: "staff", cinemaId: cinemaA, disabled: false };
const cinemas = [cinemaA, cinemaB].map(id => ({ id, name: "Rạp " + id, status: "active" }));
const response = data => ({ data: { data } });
const click = async name => fireEvent.click(await screen.findByRole("button", { name }));
const select = (name, value) => fireEvent.change(screen.getByRole("combobox", { name }), { target: { value } });
let session, client, row;
function mount() {
  const router = createMemoryRouter([{ path: "/", element: <AdminUsers /> }]);
  render(<QueryClientProvider client={client}><RouterProvider router={router} /></QueryClientProvider>);
}
beforeEach(() => {
  client = new QueryClient();
  row = { ...staff };
  session = { user: { id: "a1", role: "admin" }, version: 1, isCurrent: () => true, forgetSession: vi.fn() };
  useSession.mockReturnValue(session);
  vi.spyOn(window, "confirm").mockReturnValue(true);
  vi.spyOn(api, "get").mockImplementation(async (path, { params }) => {
    const rooms = path === "/admin/cinemas";
    return response({ items: rooms ? cinemas : [row], pagination: { ...params, total: rooms ? 2 : 13 } });
  });
  vi.spyOn(api, "put").mockImplementation(async (_, body) => {
    row = { ...row, ...body };
    return response(row);
  });
});
afterEach(() => { client.clear(); vi.restoreAllMocks(); setLanguage("vi"); });

it("translates admin roles and notices without changing the selection or staff identity", async () => {
  mount();
  await screen.findByRole("cell", { name: "Nhân viên" });
  select("Vai trò", "staff");
  await click("Sửa quyền");
  await act(() => setLanguage("en"));
  const filter = screen.getByRole("combobox", { name: "Role" });
  expect(filter).toHaveValue("staff");
  expect(Array.from(filter.options, option => option.text)).toEqual([
    "All roles", "Customer", "Staff", "Cinema manager", "Admin",
  ]);
  expect(screen.getByRole("cell", { name: "Staff" })).toBeVisible();
  expect(screen.getByRole("cell", { name: staff.fullName })).toBeVisible();
  expect(screen.getByText(/· Staff/)).toHaveTextContent(staff.email);
  act(() => setLanguage("vi"));
  select("Vai trò mới", "manager");
  await click("Lưu quyền");
  await screen.findByText("Đã cập nhật quyền truy cập.");
  await act(() => setLanguage("en"));
  expect(await screen.findByText("Access permissions updated.")).toBeVisible();
  expect(await screen.findByRole("cell", { name: "Cinema manager" })).toBeVisible();
  expect(api.put).toHaveBeenCalledTimes(1);
});

it("paginates server results and restarts at page one when filtering by role and cinema", async () => {
  mount();
  await click("Sau");
  await screen.findByText("Trang 2/2 · 13 mục");
  select("Vai trò", "staff");
  select("Rạp", cinemaA);
  await click("Lọc tài khoản");
  await screen.findByText("Trang 1/2 · 13 mục");
  expect(api.get).toHaveBeenLastCalledWith("/admin/users", expect.objectContaining({
    params: { page: 1, pageSize: 12, role: "staff", cinemaId: cinemaA },
  }));
});

it("confirms access changes and refreshes the directory after locking and unlocking", async () => {
  mount();
  await click("Sửa quyền");
  select("Vai trò mới", "manager");
  select("Rạp phân công", cinemaB);
  select("Trạng thái tài khoản", "locked");
  window.confirm.mockReturnValueOnce(false);
  await click("Lưu quyền");
  expect(api.put).not.toHaveBeenCalled();
  await click("Lưu quyền");
  await screen.findByRole("cell", { name: "Đã khóa" });
  expect(api.put).toHaveBeenCalledWith("/admin/users/s1/access",
    { role: "manager", cinemaId: cinemaB, disabled: true }, { skipRefresh: true });
  await click("Sửa quyền");
  select("Trạng thái tài khoản", "active");
  await click("Lưu quyền");
  await screen.findByRole("cell", { name: "Hoạt động" });
  expect(api.put).toHaveBeenCalledTimes(2);
});

it.each(["admin", "customer"])("limits %s to lock status with no cinema or employee password control", async role => {
  row = { ...row, role, cinemaId: null };
  mount();
  await click("Sửa quyền");
  expect(screen.queryByText("Đặt mật khẩu")).toBeNull();
  expect(screen.queryByText("Vai trò mới")).toBeNull();
  select("Trạng thái tài khoản", "locked");
  await click("Lưu quyền");
  await screen.findByRole("cell", { name: "Đã khóa" });
  expect(api.put).toHaveBeenCalledWith("/admin/users/s1/access", { role, cinemaId: null, disabled: true }, { skipRefresh: true });
});

it("keeps the session on LAST_ADMIN and never echoes server details", async () => {
  row = { ...row, role: "admin", id: "a1", cinemaId: null };
  api.put.mockRejectedValueOnce({ response: { status: 409, data: { error: { code: "LAST_ADMIN", message: "private" } } } });
  mount();
  await click("Sửa quyền");
  select("Trạng thái tài khoản", "locked");
  await click("Lưu quyền");
  expect(await screen.findByRole("alert")).toHaveTextContent("ít nhất một quản trị viên");
  expect(screen.queryByText(/private/)).toBeNull();
  expect(session.forgetSession).not.toHaveBeenCalled();
});

it.each(["staff", "manager"])("resets a selected %s without typing an ID or replaying the password", async role => {
  row = { ...row, role };
  mount();
  await click("Đặt mật khẩu");
  const input = screen.getByLabelText("Mật khẩu mới");
  fireEvent.change(input, { target: { value: "bad" } });
  await click("Đặt lại mật khẩu");
  const error = await screen.findByRole("alert");
  expect(error).toHaveTextContent("Mật khẩu cần ít nhất 8 ký tự.");
  expect(input).toHaveAccessibleDescription(error.textContent);
  expect(input).toHaveAttribute("aria-invalid", "true");
  expect(api.put).not.toHaveBeenCalled();
  const pending = Promise.withResolvers();
  api.put.mockReturnValueOnce(pending.promise);
  fireEvent.change(input, { target: { value: "demo-new-pass" } });
  fireEvent.submit(input.form);
  fireEvent.submit(input.form);
  await waitFor(() => expect(api.put).toHaveBeenCalledTimes(1));
  expect(api.put).toHaveBeenCalledWith("/admin/users/s1/password", { newPassword: "demo-new-pass" }, { skipRefresh: true });
  await act(async () => pending.resolve(response({ updated: true })));
  await screen.findByText("Đã đặt lại mật khẩu nhân viên.");
  await act(() => setLanguage("en"));
  expect(screen.getByText("The staff password was reset.")).toBeVisible();
  act(() => setLanguage("vi"));
  expect(api.put).toHaveBeenCalledTimes(1);
  expect(screen.queryByLabelText("Mật khẩu mới")).toBeNull();
  expect(session.forgetSession).not.toHaveBeenCalled();
});

it("ignores access results after a change of session", async () => {
  const pending = Promise.withResolvers();
  api.put.mockReturnValueOnce(pending.promise);
  mount();
  await click("Sửa quyền");
  select("Trạng thái tài khoản", "locked");
  await click("Lưu quyền");
  await waitFor(() => expect(api.put).toHaveBeenCalledTimes(1));
  session.isCurrent = () => false;
  await act(async () => pending.resolve(response({ ...staff, disabled: true })));
  expect(screen.queryByText("Đã cập nhật quyền truy cập.")).toBeNull();
});

it("prevents an old editor from overwriting an assignment refreshed in the background", async () => {
  mount();
  await click("Sửa quyền");
  select("Trạng thái tài khoản", "locked");
  row = { ...row, cinemaId: cinemaB };
  await act(async () => client.invalidateQueries());
  expect(await screen.findByRole("alert")).toHaveTextContent("chọn lại tài khoản");
  expect(screen.getByRole("button", { name: "Lưu quyền" })).toBeDisabled();
  expect(api.put).not.toHaveBeenCalled();
});
