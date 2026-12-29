import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { useState } from "react";
import { setLanguage } from "../../lib/i18n.js";
import { usePanel } from "./shared.jsx";
import { createMemoryRouter, RouterProvider, Link, useNavigate } from "react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { api } from "../../api/client.js";
import { useSession } from "../../app/providers.jsx";
import { CatalogAdmin } from "../admin/catalog.jsx";
import { Showtimes, vietnamInput } from "./showtimes.jsx";
import { SalesReport } from "./reports.jsx";

// This suite checks report rows and filters. Playwright exercises the actual chart and chunk failure.
vi.mock("./sales-chart.jsx", () => ({ default: () => null }));
vi.mock("../../app/providers.jsx", () => ({ useSession: vi.fn() }));
const response = data => ({ data: { data } });
const list = (items, total = items.length) => response({ items, pagination: { page: 1, pageSize: 12, total } });
const show = { id: "show1", movieId: "00000000-0000-4000-8000-000000000001", cinemaId: "00000000-0000-4000-8000-000000000003", auditoriumId: "00000000-0000-4000-8000-000000000002", status: "draft",
  format: "2D", startsAt: "2026-12-21T18:20:00.000Z" };
const click = async name => fireEvent.click(await screen.findByRole("button", { name }));
let client;
function mount(page, role) {
  useSession.mockReturnValue({ user: { id: "u", role, cinemaId: "00000000-0000-4000-8000-000000000003" }, version: 1 });
  const router = createMemoryRouter([
    { path: "/", element: <>{page}<Link to="/away">Rời trang</Link></> },
    { path: "/away", element: <p>Đã rời trang</p> },
  ]);
  render(<QueryClientProvider client={client}><RouterProvider router={router} /></QueryClientProvider>);
}
beforeEach(() => {
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  vi.spyOn(api, "get").mockImplementation(async path => {
    if (path.endsWith("/movies")) return list([{ id: "00000000-0000-4000-8000-000000000001", title: "Phim A" }]);
    if (path.endsWith("/cinemas")) return list([{ id: "00000000-0000-4000-8000-000000000003", name: "Rạp A", address: "TP.HCM", status: "active" }]);
    if (path.endsWith("/auditoriums")) return list([{ id: "00000000-0000-4000-8000-000000000002", name: "P1", cinemaId: "00000000-0000-4000-8000-000000000003" }]);
    if (path.endsWith("/attendees")) return list([{ ticketId: "t", seatLabel: "A1", contactNameMasked: "An N***",
      contactName: "private-name", qrToken: "private-code", status: "valid", checkedInAt: null }]);
    if (path.endsWith("/showtimes")) return list([show]);
    if (path.endsWith("/sales")) return response({ groupBy: "day", items: [], pagination: { page: 1, pageSize: 12, total: 0 },
      totals: { netRevenueVnd: 90000, ticketRevenueVnd: 80000, comboRevenueVnd: 10000, issuedTicketCount: 2,
        cancelledTicketCount: 1, occupancyRate: 0.25, soldSeatCount: 1, capacity: 4 } });
    return list([]);
  });
});
afterEach(() => client.clear());

it("staff can read masked attendees without Admin calls or management actions", async () => {
  mount(<Showtimes />, "staff");
  await click("Khán giả");
  expect(await screen.findByText("An N***")).toBeVisible();
  expect(screen.queryByText(/private-name|private-code/)).toBeNull();
  expect(screen.queryByRole("button", { name: /Xóa|Sửa|Tạo suất|Mở bán/ })).toBeNull();
  expect(api.get.mock.calls.some(([path]) => path.startsWith("/admin/"))).toBe(false);
});

it("editing a draft preserves Vietnam time across midnight and reports conflicts", async () => {
  expect(vietnamInput(show.startsAt)).toBe("2026-12-22T01:20:00");
  const put = vi.spyOn(api, "put").mockRejectedValue({ response: { status: 409, data: { error: { code: "SHOWTIME_OVERLAP" } } } });
  mount(<Showtimes />, "admin");
  await screen.findByRole("cell", { name: "Phim A", exact: true });
  await click("Sửa");
  await click("Lưu suất");
  expect(await screen.findByRole("alert")).toHaveTextContent("15 phút");
  expect(put).toHaveBeenCalledWith("/operations/showtimes/show1",
    { movieId: "00000000-0000-4000-8000-000000000001", auditoriumId: "00000000-0000-4000-8000-000000000002", startsAt: show.startsAt, format: "2D" });
});

it("manager must confirm a status transition before a write", async () => {
  const put = vi.spyOn(api, "put").mockResolvedValue(response({}));
  const publicKey = ["quickbook", "/showtimes", { movieId: show.movieId }];
  client.setQueryData(publicKey, { pages: [], pageParams: [] });
  mount(<Showtimes />, "manager");
  await click("Mở bán");
  expect(put).not.toHaveBeenCalled();
  await click("Xác nhận");
  await waitFor(() => expect(put).toHaveBeenCalledWith("/operations/showtimes/show1/status", { status: "on_sale" }));
  await waitFor(() => expect(client.getQueryState(publicKey).isInvalidated).toBe(true));
});

it("sales displays server totals and keeps manager requests scoped by Core", async () => {
  mount(<SalesReport />, "manager");
  expect(await screen.findByText("25%")).toBeVisible();
  expect(screen.getByText("Không có dữ liệu phù hợp.")).toBeVisible();
  expect(screen.queryByRole("figure")).toBeNull();
  expect(screen.queryByRole("combobox", { name: "Rạp" })).toBeNull();
  fireEvent.change(screen.getByLabelText(/Nhóm theo/), { target: { value: "movie" } });
  await click("Xem báo cáo");
  await waitFor(() => expect(api.get.mock.calls.some(([url, { params }]) =>
    url.endsWith("/sales") && params.groupBy === "movie" && params.pageSize === 12 && !("cinemaId" in params))).toBe(true));
  const count = api.get.mock.calls.length;
  fireEvent.change(screen.getByLabelText("Từ ngày"), { target: { value: "2050-01-01" } });
  fireEvent.change(screen.getByLabelText("Đến ngày"), { target: { value: "2049-01-01" } });
  await click("Xem báo cáo");
  expect(await screen.findByRole("alert")).toHaveTextContent("366");
  expect(screen.getByLabelText("Đến ngày")).toHaveAccessibleDescription(/366/);
  expect(api.get.mock.calls.length).toBe(count);
});

it.each([
  [400, "Yêu cầu không hợp lệ. Vui lòng kiểm tra lại thông tin.", "Invalid request. Please check the information and try again."],
  [413, "Dữ liệu gửi lên quá lớn. Vui lòng giảm dung lượng và thử lại.", "The request is too large. Reduce its size and try again."],
  [415, "Định dạng dữ liệu không được hỗ trợ. Vui lòng kiểm tra lại.", "Unsupported data format. Please check the format and try again."],
  [418, "Không thể xử lý yêu cầu. Vui lòng thử lại sau.", "Could not process the request. Please try again later."],
  [500, "Máy chủ gặp lỗi. Vui lòng thử lại sau.", "The server encountered an error. Please try again later."],
  [503, "Máy chủ gặp lỗi. Vui lòng thử lại sau.", "The server encountered an error. Please try again later."],
  [409, "Dữ liệu đã thay đổi hoặc thao tác bị trùng. Vui lòng kiểm tra lại.", "The data changed or the action was already taken. Check again."],
  [undefined, "Chưa kết nối được dịch vụ. Vui lòng thử lại.", "Could not reach the service. Try again."],
])("Admin movie deletion distinguishes HTTP %s from a network failure in both languages", async (status, viText, enText) => {
  const error = status
    ? { response: { status, data: { error: { message: "private database details" } } } }
    : new Error("private network details");
  const write = vi.spyOn(api, "request").mockRejectedValue(error);
  mount(<CatalogAdmin />, "admin");
  await click("Phim");
  await screen.findByText("Phim A");
  await click("Xóa");
  await click("Xác nhận xóa");
  expect(await screen.findByRole("alert")).toHaveTextContent(viText);
  expect(write).toHaveBeenCalledWith(expect.objectContaining({ method: "delete", url: "/admin/movies/" + show.movieId }));
  expect(screen.queryByText(/private/)).toBeNull();
  try {
    await act(() => setLanguage("en"));
    expect(screen.getByRole("alert")).toHaveTextContent(enText);
    expect(screen.queryByText(/private/)).toBeNull();
    expect(write).toHaveBeenCalledTimes(1);
  } finally {
    act(() => setLanguage("vi"));
  }
});

it("admin confirms deletion and closing the confirmation leaves data untouched", async () => {
  const write = vi.spyOn(api, "request").mockResolvedValue(response({}));
  const publicKeys = [["schedule-filter-options"], ["checkout-combos", show.id], ["seatmap", show.id]];
  for (const key of publicKeys) client.setQueryData(key, {});
  mount(<CatalogAdmin />, "admin");
  await click("Xóa");
  await click("Giữ lại");
  expect(write).not.toHaveBeenCalled();
  for (const key of publicKeys) expect(client.getQueryState(key).isInvalidated).toBe(false);
  await click("Xóa");
  await click("Xác nhận xóa");
  await waitFor(() => expect(write).toHaveBeenCalledWith(expect.objectContaining({ method: "delete", url: "/admin/cinemas/00000000-0000-4000-8000-000000000003" })));
  await waitFor(() => {
    for (const key of publicKeys) expect(client.getQueryState(key).isInvalidated).toBe(true);
  });
});

const change = (key, value) => fireEvent.change(document.querySelector('[name="' + key + '"]'), { target: { value } });
const requests = suffix => api.get.mock.calls.filter(([path]) => path.endsWith(suffix));
const conflict = code => ({ response: { status: 409, data: { error: { code, message: "private" } } } });

// Finish the write in the same React batch as the blocked navigation, before
// the router effect runs. POST still has edits, refetch has cleared the form.
it.each(["POST", "refetch"])("never replays a blocked link when %s finishes in the same batch", phase => {
  const confirm = vi.spyOn(window, "confirm").mockReturnValue(true);
  function SavingPanel() {
    const [busy, setBusy] = useState(true);
    const panel = usePanel(busy);
    const navigate = useNavigate();
    return <>
      <button onClick={panel.markDirty}>Edit</button>
      <button onClick={() => {
        navigate("/away");
        panel.markClean();
        setBusy(false);
      }}>Finish</button>
      <span>{busy ? "Saving" : "Saved"}</span>
    </>;
  }
  mount(<SavingPanel />, "admin");
  if (phase === "POST") fireEvent.click(screen.getByText("Edit"));
  fireEvent.click(screen.getByText("Finish"));
  expect(screen.getByText("Saved")).toBeVisible();
  expect(confirm).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText("Rời trang"));
  expect(screen.getByText("Đã rời trang")).toBeVisible();
});

it("keeps catalog edits on cancelled close, resource switch and route navigation", async () => {
  const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
  mount(<CatalogAdmin />, "admin");
  await click("Sửa");
  expect(document.activeElement).toHaveClass("panel");
  change("name", "Chưa lưu");
  await click("Đóng");
  await click("Ghế");
  fireEvent.click(screen.getByText("Rời trang"));
  await waitFor(() => expect(confirm).toHaveBeenCalledTimes(3));
  expect(screen.getByDisplayValue("Chưa lưu")).toBeVisible();
  confirm.mockReturnValue(true);
  await click("Đóng");
  expect(screen.getByRole("button", { name: "Sửa" })).toHaveFocus();
  await click("Ghế");
  expect(await screen.findByText("Không có dữ liệu phù hợp.")).toBeVisible();
});

it("blocks switching resources during a save, keeps failed data and explains a locked layout", async () => {
  const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
  let reject;
  const write = vi.spyOn(api, "request").mockImplementation(() => new Promise((_, fail) => { reject = fail; }));
  mount(<CatalogAdmin />, "admin");
  await click("Sửa");
  change("name", "Cập nhật");
  await click("Lưu");
  await waitFor(() => expect(write).toHaveBeenCalledOnce());
  expect(screen.getByRole("button", { name: "Phòng" })).toBeDisabled();
  fireEvent.click(screen.getByText("Rời trang"));
  expect(confirm).not.toHaveBeenCalled();
  reject(conflict("LAYOUT_LOCKED"));
  expect(await screen.findByRole("alert")).toHaveTextContent("Sơ đồ ghế đã khóa");
  expect(confirm).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText("Rời trang"));
  expect(confirm).toHaveBeenCalledOnce();
  expect(screen.getByDisplayValue("Cập nhật")).toBeVisible();
});

it("protects unsaved showtimes across filters, paging, repeated clicks and actions", async () => {
  const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
  const fallback = api.get.getMockImplementation();
  api.get.mockImplementation((path, options) => path === "/operations/showtimes" && options.params.pageSize === 12
    ? list([show], 13) : fallback(path, options));
  const listRequests = () => requests("/showtimes").filter(([, options]) => options.params.pageSize === 12);
  mount(<Showtimes />, "admin");
  await screen.findByRole("cell", { name: "Phim A", exact: true });
  await click("Tạo suất");
  change("movieId", show.movieId);
  await click("Tạo suất");
  await click("Lọc suất");
  await click("Sau");
  await click("Khán giả");
  await click("Đóng");
  expect(confirm).toHaveBeenCalledTimes(4);
  expect(document.querySelector('[name="movieId"]')).toHaveValue(show.movieId);
  expect(listRequests()).toHaveLength(1);
  confirm.mockReturnValue(true);
  await click("Khán giả");
  expect(document.activeElement).toHaveClass("panel");
  await click("Đóng");
  expect(screen.getByRole("button", { name: "Khán giả" })).toHaveFocus();
  await click("Lọc suất");
  await waitFor(() => expect(listRequests()).toHaveLength(2));
});

it("hides old totals and pagination until submitted, identifies scope and refetches identical reports", async () => {
  mount(<SalesReport />, "admin");
  await screen.findByText("25%");
  await click("Xem báo cáo");
  await waitFor(() => expect(requests("/sales")).toHaveLength(2));
  await screen.findByText("25%");
  change("cinemaId", show.cinemaId);
  change("movieId", show.movieId);
  expect(screen.queryByText("25%")).toBeNull();
  expect(screen.queryByText("Sau")).toBeNull();
  change("fromDate", "2024-01-01");
  change("toDate", "2025-01-01");
  await click("Xem báo cáo");
  expect(await screen.findByRole("alert")).toHaveTextContent("366");
  expect(requests("/sales")).toHaveLength(2);
  expect(screen.queryByText("25%")).toBeNull();
  change("toDate", "2024-12-31");
  await click("Xem báo cáo");
  expect(await screen.findByText(/Tổng kỳ .*Rạp A · Phim A/)).toBeVisible();
  expect(requests("/sales")).toHaveLength(3);
});

it("derives manager rooms across scoped pages even with an empty filter and validates manual IDs", async () => {
  const post = vi.spyOn(api, "post").mockResolvedValue(response({}));
  const other = "00000000-0000-4000-8000-000000000099";
  const original = api.get.getMockImplementation();
  api.get.mockImplementation(async (path, options) => {
    if (!path.endsWith("/showtimes")) return original(path, options);
    const { page, pageSize, date } = options.params;
    if (pageSize !== 100 || date) return list([]);
    return page === 1 ? list([{ ...show, cinemaId: "foreign", auditoriumId: "excluded" }, show], 4)
      : list([show, { ...show, auditoriumId: other }], 4);
  });
  mount(<Showtimes />, "manager");
  await screen.findByText("Không có dữ liệu phù hợp.");
  change("date", "2030-01-01");
  await click("Lọc suất");
  await click("Tạo suất");
  await waitFor(() => expect([...document.querySelectorAll("datalist option")].map(o => o.value))
    .toEqual([show.auditoriumId, other]));
  expect(api.get.mock.calls.some(([url]) => url.startsWith("/admin/"))).toBe(false);
  change("movieId", show.movieId);
  change("auditoriumId", "bad");
  change("startsAt", "2030-01-01T20:30");
  await click("Lưu suất");
  expect(await screen.findByRole("alert")).toHaveTextContent("UUID");
  expect(post).not.toHaveBeenCalled();
  change("auditoriumId", other);
  await click("Lưu suất");
  await waitFor(() => expect(post).toHaveBeenCalledWith("/operations/showtimes",
    { movieId: show.movieId, auditoriumId: other, startsAt: "2030-01-01T13:30:00.000Z", format: "2D" }));
});

it("rejects invalid trailers and oversized durations, accepts null poster and empty genres", async () => {
  const write = vi.spyOn(api, "request").mockResolvedValue(response({}));
  mount(<CatalogAdmin />, "admin");
  await click("Phim");
  await screen.findByText("Phim A");
  await click("Thêm mới");
  for (const [name, value] of Object.entries({ title: "B", slug: "b", ageRating: "P", status: "coming_soon",
    durationMinutes: "2147483648", trailerUrl: "https://example.org/movie", releaseDate: "2027-01-01" })) change(name, value);
  await click("Lưu");
  expect(await screen.findByText(/mã video 11/)).toBeVisible();
  expect(screen.getByText("Giá trị quá lớn.")).toBeVisible();
  expect(write).not.toHaveBeenCalled();
  change("durationMinutes", "90");
  change("trailerUrl", "https://www.youtube.com/watch?v=abcdefghijk");
  await click("Lưu");
  await waitFor(() => expect(write).toHaveBeenCalledWith(expect.objectContaining({
    data: expect.objectContaining({ posterUrl: null, durationMinutes: 90, genreIds: [] }),
  })));
});

it.each([
  ["INVALID_SHOWTIME_TRANSITION", "giờ bắt đầu"], ["RESOURCE_INACTIVE", "ngừng hoạt động"],
  ["PRICE_UNAVAILABLE", "giá vé"], ["SHOWTIME_NOT_DRAFT", "suất nháp"],
])("shows safe guidance for %s", async (code, message) => {
  api.get.mockResolvedValueOnce(list([{ ...show, status: "on_sale" }]));
  vi.spyOn(api, "put").mockRejectedValue(conflict(code));
  mount(<Showtimes />, "manager");
  await click("Bắt đầu");
  await click("Xác nhận");
  const alert = await screen.findByRole("alert");
  expect(alert).toHaveTextContent(message);
  expect(alert).not.toHaveTextContent("private");
});

it("loads historical movie groups across pages without a public or Admin catalog", async () => {
  const archived = "00000000-0000-4000-8000-000000000099";
  const fallback = api.get.getMockImplementation();
  api.get.mockImplementation(async (url, config) => {
    const { page, groupBy, pageSize } = config.params;
    if (groupBy !== "movie" || pageSize !== 100) return fallback(url, config);
    const items = page === 1 ? [{ movieId: show.movieId, label: "Phim A" }]
      : [{ movieId: archived, label: "Phim lưu trữ" }];
    return response({ items, pagination: { page, pageSize: 1, total: 2 } });
  });
  mount(<SalesReport />, "manager");
  await screen.findByRole("option", { name: "Phim lưu trữ" });
  change("movieId", archived);
  await click("Xem báo cáo");
  await screen.findByText(/Tổng kỳ .*Phim lưu trữ/);
  expect(api.get.mock.calls.every(([url, { params }]) =>
    url === "/operations/reports/sales" && !("cinemaId" in params))).toBe(true);
  expect(api.get.mock.lastCall[1].params).toMatchObject({ movieId: archived, groupBy: "day", page: 1 });
  expect(requests("/sales").filter(([, { params }]) => params.pageSize === 100)
    .map(([, { params }]) => [params.page, params.movieId])).toEqual([[1, undefined], [2, undefined]]);
});

it("clears an old movie on a period change and retries a failed movie lookup", async () => {
  const fallback = api.get.getMockImplementation();
  let failed = false;
  api.get.mockImplementation(async (url, config) => {
    const { fromDate, pageSize } = config.params;
    if (pageSize !== 100) return fallback(url, config);
    if (fromDate === "2000-01-01") {
      if (!failed) { failed = true; throw new Error("offline"); }
      return list([{ movieId: show.cinemaId, label: "Phim kỳ trước" }]);
    }
    return list([{ movieId: show.movieId, label: "Phim kỳ này" }]);
  });
  mount(<SalesReport />, "manager");
  await screen.findByText("Phim kỳ này");
  change("movieId", show.movieId);
  change("fromDate", "2000-01-01");
  change("toDate", "2000-01-31");
  await click("Thử lại");
  await screen.findByText("Phim kỳ trước");
  expect(screen.queryByText("Phim kỳ này")).toBeNull();
  expect(document.querySelector('[name="movieId"]')).toHaveValue("");
  await click("Xem báo cáo");
  await screen.findByText(/Tổng kỳ 2000-01-01 .*Tất cả phim/);
  expect(api.get.mock.lastCall[1].params).not.toHaveProperty("movieId");
});

it("recovers from a report failure and keeps totals separate from the current page", async () => {
  const deferred = Promise.withResolvers();
  const fallback = api.get.getMockImplementation();
  let attempt = 0;
  api.get.mockImplementation((path, opts) => {
    if (!path.endsWith("/sales")) return fallback(path, opts);
    const { page, groupBy } = opts.params;
    if (++attempt === 1) return deferred.promise;
    const row = { label: groupBy + "-" + page, groupKey: String(page), netRevenueVnd: 30000,
      activeTicketCount: 1, occupancyRate: 0.2 };
    return response({ groupBy, items: [row], pagination: { page, pageSize: 12, total: 13 },
      totals: { netRevenueVnd: 90000, ticketRevenueVnd: 80000, comboRevenueVnd: 10000,
        issuedTicketCount: 2, cancelledTicketCount: 1, occupancyRate: 0.25, soldSeatCount: 1, capacity: 4 } });
  });
  mount(<SalesReport />, "admin");
  await screen.findByText("Đang tải báo cáo…");
  deferred.reject(new Error("offline"));
  await click("Thử lại");
  await screen.findByText("day-1");
  for (const group of ["cinema", "movie", "day"]) {
    change("groupBy", group);
    await click("Xem báo cáo");
    await screen.findByText(group + "-1");
    const link = screen.getByRole("link", { name: "Xem số liệu trong bảng" });
    expect(link.hash).toBe("#" + screen.getByRole("region", { name: "Bảng kết quả" }).id);
    await click("Sau");
    await screen.findByText(group + "-2");
    expect(screen.getByText("25%")).toBeVisible();
    expect(screen.getByText("20%")).toBeVisible();
    expect(screen.getByText(/90\.000/)).toBeVisible();
    expect(screen.getByText(/30\.000/)).toBeVisible();
  }
});

it("searches only the current showtime page without sending unsupported filters", async () => {
  const original = api.get.getMockImplementation();
  api.get.mockImplementation((path, params) => path.endsWith("/showtimes")
    ? list([{ ...show, auditoriumName: "Phòng xanh" }]) : original(path, params));
  mount(<Showtimes />, "staff");
  expect(await screen.findByText("Rạp A · Phòng xanh")).toBeVisible();
  const search = screen.getByRole("searchbox");
  fireEvent.change(search, { target: { value: "Phim khác" } });
  expect(screen.getByText("Không tìm thấy phim trong trang này.")).toBeVisible();
  fireEvent.change(search, { target: { value: " PHIM a " } });
  expect(screen.getByText("Rạp A · Phòng xanh")).toBeVisible();
  expect(requests("/showtimes")).toHaveLength(1);
  expect(requests("/admin/auditoriums")).toHaveLength(0);
});

it.each(["staff", "manager"])("uses the selected showtime for the room and attendees for %s", async role => {
  const original = api.get.getMockImplementation();
  const first = { ...show, auditoriumName: "  Phòng xanh  " };
  const second = {
    ...show, id: "show2", movieId: "00000000-0000-4000-8000-000000000004",
    auditoriumId: "00000000-0000-4000-8000-000000000005", auditoriumName: "Phòng đỏ",
  };
  api.get.mockImplementation((path, params) => {
    if (path.endsWith("/movies")) return list([
      { id: first.movieId, title: "Phim A" }, { id: second.movieId, title: "Phim B" },
    ]);
    if (path.endsWith("/showtimes")) return list([first, second]);
    if (path.endsWith("/show2/attendees")) {
      return list([{ ticketId: "t2", seatLabel: "B2", contactNameMasked: "Bình T***", status: "valid" }]);
    }
    return original(path, params);
  });
  mount(<Showtimes />, role);
  for (const [slot, film, seat, other] of [[second, "Phim B", "B2", first], [first, "Phim A", "A1", second]]) {
    const row = await screen.findByRole("row", { name: new RegExp(film) });
    const place = "Rạp A · " + slot.auditoriumName.trim();
    expect(within(row).getByText(place)).toBeVisible();
    fireEvent.click(within(row).getByRole("button", { name: "Khán giả" }));
    const name = "Danh sách khán giả · " + film + " · " + place;
    expect(await screen.findByRole("heading", { name })).toBeVisible();
    expect(await screen.findByRole("cell", { name: seat })).toBeVisible();
    expect(requests("/attendees").at(-1)[0]).toBe("/operations/showtimes/" + slot.id + "/attendees");
    for (const item of [slot, other]) expect(document.body.textContent).not.toContain(item.auditoriumId);
    await click("Đóng");
  }
  expect(requests("/admin/auditoriums")).toHaveLength(0);
});

it.each(["staff", "manager"])("does not expose auditorium UUIDs when Core omits the name for %s", async role => {
  mount(<Showtimes />, role);
  expect(await screen.findByText("Rạp A · Chưa có tên phòng")).toBeVisible();
  await click("Khán giả");
  expect(await screen.findByRole("heading", { name: /Danh sách khán giả.*Chưa có tên phòng/ })).toBeVisible();
  expect(screen.queryByText(new RegExp(show.auditoriumId))).toBeNull();
  expect(requests("/admin/auditoriums")).toHaveLength(0);
});

it("uses the Admin catalog when the showtime list only has a room ID", async () => {
  mount(<Showtimes />, "admin");
  expect(await screen.findByRole("cell", { name: "Rạp A", exact: true })).toBeVisible();
  expect(screen.getByRole("cell", { name: "P1", exact: true })).toBeVisible();
});

it("labels Manager room suggestions from the assigned cinema only", async () => {
  const original = api.get.getMockImplementation();
  api.get.mockImplementation((path, params) => path.endsWith("/showtimes")
    ? list([{ ...show, auditoriumName: "Phòng 1" }]) : original(path, params));
  mount(<Showtimes />, "manager");
  await click("Sửa");
  await waitFor(() => expect(document.querySelector("#room-ids option")).toHaveAttribute("label", "Phòng 1"));
  expect(requests("/admin/auditoriums")).toHaveLength(0);
});
