import { it, expect, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Routes, Route, useNavigate } from "react-router";
import { AppProviders, useBooking, useSession } from "../../app/providers.jsx";
import { SeatMapPage } from "./page.jsx";
import { api } from "../../api/client.js";

const showtimeId = "00000000-0000-4000-8000-000000000009";
const seatId = number => `00000000-0000-4000-8000-${String(number).padStart(12, "0")}`;
function mount() {
  return render(<AppProviders><MemoryRouter initialEntries={[`/showtimes/${showtimeId}/seats`]}><Routes><Route path="/showtimes/:showtimeId/seats" element={<SeatMapPage />} /></Routes></MemoryRouter></AppProviders>);
}
function stock() {
  vi.spyOn(api, "get").mockResolvedValue({ data: { data: { seats: Array.from({ length: 10 }, (_, i) => ({ id: seatId(i + 1), label: `A${i + 1}`, status: "available" })) } } });
}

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
  expect(patch.mock.calls[0][2].headers["X-Hold-Token"]).toBe("fixture-only");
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
    expect(get).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(3000);
    expect(get).toHaveBeenCalledTimes(2);
    view.unmount();
    expect(clear).toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(9000);
    expect(get).toHaveBeenCalledTimes(2);
  } finally { vi.useRealTimers(); }
});
