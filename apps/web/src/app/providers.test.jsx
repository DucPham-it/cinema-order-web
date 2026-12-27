import { MemoryRouter } from "react-router";
import { CheckoutPage } from "../features/checkout/checkout-page.jsx";
import { StrictMode } from "react";
import { beforeEach, it, expect, vi } from "vitest";
import { act, render, renderHook, screen, waitFor } from "@testing-library/react";
import { useQueryClient } from "@tanstack/react-query";
import userEvent from "@testing-library/user-event";
import { AppProviders, bookingReducer, useBooking, useSession } from "./providers.jsx";
import * as client from "../api/client.js";
import { restoreSession } from "../api/client.js";

beforeEach(() => { vi.mocked(restoreSession).mockClear(); });

function Probe() {
  const session = useSession();
  return <><p>{session.ready ? session.user?.role ?? "guest" : "restoring"}</p><button onClick={session.forgetSession}>Forget</button></>;
}

it("session expiry removes the user, active hold and private cache under StrictMode", async () => {
  let expire;
  const unsubscribe = vi.fn();
  vi.spyOn(client, "onSessionExpired").mockImplementation(listener => {
    expire = listener;
    return unsubscribe;
  });
  vi.mocked(restoreSession).mockResolvedValue({ role: "admin" });
  function PrivateState() {
    const cache = useQueryClient();
    const { hold, dispatch } = useBooking();
    return <><button onClick={() => {
      cache.setQueryData(["me"], "private");
      dispatch({ type: "confirmed", hold: { id: "active", expiresAt: new Date(Date.now() + 60000).toISOString() } });
    }}>Seed</button><p>{hold?.id ?? "empty"} / {cache.getQueryData(["me"]) ?? "cleared"}</p></>;
  }
  const view = render(<StrictMode><AppProviders><Probe /><PrivateState /></AppProviders></StrictMode>);
  await screen.findByText("admin");
  await userEvent.click(screen.getByRole("button", { name: "Seed" }));
  expect(screen.getByText("active / private")).toBeVisible();
  act(() => expire());
  expect(screen.getByText("guest")).toBeVisible();
  expect(screen.getByText("empty / cleared")).toBeVisible();
  view.unmount();
  expect(unsubscribe).toHaveBeenCalledTimes(2);
});

it("bootstraps the session once under StrictMode even on public pages", async () => {
  vi.mocked(restoreSession).mockResolvedValue({ role: "staff" });
  render(<StrictMode><AppProviders><Probe /></AppProviders></StrictMode>);
  await screen.findByText("staff");
  expect(restoreSession).toHaveBeenCalledTimes(1);
});

it("clears the temporary avatar when the same customer starts a new session", async () => {
  const customer = { id: "customer", role: "customer" };
  vi.mocked(restoreSession).mockResolvedValue(customer);
  vi.spyOn(client, "login").mockResolvedValue(customer);
  const { result } = renderHook(useSession, { wrapper: AppProviders });
  await waitFor(() => expect(result.current.user).toEqual(customer));
  act(() => result.current.updateProfileAvatar("data:image/png;base64,fixture"));
  expect(result.current.profileAvatar).toBe("data:image/png;base64,fixture");
  act(() => result.current.forgetSession());
  expect(result.current.profileAvatar).toBe("");
  await act(() => result.current.signIn({}));
  expect(result.current.user).toEqual(customer);
  expect(result.current.profileAvatar).toBe("");
});

it("late restored profile cannot resurrect a cleared session", async () => {
  let finish;
  const get = vi.mocked(restoreSession).mockImplementation(() => new Promise(resolve => { finish = resolve; }));
  render(<AppProviders><Probe /></AppProviders>);
  await waitFor(() => expect(get).toHaveBeenCalledTimes(1));
  await userEvent.click(screen.getByRole("button", { name: "Forget" }));
  finish({ role: "admin" });
  await screen.findByText("guest");
  expect(screen.queryByText("admin")).not.toBeInTheDocument();
});

it("bookingReducer replaces a confirmed hold without mutating the previous selection", () => {
  const previous = { hold: { id: "first", version: 1 } };
  const hold = { id: "first", version: 2, seatIds: ["B2"] };
  expect(bookingReducer(previous, { type: "confirmed", hold })).toEqual({ hold });
  expect(previous.hold.version).toBe(1);
});

it("bookingReducer ignores unknown actions and clears all hold credentials", () => {
  const state = { hold: { id: "first", holdToken: "fixture" } };
  expect(bookingReducer(state, { type: "other" })).toBe(state);
  expect(bookingReducer(state, { type: "clear" })).toEqual({ hold: null });
});

it("expires hold credentials at the deadline without a mounted SeatMap", async () => {
  vi.useFakeTimers();
  try {
    vi.mocked(restoreSession).mockResolvedValue(null);
    const { result, unmount } = renderHook(useBooking, { wrapper: AppProviders });
    const hold = { id: "first", holdToken: "fixture", expiresAt: new Date(Date.now() + 1500).toISOString() };
    await act(async () => result.current.dispatch({ type: "confirmed", hold }));
    act(() => vi.advanceTimersByTime(1499));
    expect(result.current.hold).toEqual(hold);
    act(() => vi.advanceTimersByTime(1));
    expect(result.current.hold).toBeNull();
    unmount();
  } finally { vi.useRealTimers(); }
});

it("expires one showtime while preserving another showtime's pending seat change", async () => {
  vi.useFakeTimers();
  try {
    const { result } = renderHook(() => ({ a: useBooking("A"), b: useBooking("B") }), { wrapper: AppProviders });
    const holdA = { id: "a", showtimeId: "A", expiresAt: new Date(Date.now() + 1000).toISOString() };
    const holdB = { id: "b", showtimeId: "B", expiresAt: new Date(Date.now() + 5000).toISOString() };
    await act(async () => {
      result.current.a.dispatch({ type: "confirmed", hold: holdA });
      result.current.b.dispatch({ type: "confirmed", hold: holdB });
      result.current.b.dispatch({ type: "changingSeats", hold: holdB, seatIds: ["B2"] });
    });
    act(() => vi.advanceTimersByTime(1000));
    expect(result.current.a.hold).toBeNull();
    expect(result.current.b.change).toEqual({ hold: holdB, seatIds: ["B2"] });
    act(() => vi.advanceTimersByTime(4000));
    expect(result.current.b.change).toBeUndefined();
  } finally { vi.useRealTimers(); }
});

it("a delayed expiry callback cannot clear a replacement hold", async () => {
  vi.useFakeTimers();
  try {
    vi.mocked(restoreSession).mockResolvedValue(null);
    const { result, unmount } = renderHook(useBooking, { wrapper: AppProviders });
    const old = { id: "old", expiresAt: new Date(Date.now() + 1000).toISOString() };
    const next = { id: "new", expiresAt: new Date(Date.now() + 5000).toISOString() };
    await act(async () => result.current.dispatch({ type: "confirmed", hold: old }));
    act(() => result.current.dispatch({ type: "confirmed", hold: next }));
    act(() => vi.advanceTimersByTime(1000));
    act(() => result.current.dispatch({ type: "expired", hold: old }));
    expect(result.current.hold).toEqual(next);
    vi.setSystemTime(Date.now() + 5000);
    act(() => window.dispatchEvent(new Event("focus")));
    expect(result.current.hold).toBeNull();
    unmount();
  } finally { vi.useRealTimers(); }
});

it("isolates a pending seat change from Checkout and ignores late actions for the previous hold", () => {
  const hold = Object.freeze({ id: "a", version: 1, seatIds: Object.freeze(["A1"]) });
  const initial = Object.freeze({ hold });
  const change = { type: "changingSeats", hold, seatIds: Object.freeze(["B1"]) };
  const pending = bookingReducer(initial, change);
  expect(pending).toEqual({ hold: null, change: { hold, seatIds: ["B1"] } });
  expect(bookingReducer(pending, { type: "booked", hold })).toBe(pending);
  expect(bookingReducer(pending, { type: "expired", hold })).toEqual({ hold: null });
  const updated = { ...hold, version: 2, seatIds: ["B1"] };
  const next = bookingReducer(pending, { type: "confirmed", hold: updated });
  expect(next).toEqual({ hold: updated });
  for (const action of [change, { type: "expired", hold }, { type: "booked", hold }])
    expect(bookingReducer(next, action)).toBe(next);
  expect(bookingReducer(next, { type: "booked", hold: updated })).toEqual({ hold: null });
  expect(initial.hold.seatIds).toEqual(["A1"]);
});

it("logout drops pending PATCH state and private queries before the server responds", async () => {
  vi.mocked(restoreSession).mockResolvedValueOnce({ role: "customer" });
  const deferred = Promise.withResolvers();
  const request = vi.spyOn(client, "logout").mockReturnValue(deferred.promise);
  const { result } = renderHook(() => ({ session: useSession(), booking: useBooking(), cache: useQueryClient() }),
    { wrapper: AppProviders });
  await waitFor(() => expect(result.current.session.user?.role).toBe("customer"));
  const hold = { id: "a", expiresAt: new Date(Date.now() + 60000).toISOString() };
  result.current.cache.setQueryData(["me"], "private");
  act(() => {
    result.current.booking.dispatch({ type: "confirmed", hold });
    result.current.booking.dispatch({ type: "changingSeats", hold, seatIds: ["B1"] });
  });
  expect(result.current.booking.change.hold).toBe(hold);
  let done;
  try {
    act(() => { done = result.current.session.signOut(); });
    expect(request).toHaveBeenCalledOnce();
    expect(result.current.session.user).toBeNull();
    expect(result.current.booking.hold).toBeNull();
    expect(result.current.booking.change).toBeUndefined();
    expect(result.current.cache.getQueryData(["me"])).toBeUndefined();
  } finally {
    await act(async () => { deferred.resolve(); await done; });
    request.mockRestore();
  }
});

it("switching Admin to Manager invalidates the previous session and private queries", async () => {
  vi.mocked(restoreSession).mockResolvedValueOnce({ role: "admin", id: "first" });
  const login = vi.spyOn(client, "login").mockResolvedValue({ role: "manager", id: "second" });
  const { result } = renderHook(() => ({ session: useSession(), cache: useQueryClient() }),
    { wrapper: AppProviders });
  try {
    await waitFor(() => expect(result.current.session.user?.role).toBe("admin"));
    const previous = result.current.session.version;
    const key = ["cinema-ops", "first", "admin", null, previous, "/admin/cinemas"];
    result.current.cache.setQueryData(key, { items: ["private"] });
    expect(result.current.cache.getQueryData(key)).toBeDefined();
    await act(async () => { await result.current.session.signIn({}); });
    expect(result.current.session.user?.role).toBe("manager");
    expect(result.current.session.isCurrent(previous)).toBe(false);
    expect(result.current.cache.getQueryData(key)).toBeUndefined();
  } finally { login.mockRestore(); }
});

it("switching customer identity discards the pending seat change before handing off to Checkout", async () => {
  vi.mocked(restoreSession).mockResolvedValueOnce({ role: "customer", id: "first" });
  const login = vi.spyOn(client, "login").mockResolvedValue({ role: "customer", id: "second" });
  const { result } = renderHook(() => ({ session: useSession(), booking: useBooking() }), { wrapper: AppProviders });
  try {
    await waitFor(() => expect(result.current.session.user?.id).toBe("first"));
    const hold = { id: "old", expiresAt: new Date(Date.now() + 60000).toISOString() };
    act(() => {
      result.current.booking.dispatch({ type: "confirmed", hold });
      result.current.booking.dispatch({ type: "changingSeats", hold, seatIds: ["B1"] });
    });
    expect(result.current.booking.change.hold).toBe(hold);
    await act(async () => { await result.current.session.signIn({}); });
    expect(result.current.session.user.id).toBe("second");
    expect(result.current.booking.change).toBeUndefined();
    expect(result.current.booking.hold).toBeNull();
  } finally { login.mockRestore(); }
});

it("an earlier showtime cannot clear a pending replacement even with the same seat IDs", () => {
  const old = { id: "first", showtimeId: "morning" };
  const next = { id: "second", showtimeId: "evening" };
  const change = hold => ({ type: "changingSeats", hold, seatIds: ["B1"] });
  const pending = bookingReducer({ hold: old }, change(old));
  const replacement = bookingReducer(pending, { type: "confirmed", hold: next });
  const editing = bookingReducer(replacement, change(next));
  expect(editing).toEqual({ hold: null, change: { hold: next, seatIds: ["B1"] } });
  for (const action of [change(old), { type: "expired", hold: old }, { type: "booked", hold: old }]) {
    expect(bookingReducer(editing, action)).toBe(editing);
  }
  expect(bookingReducer(editing, { type: "expired", hold: next })).toEqual({ hold: null });
});

it("clears pending seat changes and ignores booking completion for a prior version", () => {
  const original = { id: "h", version: 1, showtimeId: "s", seatIds: ["A1"] };
  const next = { ...original, version: 2, seatIds: ["B2"] };
  const initial = bookingReducer({ hold: null }, { type: "confirmed", hold: original });
  const pending = bookingReducer(initial, { type: "changingSeats", hold: original, seatIds: next.seatIds });
  expect(pending).toEqual({ hold: null, change: { hold: original, seatIds: ["B2"] } });
  const updated = bookingReducer(pending, { type: "confirmed", hold: next });
  expect(updated).toEqual({ hold: next });
  expect(bookingReducer(updated, { type: "booked", hold: original })).toBe(updated);
  expect(bookingReducer(updated, { type: "booked", hold: next })).toEqual({ hold: null });
  expect(bookingReducer(pending, { type: "clear" })).toEqual({ hold: null });
});

it("resets local combo quantities when Booking supplies a new hold version", async () => {
  const user = userEvent.setup();
  const get = vi.spyOn(client.api, "get").mockImplementation(async path => {
    const data = path === "/showtimes/s" ? { cinemaId: "c" }
      : { items: [{ id: "combo", name: "Combo A", priceVnd: 20000 }], pagination: { page: 1, pageSize: 100, total: 1 } };
    return { data: { data } };
  });
  const expiresAt = new Date(Date.now() + 120000).toISOString();
  function TestCheckout() {
    const { dispatch } = useBooking("s");
    return <>{[1, 2].map(version => <button key={version} onClick={() =>
      dispatch({ type: "confirmed", hold: { id: "h", version, showtimeId: "s", expiresAt } })}>
      Version {version}</button>)}<CheckoutPage /></>;
  }
  try {
    render(<MemoryRouter initialEntries={[{ pathname: "/checkout", state: { showtimeId: "s" } }]}>
      <AppProviders><TestCheckout /></AppProviders>
    </MemoryRouter>);
    await user.click(screen.getByText("Version 1"));
    const quantity = await screen.findByRole("spinbutton", { name: /Combo A/ });
    await user.clear(quantity);
    await user.type(quantity, "2");
    expect(quantity).toHaveValue(2);
    await user.click(screen.getByText("Version 2"));
    expect(await screen.findByRole("spinbutton", { name: /Combo A/ })).toHaveValue(0);
  } finally {
    get.mockRestore();
  }
});
