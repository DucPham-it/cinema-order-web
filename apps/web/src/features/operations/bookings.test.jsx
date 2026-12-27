import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { onlineManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { api } from "../../api/client.js";
import { Session } from "../../app/providers.jsx";
import { Workspace } from "./shared.jsx";
import { OperationsBookings } from "./bookings.jsx";

vi.mock("../../app/providers.jsx", async () => {
  const { createContext, useContext } = await import("react");
  const Session = createContext(null);
  return { Session, useSession: () => useContext(Session) };
});
const path = "/operations/bookings";
const result = (data, status = 200) => ({ data: { data }, status });
const list = (items, page = 1) => result({ items, pagination: { page, pageSize: 12, total: 13 } });
const date = "2026-12-25T16:00:00Z";
const order = { id: "b1", status: "confirmed", totalVnd: 95000, createdAt: date,
  showtimeId: "00000000-0000-4000-8000-000000000001", showtime: { startsAt: date, format: "2D" },
  ticketSubtotalVnd: 95000, comboSubtotalVnd: 0, seats: [{ seatLabel: "B4" }], combos: [],
  tickets: [{ id: "t1", status: "valid", seatLabel: "B4", qrToken: "private-token" }],
  contact: { name: "private-name" }, bookingCode: "private-code" };
const button = name => screen.findByRole("button", { name });
const click = async name => fireEvent.click(await button(name));
let client, current;
function mount(role = "admin") {
  const router = createMemoryRouter([{ path: "/", Component: Workspace, children: [
    { index: true, Component: OperationsBookings },
  ] }]);
  const view = role => <Session.Provider value={{ user: { role, id: role }, version: 1 }}>
    <QueryClientProvider client={client}><RouterProvider router={router} /></QueryClientProvider>
  </Session.Provider>;
  const app = render(view(role));
  return next => app.rerender(view(next));
}

beforeEach(() => {
  client = new QueryClient();
  current = { ...order };
  vi.spyOn(window, "confirm").mockReturnValue(true);
  vi.spyOn(api, "post").mockRejectedValue(new Error("offline"));
  vi.spyOn(api, "get").mockImplementation(async (url, { params }) => {
    if (url === "/admin/cinemas") return result({ items: [{ id: "a", name: "Rạp A" }], pagination: { total: 1 } });
    if (url === path) return list([current], params.page);
    if (url === path + "/b1") return result(current);
    throw new Error("Unexpected URL");
  });
});
afterEach(() => { client.clear(); vi.restoreAllMocks(); });
async function start(reason = "  Hỗ trợ  ") {
  mount();
  await click("Xem đơn b1");
  fireEvent.change(await screen.findByLabelText("Lý do hủy"), { target: { value: reason } });
}
const submit = () => click("Yêu cầu hủy đơn");

it("limits Manager to scoped reads and restores focus on Escape", async () => {
  mount("manager");
  const trigger = await button("Xem đơn b1");
  fireEvent.click(trigger);
  await screen.findByText("Vé B4 · Còn hiệu lực");
  expect(screen.queryByText(/private-/)).toBeNull();
  expect(screen.queryByLabelText("Rạp")).toBeNull();
  expect(screen.queryByLabelText("Lý do hủy")).toBeNull();
  expect(api.get.mock.calls.map(([url]) => url)).toEqual([path, path + "/b1"]);
  fireEvent.keyDown(document.activeElement, { key: "Escape" });
  expect(document.activeElement).toBe(trigger);
});

it("removes old details when the session switches to staff", async () => {
  const update = mount();
  await click("Xem đơn b1");
  await screen.findByLabelText("Lý do hủy");
  api.get.mockClear();
  update("staff");
  expect(screen.queryByText("Chi tiết đơn")).toBeNull();
  expect(screen.queryByText("Đơn đặt vé")).toBeNull();
  expect(api.get).not.toHaveBeenCalled();
});

it("validates UUID, filters and pages without losing applied filters", async () => {
  mount();
  await screen.findByText("Rạp A");
  const field = screen.getByLabelText("Mã suất chiếu");
  fireEvent.change(field, { target: { value: "bad" } });
  await click("Lọc đơn");
  await screen.findByRole("alert");
  fireEvent.change(field, { target: { value: order.showtimeId } });
  fireEvent.change(screen.getByLabelText("Rạp"), { target: { value: "a" } });
  fireEvent.change(screen.getByLabelText("Trạng thái đơn"), { target: { value: "confirmed" } });
  await click("Lọc đơn");
  await waitFor(() => expect(api.get).toHaveBeenCalledWith(path, expect.objectContaining({
    params: { showtimeId: order.showtimeId, cinemaId: "a", status: "confirmed", page: 1, pageSize: 12 },
  })));
  await click("Sau");
  await screen.findByText(/Trang 2/);
  expect(api.get.mock.lastCall[1].params).toMatchObject({ page: 2, cinemaId: "a", status: "confirmed" });
});

it.each(["   ", "a".repeat(501)])("rejects invalid reasons %#", async reason => {
  await start(reason);
  await submit();
  await screen.findByRole("alert");
  expect(api.post).not.toHaveBeenCalled();
});

it("does not send after declining or discard a dirty form on Escape", async () => {
  await start();
  window.confirm.mockReturnValue(false);
  await submit();
  await waitFor(() => expect(window.confirm).toHaveBeenCalled());
  fireEvent.keyDown(screen.getByLabelText("Lý do hủy"), { key: "Escape" });
  expect(screen.getByLabelText("Lý do hủy").value).toBe("  Hỗ trợ  ");
  expect(api.post).not.toHaveBeenCalled();
});

it.each([[200, "cancelled", /Đã hủy đơn/], [202, "cancellation_pending", /chưa xác nhận hoàn tiền/]])(
  "submits once and reloads detail and list for %i", async (status, state, message) => {
    await start();
    const pending = Promise.withResolvers();
    api.post.mockReturnValue(pending.promise);
    const form = screen.getByLabelText("Lý do hủy").form;
    fireEvent.submit(form);
    fireEvent.submit(form);
    await button("Đang gửi…");
    expect(api.post).toHaveBeenCalledTimes(1);
    expect(api.post).toHaveBeenCalledWith(path + "/b1/cancellations", { reason: "Hỗ trợ" }, { skipRefresh: true });
    current = { ...current, status: state };
    await act(async () => pending.resolve(result({ id: "b1", status: state }, status)));
    await screen.findByText(message);
    await waitFor(() => expect(screen.queryByLabelText("Lý do hủy")).toBeNull());
    for (const url of [path, path + "/b1"]) expect(api.get.mock.calls.filter(([u]) => url === u)).toHaveLength(2);
  });

it.each([401, 403, 404, 409, 422, 429])("renders safe errors for %i", async status => {
  await start();
  api.post.mockRejectedValue({ response: { status, data: { error: { message: "private-message" } } } });
  await submit();
  expect((await screen.findByRole("alert")).textContent).not.toContain("private-");
  expect(api.post).toHaveBeenCalledTimes(1);
});

it("blocks blind resubmission after a timeout and reconciles with GET", async () => {
  await start();
  api.post.mockRejectedValue({ code: "ECONNABORTED" });
  await submit();
  await screen.findByText(/Chưa rõ kết quả/);
  expect(screen.queryByLabelText("Lý do hủy")).toBeNull();
  current = { ...current, status: "cancelled" };
  await click("Kiểm tra lại trạng thái");
  await checkBoth("Đã hủy");
  expect(screen.queryByLabelText("Lý do hủy")).toBeNull();
  expect(screen.queryByText(/Chưa rõ kết quả/)).toBeNull();
  window.confirm.mockClear();
  await click("Đóng");
  expect(window.confirm).not.toHaveBeenCalled();
  expect(screen.queryByRole("region", { name: "Chi tiết đơn" })).toBeNull();
  expect(api.post).toHaveBeenCalledTimes(1);
});

it("keeps a policy refusal separate from payment success", async () => {
  await start();
  api.post.mockRejectedValue({ response: { status: 409, data: { error: { code: "CANCELLATION_NOT_ALLOWED" } } } });
  await submit();
  await screen.findByText(/không đủ điều kiện/);
  expect(screen.queryByText(/Đã hủy đơn/)).toBeNull();
});

it("ignores late cancellation responses after account changes", async () => {
  const update = mount();
  await click("Xem đơn b1");
  fireEvent.change(await screen.findByLabelText("Lý do hủy"), { target: { value: "Hỗ trợ" } });
  const pending = Promise.withResolvers();
  api.post.mockReturnValue(pending.promise);
  await submit();
  await button("Đang gửi…");
  update("staff");
  api.get.mockClear();
  await act(async () => pending.resolve(result({ id: "b1", status: "cancelled" })));
  expect(screen.queryByText(/Đã hủy đơn/)).toBeNull();
  expect(api.get).not.toHaveBeenCalled();
});

it("recovers when the last row on a later page disappears", async () => {
  mount("manager");
  await button("Xem đơn b1");
  api.get.mockResolvedValueOnce(result({ items: [], pagination: { page: 2, pageSize: 12, total: 12 } }));
  await click("Sau");
  await waitFor(() => expect(api.get).toHaveBeenCalledTimes(3));
  expect(api.get.mock.lastCall[1].params.page).toBe(1);
  await button("Xem đơn b1");
});

it("retries a failed list and shows the empty state", async () => {
  api.get.mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce(
    result({ items: [], pagination: { page: 1, pageSize: 12, total: 0 } }));
  mount("manager");
  await click("Thử lại");
  await screen.findByText(/Không có dữ liệu phù hợp/);
});

async function checkBoth(status) {
  await screen.findByRole("cell", { name: status });
  const panel = screen.getByRole("region", { name: "Chi tiết đơn" });
  await within(panel).findByText(status, { selector: "strong" });
}

it("requires a new GET after timeout even when the panel was closed offline", async () => {
  await start();
  await submit();
  await screen.findByText(/Chưa rõ kết quả/);
  await click("Đóng");
  api.get.mockClear();
  try {
    act(() => onlineManager.setOnline(false));
    await click("Xem đơn b1");
    await screen.findByText(/ngoại tuyến/);
    expect(screen.queryByLabelText("Lý do hủy")).toBeNull();
    expect(api.get).not.toHaveBeenCalled();
    const delayed = Promise.withResolvers();
    api.get.mockImplementation(async url => url === path ? list([current]) : delayed.promise);
    act(() => onlineManager.setOnline(true));
    await waitFor(() => expect(api.get).toHaveBeenCalledWith(path + "/b1", expect.anything()));
    expect(screen.queryByLabelText("Lý do hủy")).toBeNull();
    await act(async () => delayed.resolve(result(current)));
    await screen.findByLabelText("Lý do hủy");
    expect(api.post).toHaveBeenCalledTimes(1);
  } finally {
    act(() => onlineManager.setOnline(true));
  }
});

it("revalidates both views on reconnect and blocks cancellation until they agree", async () => {
  await start();
  try {
    act(() => onlineManager.setOnline(false));
    await screen.findByText(/ngoại tuyến/);
    current = { ...current, status: "cancelled" };
    const delayed = Promise.withResolvers();
    api.get.mockImplementation(async url => url === path ? list([current]) : delayed.promise);
    act(() => onlineManager.setOnline(true));
    await screen.findByRole("cell", { name: "Đã hủy" });
    expect(screen.queryByLabelText("Lý do hủy")).toBeNull();
    await act(async () => delayed.resolve(result(current)));
    await checkBoth("Đã hủy");
    expect(screen.queryByLabelText("Lý do hủy")).toBeNull();
    expect(api.post).not.toHaveBeenCalled();
  } finally {
    act(() => onlineManager.setOnline(true));
  }
});

it("refreshes the list if opening details expires a pending order", async () => {
  current = { ...order, status: "pending_payment" };
  mount();
  await screen.findByRole("cell", { name: "Chờ thanh toán" });
  current = { ...current, status: "expired" };
  await click("Xem đơn b1");
  await checkBoth("Hết hạn");
  expect(api.get.mock.calls.filter(([url]) => url === path)).toHaveLength(2);
  expect(screen.queryByLabelText("Lý do hủy")).toBeNull();
});

it("stops after one list refresh if Core still reports conflicting states", async () => {
  mount();
  await button("Xem đơn b1");
  api.get.mockResolvedValueOnce(result({ ...order, status: "pending_payment" }));
  await click("Xem đơn b1");
  await waitFor(() => expect(api.get.mock.calls.filter(([url]) => url === path)).toHaveLength(2));
  await screen.findByText(/chưa đồng bộ/);
  expect(screen.queryByLabelText("Lý do hủy")).toBeNull();
});

it("keeps a paid order locked until Admin rechecks the 202 result in both views", async () => {
  await start();
  current = { ...order, status: "cancellation_pending" };
  api.post.mockResolvedValue(result({ id: "b1", status: current.status }, 202));
  await submit();
  await checkBoth("Đã yêu cầu hủy");
  await screen.findByText(/chưa xác nhận hoàn tiền/);
  expect(screen.queryByText("Đã hủy đơn.")).toBeNull();
  expect(screen.queryByLabelText("Lý do hủy")).toBeNull();

  api.get.mockClear();
  current = { ...current, status: "cancelled" };
  await click("Kiểm tra lại trạng thái");
  await checkBoth("Đã hủy");
  for (const url of [path, path + "/b1"]) expect(api.get.mock.calls.some(([key]) => key === url)).toBe(true);
  expect(screen.queryByText(/chưa xác nhận hoàn tiền/)).toBeNull();
  expect(screen.queryByLabelText("Lý do hủy")).toBeNull();
  expect(api.post).toHaveBeenCalledTimes(1);
});

it("replaces a 202 notice when detail GET already confirms cancellation", async () => {
  await start();
  api.post.mockResolvedValue(result({ id: "b1", status: "cancellation_pending" }, 202));
  current = { ...current, status: "cancelled" };
  await submit();
  await checkBoth("Đã hủy");
  await screen.findByText("Đã hủy đơn.");
  expect(screen.queryByText(/chưa xác nhận hoàn tiền/)).toBeNull();
  expect(screen.queryByLabelText("Lý do hủy")).toBeNull();
});

it.each([401, 403])("requires the same Admin after %i, even after reopening", async status => {
  await start();
  api.post.mockRejectedValue({ response: { status } });
  await submit();
  await screen.findByText(/xác minh quyền quản trị viên/);
  expect(screen.queryByLabelText("Lý do hủy")).toBeNull();
  await click("Đóng");
  await click("Xem đơn b1");
  await checkBoth("Đã xác nhận");
  expect(screen.queryByLabelText("Lý do hủy")).toBeNull();
  for (const profile of [{ id: "other", role: "admin" }, { id: "admin", role: "manager" }]) {
    api.get.mockResolvedValueOnce(result(profile));
    await click("Kiểm tra lại trạng thái");
    await waitFor(() => expect(api.get.mock.lastCall[0]).toBe("/me"));
    expect(screen.queryByLabelText("Lý do hủy")).toBeNull();
  }
  api.get.mockResolvedValueOnce(result({ id: "admin", role: "admin" }));
  await click("Kiểm tra lại trạng thái");
  await screen.findByLabelText("Lý do hủy");
  expect(api.post).toHaveBeenCalledTimes(1);
});

it("does not clear a timeout when the response belongs to another order", async () => {
  await start();
  await submit();
  await screen.findByText(/Chưa rõ kết quả/);
  api.get.mockImplementation(async url => url === path ? list([order]) : result({ ...order, id: "b2" }));
  await click("Kiểm tra lại trạng thái");
  await screen.findByText(/Không thể xác minh/);
  expect(screen.getByText(/Chưa rõ kết quả/)).toBeTruthy();
  expect(screen.queryByLabelText("Lý do hủy")).toBeNull();
});

it("cleans the dirty form and timeout warning after automatic reconciliation", async () => {
  await start();
  await submit();
  await screen.findByText(/Chưa rõ kết quả/);
  try {
    act(() => onlineManager.setOnline(false));
    await screen.findByText(/ngoại tuyến/);
    current = { ...current, status: "cancellation_pending" };
    act(() => onlineManager.setOnline(true));
    await checkBoth("Đã yêu cầu hủy");
    expect(screen.getByText(/xác minh riêng kết quả hoàn tiền/)).toBeVisible();
    await waitFor(() => expect(screen.queryByText(/Chưa rõ kết quả/)).toBeNull());
    window.confirm.mockClear();
    await click("Đóng");
    expect(window.confirm).not.toHaveBeenCalled();
    expect(api.post).toHaveBeenCalledTimes(1);
  } finally {
    act(() => onlineManager.setOnline(true));
  }
});

it("does not imply work is still running when cancellation_pending persists after 202", async () => {
  await start();
  api.post.mockResolvedValue(result({ id: "b1", status: "cancellation_pending" }, 202));
  current = { ...current, status: "cancellation_pending" };
  await submit();
  await screen.findByText(/chưa xác nhận hoàn tiền/);
  expect(screen.queryAllByText(/đang xử lý|đang được xử lý/i)).toHaveLength(0);
  await click("Kiểm tra lại trạng thái");
  await checkBoth("Đã yêu cầu hủy");
  expect(screen.getByText(/xác minh riêng kết quả hoàn tiền/)).toBeVisible();
  expect(screen.queryByLabelText("Lý do hủy")).toBeNull();
  expect(api.post).toHaveBeenCalledTimes(1);
});
