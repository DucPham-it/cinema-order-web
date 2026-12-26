import { StrictMode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, renderHook, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { api } from "../../api/client.js";
import { AppProviders, useBooking } from "../../app/providers.jsx";
import { SeatMapPage } from "./page.jsx";
import { useSeatWebSocket } from "./use-seat-websocket.js";

const id = "e0000000-0000-4000-8000-000000000001";
const other = "e0000000-0000-4000-8000-000000000002";
const url = "ws://localhost:3000/ws/seats";
const key = ["seatmap", id];
const sockets = [];
const update = { type: "seats.updated", showtimeId: id };

class MockSocket {
  constructor(address) {
    this.url = address;
    this.close = vi.fn();
    sockets.push(this);
  }

  receive(event) {
    this.onmessage?.({ data: JSON.stringify(event) });
  }
}

beforeEach(() => {
  sockets.length = 0;
  vi.stubGlobal("WebSocket", MockSocket);
  vi.stubEnv("VITE_SEAT_WS_URL", url);
  vi.stubEnv("VITE_DATA_SOURCE", "api");
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const advance = (ms) => act(async () => vi.advanceTimersByTimeAsync(ms));

function mountHook(showtimeId = id) {
  vi.useFakeTimers();
  const queryClient = new QueryClient();
  const invalidate = vi.spyOn(queryClient, "invalidateQueries");
  const hook = renderHook(({ showtimeId }) => useSeatWebSocket(showtimeId), {
    initialProps: { showtimeId },
    wrapper: ({ children }) => <StrictMode><QueryClientProvider client={queryClient}>{children}</QueryClientProvider></StrictMode>,
  });
  return { ...hook, invalidate, queryClient };
}

it("dials once under Strict Mode and invalidates only this exact query without patching the cache", async () => {
  const { result, invalidate, queryClient } = mountHook();
  const original = { seats: [{ id: "A1", status: "available" }] };
  queryClient.setQueryData(key, original);
  await advance(0);
  expect(sockets.map(socket => socket.url)).toEqual([`${url}?showtimeId=${id}`]);
  act(() => sockets[0].onopen());
  expect(result.current).toBe("live");
  await advance(100);
  expect(invalidate).toHaveBeenCalledExactlyOnceWith({ queryKey: key, exact: true });
  invalidate.mockClear();
  sockets[0].onmessage({ data: "{broken" });
  for (const invalid of [null, [], {}, { ...update, type: "unknown" }, { ...update, showtimeId: other },
    { ...update, showtimeId: 12 }, { ...update, seats: [] }]) sockets[0].receive(invalid);
  await advance(100);
  expect(invalidate).not.toHaveBeenCalled();
  for (let index = 0; index < 20; index++) sockets[0].receive(update);
  await advance(100);
  expect(invalidate).toHaveBeenCalledExactlyOnceWith({ queryKey: key, exact: true });
  expect(queryClient.getQueryData(key)).toBe(original);
});

it("queues a trailing refetch when updates arrive during an in-flight invalidation", async () => {
  const { invalidate } = mountHook();
  const request = Promise.withResolvers();
  invalidate.mockReturnValueOnce(request.promise);
  await advance(0);
  sockets[0].receive(update);
  await advance(100);
  sockets[0].receive(update);
  sockets[0].receive(update);
  await advance(200);
  expect(invalidate).toHaveBeenCalledTimes(1);
  request.resolve();
  await advance(100);
  expect(invalidate).toHaveBeenCalledTimes(2);
});

it("backs off, resyncs on reconnect, and resets delay after a successful connection", async () => {
  const { result, invalidate } = mountHook();

  await advance(0);

  act(() => sockets[0].onopen());
  await advance(100);

  expect(result.current).toBe("live");
  invalidate.mockClear();

  act(() => {
    sockets[0].onerror();
    sockets[0].onclose();
  });

  expect(result.current).toBe("reconnecting");

  let nextDelay = 1000;

  for (const expected of [2, 3, 4, 5, 6, 7, 8]) {
    await advance(nextDelay - 1);

    expect(sockets).toHaveLength(expected - 1);

    await advance(1);

    expect(sockets).toHaveLength(expected);

    if (expected !== 8) {
      act(() => sockets.at(-1).onclose());
    }

    nextDelay = Math.min(nextDelay * 2, 30_000);
  }

  act(() => sockets.at(-1).onopen());
  await advance(100);

  expect(result.current).toBe("live");
  expect(invalidate).toHaveBeenCalledExactlyOnceWith({
    queryKey: key,
    exact: true,
  });

  act(() => sockets.at(-1).onclose());
  await advance(1000);

  expect(sockets).toHaveLength(9);
});

it("falls back to polling after five failed initial connections", async () => {
  const { result } = mountHook();

  await advance(0);
  expect(sockets).toHaveLength(1);

  for (const delay of [1000, 2000, 4000, 8000]) {
    act(() => sockets.at(-1).onclose());

    expect(result.current).toBe("reconnecting");

    await advance(delay);
  }

  expect(sockets).toHaveLength(5);

  act(() => sockets.at(-1).onclose());

  expect(result.current).toBe("polling");

  await advance(120_000);

  expect(sockets).toHaveLength(5);
  expect(result.current).toBe("polling");
});

it("clears stale handlers, refreshes and retries when switching shows or unmounting", async () => {
  const { rerender, unmount, invalidate } = mountHook();
  await advance(0);
  const first = sockets[0];
  const late = first.onmessage;
  first.receive(update);
  rerender({ showtimeId: other });
  expect(first.close).toHaveBeenCalledOnce();
  await advance(100);
  late({ data: JSON.stringify(update) });
  sockets[1].receive({ ...update, showtimeId: other });
  await advance(100);
  expect(invalidate).toHaveBeenCalledExactlyOnceWith({ queryKey: ["seatmap", other], exact: true });
  act(() => sockets[1].onclose());
  unmount();
  await advance(2000);
  expect(sockets).toHaveLength(2);
});

it.each([
  ["missing URL", { VITE_SEAT_WS_URL: "" }, id],
  ["invalid protocol", { VITE_SEAT_WS_URL: "https://localhost/ws/seats" }, id],
  ["credentials", { VITE_SEAT_WS_URL: "ws://a:b@localhost/ws/seats" }, id],
  ["mock mode", { VITE_DATA_SOURCE: "mock" }, id],
  ["invalid showtime", {}, "bad"],
])("uses polling without dialing with %s", async (_, env, showtimeId) => {
  for (const [name, value] of Object.entries(env)) vi.stubEnv(name, value);
  const { result } = mountHook(showtimeId);
  await advance(3000);
  expect(sockets).toHaveLength(0);
  expect(result.current).toBe("polling");
});

const response = data => ({ data: { data } });
const seats = (held) => ["A1", "A2"].map(label => ({ id: label, label, status: held === label ? "held" : "available" }));
const button = (name) => screen.getByRole("button", { name, exact: true });

function CheckoutProbe() {
  const { state } = useLocation();
  const { hold } = useBooking(state?.showtimeId);
  const navigate = useNavigate();
  return <><output>{JSON.stringify(hold)}</output>
    <button onClick={() => navigate(-1)}>Quay lại chọn ghế</button></>;
}

function mountPage() {
  return render(<AppProviders><MemoryRouter initialEntries={[`/showtimes/${id}/seats`]}><Routes>
    <Route path="/showtimes/:showtimeId/seats" element={<SeatMapPage checkoutEnabled />} />
    <Route path="/checkout" element={<CheckoutProbe />} />
  </Routes></MemoryRouter></AppProviders>);
}

it("keeps REST polling after a connection error and updates the grid from the polling response", async () => {
  vi.useFakeTimers();
  const get = vi.spyOn(api, "get").mockResolvedValue(response({ seats: seats() }));
  mountPage();
  await advance(10);
  expect(button("A1")).toBeEnabled();
  act(() => { sockets[0].onerror(); sockets[0].onclose(); });
  expect(screen.getByText("Đang kết nối lại")).toBeVisible();
  get.mockResolvedValue(response({ seats: seats("A1") }));
  await advance(3000);
  expect(button("A1")).toBeDisabled();
  expect(get.mock.calls.filter(([url]) => url.endsWith("/seats"))).toHaveLength(2);
});

it("preserves the active hold through an event during PATCH and hands the updated hold to Checkout", async () => {
  const expiration = new Date(Date.now() + 240_000).toISOString();
  const hold = { id: "hold", holdToken: "fixture", version: 1, showtimeId: id, expiresAt: expiration, seatIds: ["A1"] };
  const updated = { ...hold, version: 2, seatIds: ["A2"] };
  const get = vi.spyOn(api, "get").mockResolvedValue(response({ seats: seats() }));
  vi.spyOn(api, "post").mockResolvedValue(response(hold));
  const patch = Promise.withResolvers();
  vi.spyOn(api, "patch").mockReturnValue(patch.promise);
  mountPage();
  await waitFor(() => expect(sockets).toHaveLength(1));
  await screen.findByRole("button", { name: "A1" });
  await waitFor(() => expect(button("A1")).toBeEnabled());
  fireEvent.click(button("A1"));
  get.mockResolvedValue(response({ seats: seats("A1") }));
  fireEvent.click(button("Tiếp tục →"));
  fireEvent.click(await screen.findByRole("button", { name: "Quay lại chọn ghế" }));
  await waitFor(() => expect(button("A1")).toBeEnabled());
  const socket = sockets.at(-1);
  fireEvent.click(button("A1"));
  fireEvent.click(button("A2"));
  fireEvent.click(button("Tiếp tục →"));
  const requests = get.mock.calls.length;
  get.mockResolvedValue(response({ seats: seats("A2") }));
  socket.receive(update);
  await waitFor(() => expect(get.mock.calls.length).toBeGreaterThan(requests));
  expect(button("A2")).toHaveAttribute("aria-pressed", "true");
  await act(async () => patch.resolve(response(updated)));
  expect(JSON.parse((await screen.findByRole("status")).textContent)).toEqual(updated);
  expect(socket.close).toHaveBeenCalledOnce();
});
