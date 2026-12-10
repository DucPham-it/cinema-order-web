import { StrictMode } from "react";
import { it, expect, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AppProviders, useSession } from "./providers.jsx";
import { api, restoreSession } from "../api/client.js";

function Probe() {
  const session = useSession();
  return <><p>{session.ready ? session.user?.role ?? "guest" : "restoring"}</p><button onClick={session.forgetSession}>Forget</button></>;
}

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
