import { it, expect, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Routes, Route, useLocation, useNavigate } from "react-router";
import { AppProviders, useBooking, useSession } from "../../app/providers.jsx";
import { SeatMapPage } from "./page.jsx";
import { CheckoutPage } from "../checkout/checkout-page.jsx";
import { api } from "../../api/client.js";
import * as client from "../../api/client.js";

const showtimeId = "00000000-0000-4000-8000-000000000009";
const seatId = number => `00000000-0000-4000-8000-${String(number).padStart(12, "0")}`;
function mount() {
  return render(<AppProviders><MemoryRouter initialEntries={[`/showtimes/${showtimeId}/seats`]}><Routes><Route path="/showtimes/:showtimeId/seats" element={<SeatMapPage />} /></Routes></MemoryRouter></AppProviders>);
}
function stock() {
  vi.spyOn(api, "get").mockResolvedValue({ data: { data: { seats: Array.from({ length: 10 }, (_, i) => ({ id: seatId(i + 1), label: `A${i + 1}`, status: "available" })) } } });
}

it.each(["sold", "available", "error"])("waits for current inventory on return before showing cached A1 (%s)", async outcome => {
  const path = "/showtimes/" + showtimeId + "/seats";
  function Controls() {
    const navigate = useNavigate();
    return <><button onClick={() => navigate("/")}>Leave</button><button onClick={() => navigate(path)}>Return</button></>;
  }
  stock();
  render(<AppProviders><MemoryRouter initialEntries={[path]}><Controls /><Routes>
    <Route path={path} element={<SeatMapPage />} /><Route path="/" element={null} />
  </Routes></MemoryRouter></AppProviders>);
  const seat = { name: "A1" };
  await waitFor(() => expect(screen.getByRole("button", seat)).toBeEnabled());
  fireEvent.click(screen.getByText("Leave"));
  const refresh = Promise.withResolvers();
  api.get.mockReturnValueOnce(refresh.promise);
  fireEvent.click(screen.getByText("Return"));
  expect(screen.queryByRole("button", seat)).toBeNull();
  expect(api.get.mock.calls.filter(([url]) => url.endsWith("/seats"))).toHaveLength(2);
  if (outcome === "error") {
    refresh.reject(new Error("offline"));
    fireEvent.click(await screen.findByRole("button", { name: "Thử lại" }));
    expect(await screen.findByRole("button", seat)).toBeEnabled();
  } else {
    refresh.resolve({ data: { data: { seats: [{ id: seatId(1), label: "A1", status: outcome }] } } });
    expect((await screen.findByRole("button", seat)).disabled).toBe(outcome === "sold");
  }
});

function CheckoutProbe() {
  const location = useLocation();
  const { hold } = useBooking(location.state?.showtimeId);
  const navigate = useNavigate();
  return <><output data-testid="handoff">{JSON.stringify({ hold, location })}</output>
    <button onClick={() => navigate(-1)}>Quay lại chọn ghế</button></>;
}

it("keeps both holds when returning from B to A and checks out with A's updated hold", async () => {
  const otherShowtime = seatId(99);
  const path = id => "/showtimes/" + id + "/seats";
  const expiresAt = new Date(Date.now() + 240000).toISOString();
  const holds = new Map();
  vi.spyOn(api, "get").mockImplementation(async url => {
    if (url.endsWith("/combos")) return { data: { data: { items: [] } } };
    if (!url.endsWith("/seats")) return { data: { data: { cinemaId: "cinema" } } };
    const id = url.split("/")[2];
    return { data: { data: { seats: [1, 2].map(n => ({
      id: seatId(n), label: "A" + n, status: holds.get(id)?.seatIds.includes(seatId(n)) ? "held" : "available",
    })) } } };
  });
  const post = vi.spyOn(api, "post").mockImplementation(async (url, { seatIds }) => {
    if (url === "/bookings") return { data: { data: { id: "order", status: "confirmed", totalVnd: 0 } } };
    const id = url.split("/")[2];
    if (holds.has(id)) throw { response: { status: 409, data: { error: { code: "HOLD_ALREADY_ACTIVE" } } } };
    const hold = { id: "hold-" + id, showtimeId: id, holdToken: "token-" + id, version: 1, expiresAt, seatIds };
    holds.set(id, hold);
    return { data: { data: hold } };
  });
  const patch = vi.spyOn(api, "patch").mockImplementation(async (_, { seatIds }) => {
    const updated = { ...holds.get(showtimeId), seatIds, version: 2 };
    holds.set(showtimeId, updated);
    return { data: { data: updated } };
  });
  function Navigation() {
    const navigate = useNavigate();
    return <><button onClick={() => navigate(path(showtimeId))}>Suất A</button>
      <button onClick={() => navigate(path(otherShowtime))}>Suất B</button></>;
  }
  render(<AppProviders><MemoryRouter initialEntries={[path(showtimeId)]}><Navigation /><Routes>
    <Route path="/showtimes/:showtimeId/seats" element={<SeatMapPage checkoutEnabled />} />
    <Route path="/checkout" element={<><CheckoutProbe /><CheckoutPage /></>}>
      <Route path="payment" element={null} />
      <Route path="ticket" element={null} />
    </Route>
  </Routes></MemoryRouter></AppProviders>);
  const user = userEvent.setup();
  const click = async name => user.click(await screen.findByRole("button", { name, exact: true }));
  const checkout = async () => {
    await click("Tiếp tục →");
    return JSON.parse((await screen.findByTestId("handoff")).textContent).hold;
  };
  await click("A1"); await checkout();
  await click("Suất B"); await click("A2"); await checkout();
  await click("Suất A");
  expect(await screen.findByRole("button", { name: "A1" })).toHaveAttribute("aria-pressed", "true");
  expect(await checkout()).toEqual(holds.get(showtimeId));
  await click("Suất A");
  await click("A1"); await click("A2");
  expect((await checkout()).version).toBe(2);
  expect(patch).toHaveBeenCalledWith("/holds/hold-" + showtimeId, { seatIds: [seatId(2)], expectedVersion: 1 },
    expect.objectContaining({ headers: { "X-Hold-Token": "token-" + showtimeId } }));
  await user.type(screen.getByLabelText("Họ và tên"), "Linh");
  await user.type(screen.getByLabelText("Email nhận vé"), "linh@example.test");
  await user.type(screen.getByLabelText("Số điện thoại"), "0900000000");
  await click("Tiếp tục thanh toán →");
  expect(await screen.findByText("Đã xác nhận")).toBeVisible();
  expect(post).toHaveBeenCalledWith("/bookings", expect.objectContaining({ holdId: "hold-" + showtimeId, holdVersion: 2 }),
    { skipAuth: true, headers: { "X-Hold-Token": "token-" + showtimeId } });
  await click("Suất B");
  expect(await screen.findByRole("button", { name: "A2" })).toHaveAttribute("aria-pressed", "true");
  expect(await checkout()).toEqual(holds.get(otherShowtime));
  expect(post).toHaveBeenCalledTimes(3); // Two holds and one booking.
});

async function confirmGuestHold(enabled = true, token = "fixture-only", controls = null) {
  const hold = { id: "hold", showtimeId, version: 2, seatIds: [seatId(1)], holdToken: token,
    expiresAt: new Date(Date.now() + 240000).toISOString() };
  stock();
  vi.spyOn(api, "post").mockResolvedValue({ data: { data: hold } });
  render(<AppProviders><MemoryRouter initialEntries={[`/showtimes/${showtimeId}/seats`]}>{controls}<Routes>
    <Route path="/showtimes/:showtimeId/seats" element={<SeatMapPage checkoutEnabled={enabled} />} />
    <Route path="/checkout" element={<CheckoutProbe />} />
  </Routes></MemoryRouter></AppProviders>);
  const user = userEvent.setup();
  await user.click(await screen.findByRole("button", { name: "A1" }));
  await user.click(screen.getByRole("button", { name: enabled ? "Tiếp tục →" : "Giữ ghế" }));
  if (enabled) {
    await user.click(await screen.findByRole("button", { name: "Quay lại chọn ghế" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "A1" })).toBeEnabled());
  } else {
    await screen.findByRole("button", { name: "Đổi ghế" });
  }
  return { hold, user };
}

it.each(["empty", "missing seats", "wrong seats", "wrong showtime", "missing version", "missing guest token", "invalid deadline"])(
  "retries an invalid POST (%s) with the same key and selection", async kind => {
    stock();
    const hold = { id: "hold", showtimeId, seatIds: [seatId(1)], version: 1,
      expiresAt: new Date(Date.now() + 240000).toISOString(), holdToken: "fixture" };
    const invalid = {
      "missing seats": { seatIds: undefined },
      "wrong seats": { seatIds: [seatId(2)] },
      "wrong showtime": { showtimeId: seatId(99) },
      "missing version": { version: undefined },
      "missing guest token": { holdToken: null },
      "invalid deadline": { expiresAt: "invalid" },
    };
    const post = vi.spyOn(api, "post")
      .mockResolvedValueOnce({ data: kind === "empty" ? "" : { data: { ...hold, ...invalid[kind] } } })
      .mockResolvedValueOnce({ data: { data: hold } });
    mount();
    const user = userEvent.setup();
    const click = name => user.click(screen.getByRole("button", { name }));
    await user.click(await screen.findByRole("button", { name: "A1" }));
    await click("Giữ ghế");
    expect(screen.getByRole("alert")).toHaveTextContent("Chưa xác nhận");
    expect(screen.getByRole("button", { name: "A1" })).toHaveAttribute("aria-pressed", "true");
    await click("Giữ ghế");
    expect(post.mock.calls[0][2].headers["Idempotency-Key"]).toBeTruthy();
    expect(post.mock.calls[1][2].headers).toEqual(post.mock.calls[0][2].headers);
    expect(post.mock.calls[1][1]).toEqual(post.mock.calls[0][1]);
    expect(screen.getByRole("button", { name: "Đổi ghế" })).toBeEnabled();
  });

it("rejects a PATCH extending the original deadline and accepts a valid retry", async () => {
  const { user, hold } = await confirmGuestHold();
  const updated = { ...hold, version: 3, seatIds: [seatId(1), seatId(2)] };
  vi.spyOn(api, "patch")
    .mockResolvedValueOnce({ data: { data: { ...updated, expiresAt: new Date(Date.parse(hold.expiresAt) + 60000).toISOString() } } })
    .mockResolvedValueOnce({ data: { data: updated } });
  const click = name => user.click(screen.getByRole("button", { name }));
  await click("A2");
  await click("Tiếp tục →");
  expect(screen.queryByTestId("handoff")).toBeNull();
  await click("Tiếp tục →");
  await screen.findByTestId("handoff");
  expect(JSON.parse(screen.getByTestId("handoff").textContent).hold).toEqual(updated);
});

it.each([false, true])("clears a missing hold on PATCH 404 (retry: %s)", async retry => {
  const { user } = await confirmGuestHold(true, "fixture-only", <Controls />);
  const patch = vi.spyOn(api, "patch");
  if (retry) patch.mockRejectedValueOnce(new Error("timeout"));
  patch.mockRejectedValueOnce({ response: { status: 404, data: { error: { code: "NOT_FOUND" } } } });
  const click = name => user.click(screen.getByRole("button", { name }));
  await click("A2");
  await click("Tiếp tục →");
  if (retry) await click("Tiếp tục →");
  expect(screen.getByTestId("confirmed-hold")).toHaveTextContent("none");
  expect(screen.queryByTestId("handoff")).toBeNull();
  expect(screen.getByRole("alert")).toHaveTextContent("chọn lại ghế");
  expect(screen.getByRole("button", { name: "Tiếp tục →" })).toBeDisabled();
  await click("A3");
  expect(screen.getByRole("button", { name: "Tiếp tục →" })).toBeEnabled();
});

it.each([
  ["empty body", ""],
  ["empty envelope", {}],
  ["missing version", { data: { seatIds: [seatId(1), seatId(2)] } }],
  ["stale version", { data: { seatIds: [seatId(1), seatId(2)], version: 2 } }],
])("does not confirm a PATCH 200 with %s", async (_, data) => {
  const { user, hold } = await confirmGuestHold(true, "fixture-only", <Controls />);
  if (data.data) data = { data: { id: hold.id, showtimeId, expiresAt: hold.expiresAt, ...data.data } };
  vi.spyOn(api, "patch").mockResolvedValueOnce({ status: 200, data });
  await user.click(screen.getByRole("button", { name: "A2" }));
  await user.click(screen.getByRole("button", { name: "Tiếp tục →" }));
  expect(screen.getByTestId("confirmed-hold")).toHaveTextContent("none");
  expect(screen.queryByTestId("handoff")).toBeNull();
  expect(screen.getByRole("button", { name: "Tiếp tục →" })).toBeEnabled();
});

it("continues with the confirmed hold without a same-seat PATCH", async () => {
  const { user, hold } = await confirmGuestHold();
  const patch = vi.spyOn(api, "patch");
  await user.click(screen.getByRole("button", { name: "Tiếp tục →" }));
  expect(JSON.parse(screen.getByTestId("handoff").textContent).hold).toEqual(hold);
  expect(patch).not.toHaveBeenCalled();
});

it.each(["timeout", 408, 503])("blocks stale checkout and retries the exact PATCH after %s", async status => {
  const { hold, user } = await confirmGuestHold();
  const patch = vi.spyOn(api, "patch")
    .mockRejectedValueOnce(status === "timeout" ? new Error("timeout") : { response: { status } })
    .mockResolvedValueOnce({ data: { data: {
      id: hold.id, showtimeId, seatIds: [seatId(2)], version: 3, expiresAt: hold.expiresAt,
    } } });
  const button = name => screen.getByRole("button", { name });
  await user.click(button("A1"));
  await user.click(button("A2"));
  api.get.mockResolvedValue({ data: { data: { seats: [
    { id: seatId(1), label: "A1", status: "available" },
    { id: seatId(2), label: "A2", status: "held" },
  ] } } });
  await user.click(button("Tiếp tục →"));
  await screen.findByRole("alert");
  expect(screen.queryByTestId("handoff")).toBeNull();
  await waitFor(() => expect(screen.queryByRole("button", { name: "A3" })).toBeNull());
  expect(button("A2")).toHaveAttribute("aria-pressed", "true");
  expect(button("A1")).toBeDisabled();
  await user.click(button("Tiếp tục →"));
  expect(patch).toHaveBeenCalledTimes(2);
  for (const [path, body, config] of patch.mock.calls) {
    expect(path).toBe("/holds/hold");
    expect(body).toEqual({ expectedVersion: 2, seatIds: [seatId(2)] });
    expect(config.headers).toEqual({ "X-Hold-Token": hold.holdToken });
  }
  await screen.findByTestId("handoff");
  expect(JSON.parse(screen.getByTestId("handoff").textContent).hold)
    .toEqual({ ...hold, seatIds: [seatId(2)], version: 3 });
});

it.each([429, 422])("keeps checkout locked on retry %s and discards the change at expiry", async status => {
  const { user, hold } = await confirmGuestHold();
  vi.spyOn(api, "patch").mockRejectedValueOnce(new Error("timeout"))
    .mockRejectedValueOnce({ response: { status } });
  const click = name => user.click(screen.getByRole("button", { name }));
  await click("A2");
  await click("Tiếp tục →");
  await click("Tiếp tục →");
  expect(screen.queryByTestId("handoff")).toBeNull();
  expect(screen.getByRole("button", { name: "Tiếp tục →" })).toBeEnabled();
  vi.spyOn(Date, "now").mockReturnValue(Date.parse(hold.expiresAt));
  fireEvent.focus(window);
  expect(screen.getByRole("alert")).toHaveTextContent("Đã hết thời gian giữ ghế");
  expect(screen.getByRole("button", { name: "Tiếp tục →" })).toBeDisabled();
  expect(screen.queryByTestId("handoff")).toBeNull();
});

it("keeps Checkout from reading the stale hold across navigation and clears a conflicting retry", async () => {
  function Navigation() {
    const navigate = useNavigate();
    return <><button onClick={() => navigate("/checkout")}>Checkout</button>
      <button onClick={() => navigate(-1)}>Back</button></>;
  }
  const { user } = await confirmGuestHold(true, "fixture-only", <Navigation />);
  vi.spyOn(api, "patch").mockRejectedValueOnce(new Error("timeout"))
    .mockRejectedValueOnce({ response: { status: 409, data: { error: { code: "HOLD_VERSION_CONFLICT" } } } });
  const click = name => user.click(screen.getByRole("button", { name }));
  await click("A2");
  await click("Tiếp tục →");
  await click("Checkout");
  expect(JSON.parse(screen.getByTestId("handoff").textContent).hold).toBeNull();
  await click("Back");
  await click("Tiếp tục →");
  expect(screen.getByRole("alert")).toHaveTextContent("đã thay đổi");
  expect(screen.queryByTestId("handoff")).toBeNull();
  expect(screen.getByRole("button", { name: "Tiếp tục →" })).toBeDisabled();
});

it("passes the confirmed hold through context only and hides checkout during edits", async () => {
  const { hold, user } = await confirmGuestHold();
  const second = screen.getByRole("button", { name: "A2" });
  await user.click(second);
  expect(screen.queryByTestId("handoff")).toBeNull();
  await user.click(second);
  await user.click(screen.getByRole("button", { name: "Tiếp tục →" }));
  const result = JSON.parse(screen.getByTestId("handoff").textContent);
  expect(result.hold).toEqual(hold);
  expect(result.location).toMatchObject({ pathname: "/checkout", search: "", hash: "" });
  expect(result.location.state).toEqual({ showtimeId });
});

it("requires a checkout route for a confirmed guest hold", async () => {
  await confirmGuestHold(false);
  expect(screen.queryByTestId("handoff")).toBeNull();
});

it("rechecks expiry on click before the next countdown tick", async () => {
  const { hold } = await confirmGuestHold();
  const button = screen.getByRole("button", { name: "Tiếp tục →" });
  vi.spyOn(Date, "now").mockReturnValue(Date.parse(hold.expiresAt));
  fireEvent.click(button);
  expect(screen.queryByTestId("handoff")).toBeNull();
});

it("limits selection to eight positions", async () => {
  stock(); mount(); const user = userEvent.setup();
  await screen.findByRole("button", { name: "A1", exact: true });
  for (let i = 1; i <= 8; i++) await user.click(screen.getByRole("button", { name: `A${i}`, exact: true }));
  expect(screen.getByRole("button", { name: "A9", exact: true })).toBeDisabled();
  expect(screen.getByText("Đã chọn 8/8 vị trí ghế.")).toBeVisible();
});

function Controls() {
  const navigate = useNavigate();
  const booking = useBooking();
  const session = useSession();
  return <><button onClick={() => navigate(`/showtimes/${seatId(99)}/seats`)}>Đổi suất</button>
    <button onClick={session.forgetSession}>Xóa phiên</button><output data-testid="confirmed-hold">{booking.hold?.showtimeId ?? "none"}</output></>;
}

it.each(["Đổi suất", "Xóa phiên"])("late hold response cannot repopulate state after %s", async action => {
  stock();
  let finish;
  const post = vi.spyOn(api, "post").mockImplementation(() => new Promise(resolve => { finish = resolve; }));
  render(<AppProviders><MemoryRouter initialEntries={[`/showtimes/${showtimeId}/seats`]}><Controls /><Routes><Route path="/showtimes/:showtimeId/seats" element={<SeatMapPage />} /></Routes></MemoryRouter></AppProviders>);
  const user = userEvent.setup();
  await user.click(await screen.findByRole("button", { name: "A1", exact: true }));
  await user.click(screen.getByRole("button", { name: "Giữ ghế", exact: true }));
  await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
  await user.click(screen.getByRole("button", { name: action }));
  finish({ data: { data: { id: "late", showtimeId, version: 1, seatIds: [seatId(1)], expiresAt: new Date(Date.now() + 300000).toISOString() } } });
  await screen.findByText("Đã chọn 0/8 vị trí ghế.");
  expect(screen.getByTestId("confirmed-hold")).toHaveTextContent("none");
  if (action === "Đổi suất") expect(post.mock.calls[0][2].signal.aborted).toBe(true);
});

it("PATCH preserves expiry/token; a rejected change restores server-confirmed selection", async () => {
  stock();
  const expiresAt = new Date(Date.now() + 240000).toISOString();
  vi.spyOn(api, "post").mockResolvedValue({ data: { data: { id: "hold", showtimeId, version: 1, seatIds: [seatId(1)], expiresAt, holdToken: "fixture-only" } } });
  const patch = vi.spyOn(api, "patch")
    .mockResolvedValueOnce({ data: { data: { id: "hold", showtimeId, version: 2, seatIds: [seatId(2)], expiresAt } } })
    .mockRejectedValueOnce({ response: { status: 409 } });
  mount(); const user = userEvent.setup();
  await user.click(await screen.findByRole("button", { name: "A1", exact: true }));
  await user.click(screen.getByRole("button", { name: "Giữ ghế", exact: true }));
  await screen.findByRole("button", { name: "Đổi ghế", exact: true });
  await user.click(screen.getByRole("button", { name: "A1", exact: true }));
  await user.click(screen.getByRole("button", { name: "A2", exact: true }));
  await user.click(screen.getByRole("button", { name: "Đổi ghế", exact: true }));
  await waitFor(() => expect(patch).toHaveBeenCalledTimes(1));
  await waitFor(() => expect(screen.getByRole("button", { name: "Đổi ghế", exact: true })).toBeEnabled());
  expect(patch.mock.calls[0][1]).toEqual({ seatIds: [seatId(2)], expectedVersion: 1 });
  expect(patch.mock.calls[0][2].headers).toEqual({ "X-Hold-Token": "fixture-only" });
  expect(screen.getByRole("status")).toHaveTextContent(/Còn [34]:/);
  await user.click(screen.getByRole("button", { name: "A2", exact: true }));
  await user.click(screen.getByRole("button", { name: "A3", exact: true }));
  await user.click(screen.getByRole("button", { name: "Đổi ghế", exact: true }));
  await screen.findByRole("alert");
  expect(screen.getByRole("button", { name: "A2", exact: true })).toHaveAttribute("aria-pressed", "true");
  expect(screen.getByRole("button", { name: "A3", exact: true })).toHaveAttribute("aria-pressed", "false");
});

it("polls every three seconds and stops polling/countdown on unmount", async () => {
  vi.useFakeTimers();
  try {
    const clear = vi.spyOn(globalThis, "clearInterval");
    stock(); const get = api.get;
    const view = mount();
    await vi.advanceTimersByTimeAsync(1);
    expect(get.mock.calls.filter(([url]) => url.endsWith("/seats"))).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(3000);
    expect(get.mock.calls.filter(([url]) => url.endsWith("/seats"))).toHaveLength(2);
    view.unmount();
    expect(clear).toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(9000);
    expect(get.mock.calls.filter(([url]) => url.endsWith("/seats"))).toHaveLength(2);
  } finally { vi.useRealTimers(); }
});

it.each(["retry", "change seats", "Đổi suất", "Xóa phiên"])("POST after timeout: %s", async action => {
  stock();
  const post = vi.spyOn(api, "post").mockRejectedValue({ code: "ECONNABORTED" });
  render(<AppProviders><MemoryRouter initialEntries={["/showtimes/" + showtimeId + "/seats"]}><Controls />
    <Routes><Route path="/showtimes/:showtimeId/seats" element={<SeatMapPage />} /></Routes>
  </MemoryRouter></AppProviders>);
  const user = userEvent.setup();
  const click = async name => user.click(await screen.findByRole("button", { name, exact: true }));
  await click("A1");
  await click("Giữ ghế");
  await screen.findByRole("alert");
  if (action === "change seats") await click("A2");
  if (["Đổi suất", "Xóa phiên"].includes(action)) {
    await click(action);
    await screen.findByText("Đã chọn 0/8 vị trí ghế.");
    await click("A1");
  }
  await click("Giữ ghế");
  await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
  const [first, second] = post.mock.calls.map(call => call[2].headers);
  expect(first).toEqual({ "Idempotency-Key": expect.any(String), "X-Guest-Session": expect.any(String) });
  expect(first["Idempotency-Key"] === second["Idempotency-Key"]).toBe(action === "retry");
  expect(first["X-Guest-Session"] === second["X-Guest-Session"]).toBe(action !== "Xóa phiên");
});

it.each(["HOLD_EXPIRED", "HOLD_VERSION_CONFLICT"])("stops using the old version after %s", async code => {
  stock();
  const hold = { id: "hold", showtimeId, seatIds: [seatId(1)], version: 1, holdToken: "fixture", expiresAt: new Date(Date.now() + 240000).toISOString() };
  vi.spyOn(api, "post").mockResolvedValue({ data: { data: hold } });
  vi.spyOn(api, "patch").mockRejectedValue({ response: { status: 409, data: { error: { code } } } });
  mount();
  const user = userEvent.setup();
  const click = async name => user.click(await screen.findByRole("button", { name, exact: true }));
  await click("A1");
  await click("Giữ ghế");
  await screen.findByRole("status");
  await click("A2");
  await click("Đổi ghế");
  expect(await screen.findByRole("alert")).toHaveTextContent(code === "HOLD_EXPIRED" ? "hết hiệu lực" : "đã thay đổi");
  expect(screen.queryByText(/Còn .*giữ ghế/)).toBeNull();
  expect(screen.getByRole("button", { name: "Giữ ghế" })).toBeDisabled();
});

it.each(["sold", "held"])("removes a selected seat when polling reports %s", async status => {
  stock();
  mount();
  const user = userEvent.setup();
  const seat = await screen.findByRole("button", { name: "A1", exact: true });
  await user.click(seat);
  vi.mocked(api.get).mockResolvedValue({ data: { data: { seats: [{ id: seatId(1), label: "A1", status }] } } });
  await waitFor(() => expect(seat).toHaveAttribute("aria-pressed", "false"), { timeout: 4500 });
  expect(seat).toBeDisabled();
  expect(screen.getByRole("button", { name: "Giữ ghế" })).toBeDisabled();
});

it.each(["malformed response", "timeout"])("preserves a POST retry across 429 after %s", async outcome => {
  stock();
  const hold = { id: "hold", showtimeId, seatIds: [seatId(1)], version: 1,
    holdToken: "fixture", expiresAt: new Date(Date.now() + 240000).toISOString() };
  const post = vi.spyOn(api, "post").mockImplementationOnce(async () => {
    api.get.mockResolvedValue({ data: { data: { seats: [{ id: seatId(1), label: "A1", status: "held" }] } } });
    if (outcome === "timeout") throw new Error("timeout");
    return { status: 201, data: { data: {} } };
  }).mockRejectedValue({ response: { status: 429 } });
  mount();
  const user = userEvent.setup();
  const seat = await screen.findByRole("button", { name: "A1" });
  const save = screen.getByRole("button", { name: "Giữ ghế" });
  await user.click(seat);
  await user.click(save);
  await waitFor(() => expect(screen.queryByRole("button", { name: "A2" })).toBeNull());
  for (let i = 0; i < 2; i++) {
    await user.click(save);
    expect(screen.getByRole("alert")).toHaveTextContent("thử lại sau");
    expect(seat).toHaveAttribute("aria-pressed", "true");
    expect(save).toBeEnabled();
  }
  post.mockResolvedValueOnce({ data: { data: hold } });
  await user.click(save);
  await screen.findByRole("button", { name: "Đổi ghế" });
  expect(post).toHaveBeenCalledTimes(4);
  const headers = post.mock.calls[0][2].headers;
  expect(headers["Idempotency-Key"]).toBeTruthy();
  expect(headers["X-Guest-Session"]).toBeTruthy();
  for (const [url, body, config] of post.mock.calls) {
    expect(url).toBe(`/showtimes/${showtimeId}/holds`);
    expect(body).toEqual({ seatIds: hold.seatIds });
    expect(config.headers).toEqual(headers);
  }
});

it("retries the identical POST when polling shows held seats after a lost response", async () => {
  stock();
  const result = { id: "hold", showtimeId, seatIds: [seatId(1)], version: 1,
    holdToken: "fixture", expiresAt: new Date(Date.now() + 240000).toISOString() };
  const post = vi.spyOn(api, "post").mockImplementationOnce(async () => {
    vi.mocked(api.get).mockResolvedValue({ data: { data: { seats: [{ id: seatId(1), label: "A1", status: "held" }] } } });
    throw new Error("Lost response");
  }).mockResolvedValueOnce({ data: { data: result } });
  mount();
  const user = userEvent.setup();
  await user.click(await screen.findByRole("button", { name: "A1", exact: true }));
  const save = screen.getByRole("button", { name: "Giữ ghế" });
  await user.click(save);
  await screen.findByRole("alert");
  await waitFor(() => expect(screen.queryByRole("button", { name: "A2", exact: true })).toBeNull());
  await user.click(save);
  await screen.findByRole("button", { name: "Đổi ghế" });
  const [first, retry] = post.mock.calls;
  expect(retry[1]).toEqual(first[1]);
  expect(retry[2].headers).toEqual(first[2].headers);
});

it("the deadline clears selected seats and a late PATCH cannot restore an expired hold", async () => {
  stock();
  const hold = { id: "first", showtimeId, version: 1, seatIds: [seatId(1)], holdToken: "fixture" };
  vi.spyOn(api, "post").mockImplementation(async () => ({
    data: { data: { ...hold, expiresAt: new Date(Date.now() + 2000).toISOString() } },
  }));
  let finish;
  const patch = vi.spyOn(api, "patch").mockImplementation(() => new Promise(resolve => { finish = resolve; }));
  const view = render(<AppProviders><MemoryRouter initialEntries={["/showtimes/" + showtimeId + "/seats"]}>
    <Controls /><Routes><Route path="/showtimes/:showtimeId/seats" element={<SeatMapPage />} /></Routes>
  </MemoryRouter></AppProviders>);
  const user = userEvent.setup();
  await user.click(await screen.findByRole("button", { name: "A1", exact: true }));
  vi.useFakeTimers();
  try {
    const click = name => fireEvent.click(screen.getByRole("button", { name, exact: true }));
    await act(async () => { click("Giữ ghế"); });
    expect(screen.getByTestId("confirmed-hold")).toHaveTextContent(showtimeId);
    click("A2");
    click("Đổi ghế");
    expect(patch).toHaveBeenCalledTimes(1);
    await act(async () => vi.advanceTimersByTimeAsync(2000));
    expect(patch.mock.calls[0][2].signal.aborted).toBe(true);
    expect(screen.getByRole("button", { name: "Giữ ghế" })).toBeDisabled();
    expect(screen.getByTestId("confirmed-hold")).toHaveTextContent("none");
    await act(async () => finish({ data: { data: {
      ...hold, version: 2, expiresAt: new Date(Date.now() + 300000).toISOString(),
    } } }));
    expect(screen.getByTestId("confirmed-hold")).toHaveTextContent("none");
    expect(screen.getByRole("alert")).toHaveTextContent("Đã hết thời gian giữ ghế");
    expect(screen.getByText("Đã chọn 0/8 vị trí ghế.")).toBeVisible();
    expect(screen.getByRole("button", { name: "Giữ ghế" })).toBeDisabled();
  } finally {
    view.unmount();
    vi.useRealTimers();
  }
});

it("a late PATCH from a previous showtime cannot replace a new Checkout handoff", async () => {
  const nextShow = seatId(99);
  const { user, hold } = await confirmGuestHold(true, "fixture-only", <Controls />);
  const pending = Promise.withResolvers();
  const patch = vi.spyOn(api, "patch").mockReturnValue(pending.promise);
  const button = name => screen.getByRole("button", { name });
  await user.click(button("A2"));
  await user.click(button("Tiếp tục →"));
  await waitFor(() => expect(patch).toHaveBeenCalledOnce());
  await user.click(button("Đổi suất"));
  expect(patch.mock.calls[0][2].signal.aborted).toBe(true);
  await waitFor(() => expect(button("A1")).toBeEnabled());
  expect(button("A1")).toHaveAttribute("aria-pressed", "false");
  expect(screen.queryByTestId("handoff")).toBeNull();
  const replacement = { ...hold, id: "next", showtimeId: nextShow, seatIds: [seatId(3)] };
  api.post.mockResolvedValueOnce({ data: { data: replacement } });
  await user.click(button("A3"));
  await user.click(button("Tiếp tục →"));
  await screen.findByTestId("handoff");
  await act(async () => pending.resolve({ data: { data: { ...hold, version: 3, seatIds: [seatId(1), seatId(2)] } } }));
  const current = JSON.parse(screen.getByTestId("handoff").textContent);
  expect(current.hold.id).toBe("next");
  expect(current.hold.showtimeId).toBe(nextShow);
  expect(current.hold.seatIds).toEqual([seatId(3)]);
  expect(current.location.state).toEqual({ showtimeId: nextShow });
});

it("logout releases the pending PATCH lock and a late success cannot restore Checkout", async () => {
  function SignOut() {
    const session = useSession();
    const booking = useBooking();
    return <><button onClick={session.signOut}>Sign out</button>
      <output data-testid="has-hold">{String(!!(booking.hold || booking.change))}</output></>;
  }
  vi.mocked(client.restoreSession).mockResolvedValueOnce({ id: "A", role: "customer" });
  const logout = vi.spyOn(client, "logout").mockResolvedValue();
  try {
    const { user, hold } = await confirmGuestHold(true, undefined, <SignOut />);
    const pending = Promise.withResolvers();
    const patch = vi.spyOn(api, "patch").mockReturnValue(pending.promise);
    const button = name => screen.getByRole("button", { name });
    await user.click(button("A2"));
    await user.click(button("Tiếp tục →"));
    await waitFor(() => expect(patch).toHaveBeenCalledOnce());
    expect(screen.getByTestId("has-hold")).toHaveTextContent("true");
    await user.click(button("Sign out"));
    expect(logout).toHaveBeenCalledOnce();
    expect(patch.mock.calls[0][2].signal.aborted).toBe(true);
    await waitFor(() => expect(button("A3")).toBeEnabled());
    await user.click(button("A3"));
    await act(async () => pending.resolve({ data: { data: { ...hold, version: 3, seatIds: [seatId(1), seatId(2)] } } }));
    expect(screen.getByTestId("has-hold")).toHaveTextContent("false");
    expect(screen.queryByTestId("handoff")).toBeNull();
    expect(button("A3")).toHaveAttribute("aria-pressed", "true");
  } finally { logout.mockRestore(); }
});

it.each([200, 404])("keeps a replacement hold on the same SeatMap after a late PATCH %s", async status => {
  function ReplaceHold() {
    const { change, dispatch } = useBooking();
    return <button disabled={!change} onClick={() => dispatch({ type: "confirmed", hold: {
      ...change.hold, id: "replacement", version: 1, seatIds: [seatId(3)], holdToken: "replacement-fixture",
    } })}>Replace hold</button>;
  }
  const { user, hold } = await confirmGuestHold(true, undefined, <ReplaceHold />);
  const pending = Promise.withResolvers();
  const patch = vi.spyOn(api, "patch").mockReturnValueOnce(pending.promise);
  const button = name => screen.getByRole("button", { name });
  await user.click(button("A2"));
  await user.click(button("Tiếp tục →"));
  expect(patch).toHaveBeenCalledOnce();
  await user.click(button("Replace hold"));
  const released = patch.mock.calls[0][2].signal.aborted && !button("A3").disabled;
  // Simulate a transport that settles even after cancellation.
  await act(async () => {
    if (status === 200) pending.resolve({ data: { data: { ...hold, version: 3, seatIds: [seatId(1), seatId(2)] } } });
    else pending.reject({ response: { status } });
  });
  expect(button("A3")).toHaveAttribute("aria-pressed", "true");
  expect(button("A2")).toHaveAttribute("aria-pressed", "false");
  expect(released).toBe(true);
  await user.click(screen.getByRole("button", { name: "Tiếp tục →" }));
  const current = JSON.parse(screen.getByTestId("handoff").textContent);
  expect(current.hold).toMatchObject({ id: "replacement", seatIds: [seatId(3)], version: 1 });
  expect(current.hold.holdToken === "replacement-fixture").toBe(true);
});

it("starts countdown immediately when selecting a seat and resets when deselected or expired", async () => {
  vi.useFakeTimers();
  let view;
  try {
    stock();
    view = mount();
    await act(async () => vi.advanceTimersByTimeAsync(1000));
    expect(screen.getByRole("button", { name: "A1", exact: true })).toBeEnabled();
    expect(screen.getByText("05:00")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "A1", exact: true }));
    await act(async () => vi.advanceTimersByTimeAsync(5000));
    expect(screen.getByText("04:55")).toBeVisible();
    // Selecting another seat does not reset the countdown.
    fireEvent.click(screen.getByRole("button", { name: "A2", exact: true }));
    await act(async () => vi.advanceTimersByTimeAsync(2000));
    expect(screen.getByText("04:53")).toBeVisible();
    // Deselecting all seats resets the countdown to 05:00.
    fireEvent.click(screen.getByRole("button", { name: "A1", exact: true }));
    fireEvent.click(screen.getByRole("button", { name: "A2", exact: true }));
    expect(screen.getByText("05:00")).toBeVisible();
    // Letting the 5-minute selection timer expire clears selected seats and alerts the user.
    fireEvent.click(screen.getByRole("button", { name: "A1", exact: true }));
    await act(async () => vi.advanceTimersByTimeAsync(5 * 60 * 1000));
    expect(screen.getByRole("alert")).toHaveTextContent("Đã hết thời gian giữ ghế");
    expect(screen.getByRole("button", { name: "A1", exact: true })).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByText("05:00")).toBeVisible();
  } finally {
    view?.unmount();
    vi.useRealTimers();
  }
});

it("accepts a pending POST hold that succeeds after the selection countdown expires", async () => {
  vi.useFakeTimers();
  let view;
  try {
    stock();
    const pendingPost = Promise.withResolvers();
    const post = vi.spyOn(api, "post").mockReturnValueOnce(pendingPost.promise);
    view = render(<AppProviders><MemoryRouter initialEntries={[`/showtimes/${showtimeId}/seats`]}><Routes>
      <Route path="/showtimes/:showtimeId/seats" element={<SeatMapPage checkoutEnabled />} />
      <Route path="/checkout" element={<CheckoutProbe />} />
    </Routes></MemoryRouter></AppProviders>);
    await act(async () => vi.advanceTimersByTimeAsync(1000));
    const seatA1 = screen.getByRole("button", { name: "A1", exact: true });
    fireEvent.click(seatA1);
    await act(async () => vi.advanceTimersByTimeAsync(4 * 60 * 1000 + 59 * 1000));
    expect(screen.getByText("00:01")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Tiếp tục →" }));
    expect(post).toHaveBeenCalledTimes(1);
    // Selection timer expires while POST is still in flight.
    await act(async () => vi.advanceTimersByTimeAsync(3000));
    expect(screen.queryByRole("alert")).toBeNull();
    expect(seatA1).toHaveAttribute("aria-pressed", "true");
    // Backend commits and returns the hold with its own expiresAt.
    const backendHold = {
      id: "hold-after-selection-expiry",
      showtimeId,
      seatIds: [seatId(1)],
      version: 1,
      holdToken: "fixture-token",
      expiresAt: new Date(Date.now() + 5 * 60 * 1000).toISOString(),
    };
    await act(async () => {
      pendingPost.resolve({ data: { data: backendHold } });
      await Promise.resolve();
    });
    const handoff = JSON.parse(screen.getByTestId("handoff").textContent);
    expect(handoff.hold).toEqual(backendHold);
  } finally {
    view?.unmount();
    vi.useRealTimers();
  }
});

it("preserves idempotency key for retry when an ambiguous POST fails after selection countdown expires", async () => {
  vi.useFakeTimers();
  let view;
  try {
    stock();
    const pendingPost = Promise.withResolvers();
    const post = vi.spyOn(api, "post").mockReturnValueOnce(pendingPost.promise);
    view = mount();
    await act(async () => vi.advanceTimersByTimeAsync(1000));
    const seatA1 = screen.getByRole("button", { name: "A1", exact: true });
    fireEvent.click(seatA1);
    await act(async () => vi.advanceTimersByTimeAsync(4 * 60 * 1000 + 59 * 1000));
    fireEvent.click(screen.getByRole("button", { name: "Giữ ghế", exact: true }));
    expect(post).toHaveBeenCalledTimes(1);
    // Selection timer expires while POST is pending.
    await act(async () => vi.advanceTimersByTimeAsync(2000));
    // Ambiguous failure (network timeout).
    await act(async () => {
      pendingPost.reject({ code: "ECONNABORTED" });
      await Promise.resolve();
    });
    expect(screen.getByRole("alert")).toHaveTextContent("Chưa xác nhận được kết quả");
    expect(seatA1).toHaveAttribute("aria-pressed", "true");
    // Further ticks must not clear selection or lose the idempotency key.
    await act(async () => vi.advanceTimersByTimeAsync(5000));
    expect(seatA1).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Giữ ghế", exact: true })).toBeEnabled();
    // Retry must reuse the exact same Idempotency-Key and confirm the hold.
    const backendHold = {
      id: "hold-retry",
      showtimeId,
      seatIds: [seatId(1)],
      version: 1,
      holdToken: "fixture-token",
      expiresAt: new Date(Date.now() + 4 * 60 * 1000).toISOString(),
    };
    post.mockResolvedValueOnce({ data: { data: backendHold } });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Giữ ghế", exact: true }));
      await Promise.resolve();
    });
    expect(post).toHaveBeenCalledTimes(2);
    expect(post.mock.calls[1][1]).toEqual(post.mock.calls[0][1]);
    expect(post.mock.calls[1][2].headers).toEqual(post.mock.calls[0][2].headers);
    expect(screen.getByRole("button", { name: "Đổi ghế", exact: true })).toBeEnabled();
  } finally {
    view?.unmount();
    vi.useRealTimers();
  }
});

it("blocks POST in save() when clicking continue after selection deadline before the timer effect runs", async () => {
  stock();
  const post = vi.spyOn(api, "post");
  const baseNow = Date.now();
  const nowSpy = vi.spyOn(Date, "now").mockReturnValue(baseNow);
  render(<AppProviders><MemoryRouter initialEntries={[`/showtimes/${showtimeId}/seats`]}><Routes>
    <Route path="/showtimes/:showtimeId/seats" element={<SeatMapPage checkoutEnabled />} />
    <Route path="/checkout" element={<CheckoutProbe />} />
  </Routes></MemoryRouter></AppProviders>);
  const seatA1 = await screen.findByRole("button", { name: "A1", exact: true });
  fireEvent.click(seatA1);
  // Jump wall-clock past the 5-minute selection deadline without waiting for the 1s interval tick.
  nowSpy.mockReturnValue(baseNow + 5 * 60 * 1000);
  fireEvent.click(screen.getByRole("button", { name: "Tiếp tục →" }));
  expect(post).not.toHaveBeenCalled();
  expect(screen.queryByTestId("handoff")).toBeNull();
  expect(screen.getByRole("alert")).toHaveTextContent("Đã hết thời gian giữ ghế");
  expect(seatA1).toHaveAttribute("aria-pressed", "false");
  expect(screen.getByRole("button", { name: "Tiếp tục →" })).toBeDisabled();
});
