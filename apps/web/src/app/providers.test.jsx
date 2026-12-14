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
