import { StrictMode } from "react";
import { beforeEach, it, expect, vi } from "vitest";
import { act, render, screen, waitFor } from "@testing-library/react";
import { useQueryClient } from "@tanstack/react-query";
import userEvent from "@testing-library/user-event";
import { AppProviders, useBooking, useSession } from "./providers.jsx";
import * as client from "../api/client.js";
import { api, restoreSession } from "../api/client.js";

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
  vi.mocked(restoreSession).mockResolvedValue("fixture-token");
  vi.spyOn(api, "get").mockResolvedValue({ data: { data: { role: "admin" } } });
  function PrivateState() {
    const cache = useQueryClient();
    const { hold, dispatch } = useBooking();
    return <><button onClick={() => {
      cache.setQueryData(["me"], "private");
      dispatch({ type: "confirmed", hold: { id: "active" } });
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
  vi.mocked(restoreSession).mockResolvedValue("fixture-token");
  const get = vi.spyOn(api, "get").mockResolvedValue({ data: { data: { role: "staff" } } });
  render(<StrictMode><AppProviders><Probe /></AppProviders></StrictMode>);
  await screen.findByText("staff");
  expect(restoreSession).toHaveBeenCalledTimes(1);
  expect(get).toHaveBeenCalledWith("/me", { skipRefresh: true });
});

it("late restored profile cannot resurrect a cleared session", async () => {
  vi.mocked(restoreSession).mockResolvedValue("fixture-token");
  let finish;
  const get = vi.spyOn(api, "get").mockImplementation(() => new Promise(resolve => { finish = resolve; }));
  render(<AppProviders><Probe /></AppProviders>);
  await waitFor(() => expect(get).toHaveBeenCalledTimes(1));
  await userEvent.click(screen.getByRole("button", { name: "Forget" }));
  finish({ data: { data: { role: "admin" } } });
  await screen.findByText("guest");
  expect(screen.queryByText("admin")).not.toBeInTheDocument();
});
