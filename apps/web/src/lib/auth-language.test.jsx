import { afterEach, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { AppProviders } from "../app/providers.jsx";
import * as client from "../api/client.js";
import { ForgotPasswordPage, LoginPage, RegisterPage } from "../features/auth/pages.jsx";
import { setLanguage } from "./i18n.js";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  setLanguage("vi");
});

it.each([
  ["login", LoginPage, "Preparing Google sign-in…", "Retry Google Login", "Signing in with Google…", "Đang đăng nhập Google…"],
  ["registration", RegisterPage, "Preparing Google sign-up…", "Retry Google sign-up", "Verifying Google account…", "Đang xác thực tài khoản Google…"],
])("updates Google UI without restarting the challenge in %s", async (_mode, Page, preparing, retry, busy, busyVi) => {
  vi.stubEnv("VITE_GOOGLE_CLIENT_ID", "test-only");
  vi.mocked(client.restoreSession).mockResolvedValueOnce(null);
  const initialize = vi.fn();
  const renderButton = vi.fn();
  vi.stubGlobal("google", { accounts: { id: { initialize, renderButton } } });
  const challenge = Promise.withResolvers();
  const post = vi.spyOn(client.api, "post").mockReturnValueOnce(challenge.promise)
    .mockResolvedValue({ data: { data: { nonce: "a".repeat(64), expiresIn: 300 } } });
  const login = vi.spyOn(client, "login").mockReturnValue(new Promise(() => {}));
  setLanguage("en");
  render(<MemoryRouter><AppProviders><Page /></AppProviders></MemoryRouter>);

  expect(await screen.findByText(preparing)).toBeVisible();
  await act(async () => challenge.reject(new Error("Unavailable")));
  fireEvent.click(await screen.findByRole("button", { name: retry }));
  await screen.findByText("Loading Google Sign-In…");
  const script = locale => document.querySelector(`script[src="https://accounts.google.com/gsi/client?hl=${locale}"]`);
  const first = script("en");
  expect(first).toBeInTheDocument();
  act(() => setLanguage("vi"));
  fireEvent.error(first);
  expect(screen.getByText("Đang tải Google Sign-In…")).toBeVisible();
  fireEvent.load(script("vi"));
  expect(renderButton).toHaveBeenLastCalledWith(expect.anything(), expect.objectContaining({ locale: "vi" }));
  act(() => setLanguage("en"));
  expect(screen.getByText("Loading Google Sign-In…")).toBeVisible();
  fireEvent.load(script("en"));
  expect(screen.queryByText("Loading Google Sign-In…")).toBeNull();
  expect(renderButton).toHaveBeenLastCalledWith(expect.anything(), expect.objectContaining({ locale: "en" }));
  act(() => { initialize.mock.lastCall[0].callback({ credential: "fixture" }); });
  expect(await screen.findByText(busy)).toBeVisible();
  act(() => setLanguage("vi"));
  expect(screen.getByText(busyVi)).toBeVisible();
  expect(post).toHaveBeenCalledTimes(2);
  expect(login).toHaveBeenCalledTimes(1);
});

it("retranslates the confirmation after a password reset request without resubmitting", async () => {
  vi.mocked(client.restoreSession).mockResolvedValueOnce(null);
  const post = vi.spyOn(client.api, "post").mockResolvedValue({});
  setLanguage("en");
  render(<MemoryRouter><AppProviders><ForgotPasswordPage /></AppProviders></MemoryRouter>);
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: "viewer@example.test" } });
  fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
  expect(await screen.findByText("If the account matches, a password reset email will be sent.")).toBeVisible();
  act(() => setLanguage("vi"));
  expect(screen.getByText("Nếu tài khoản phù hợp, bạn sẽ nhận được email đặt lại mật khẩu.")).toBeVisible();
  expect(post).toHaveBeenCalledTimes(1);
});
