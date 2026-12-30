import { afterEach, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { AppProviders } from "../app/providers.jsx";
import * as client from "../api/client.js";
import { ForgotPasswordPage, LoginPage, RegisterPage } from "../features/auth/pages.jsx";
import { setLanguage } from "./i18n.js";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  setLanguage("vi");
});

it.each([
  ["login", LoginPage, "Preparing Google sign-in…", "Retry Google sign-in", "Signing in with Google…", "Đang đăng nhập Google…"],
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
  await setLanguage("en");
  render(<MemoryRouter><AppProviders><Page /></AppProviders></MemoryRouter>);

  expect(await screen.findByText(preparing)).toBeVisible();
  await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
  await act(async () => challenge.reject(new Error("Unavailable")));
  fireEvent.click(await screen.findByRole("button", { name: retry }));
  await screen.findByText("Loading Google Sign-In…");
  const script = locale => document.querySelector(`script[src="https://accounts.google.com/gsi/client?hl=${locale}"]`);
  await waitFor(() => expect(script("en")).toBeInTheDocument());
  const first = script("en");
  fireEvent.load(first);
  expect(screen.queryByText("Loading Google Sign-In…")).toBeNull();
  const oldCredential = initialize.mock.lastCall[0].callback;
  act(() => setLanguage("vi"));
  expect(screen.getByText("Đang tải Google Sign-In…")).toBeVisible();
  fireEvent.load(first);
  fireEvent.error(first);
  await act(async () => oldCredential({ credential: "stale-fixture" }));
  expect(login).not.toHaveBeenCalled();
  expect(screen.getByText("Đang tải Google Sign-In…")).toBeVisible();
  const vietnamese = script("vi");
  fireEvent.load(vietnamese);
  expect(renderButton).toHaveBeenLastCalledWith(expect.anything(), expect.objectContaining({ locale: "vi" }));
  const oldVietnameseCredential = initialize.mock.lastCall[0].callback;
  await act(() => setLanguage("en"));
  const replaced = script("en");
  expect(screen.getByText("Loading Google Sign-In…")).toBeVisible();
  act(() => setLanguage("vi"));
  fireEvent.error(replaced);
  expect(screen.getByText("Đang tải Google Sign-In…")).toBeVisible();
  await act(() => setLanguage("en"));
  await act(async () => oldVietnameseCredential({ credential: "stale-fixture" }));
  expect(login).not.toHaveBeenCalled();
  expect(screen.getByText("Loading Google Sign-In…")).toBeVisible();
  fireEvent.load(script("en"));
  expect(renderButton).toHaveBeenLastCalledWith(expect.anything(), expect.objectContaining({ locale: "en" }));
  expect(screen.queryByText("Loading Google Sign-In…")).toBeNull();
  act(() => { initialize.mock.lastCall[0].callback({ credential: "fixture" }); });
  expect(await screen.findByText(busy)).toBeVisible();
  act(() => setLanguage("vi"));
  expect(screen.getByText(busyVi)).toBeVisible();
  expect(post).toHaveBeenCalledTimes(2);
  expect(login).toHaveBeenCalledTimes(1);
});

it.each([
  ["login", LoginPage, "Thử lại đăng nhập Google", "Phiên đăng nhập Google đã hết hạn. Vui lòng thử lại."],
  ["registration", RegisterPage, "Thử lại đăng ký Google", "Phiên đăng ký Google đã hết hạn. Vui lòng thử lại."],
])("retries only on demand after SDK failure or expiry and ignores callbacks after unmount in %s", async (_mode, Page, retry, expired) => {
  vi.stubEnv("VITE_GOOGLE_CLIENT_ID", "test-only");
  vi.mocked(client.restoreSession).mockResolvedValueOnce(null);
  const initialize = vi.fn();
  vi.stubGlobal("google", { accounts: { id: { initialize, renderButton: vi.fn() } } });
  const post = vi.spyOn(client.api, "post");
  for (const digit of ["a", "b", "c"]) {
    post.mockResolvedValueOnce({ data: { data: { nonce: digit.repeat(64), expiresIn: 300 } } });
  }
  const login = vi.spyOn(client, "login");
  const sdk = () => document.querySelector('script[src="https://accounts.google.com/gsi/client?hl=vi"]');
  setLanguage("vi");
  vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout"] });
  const { unmount } = render(<MemoryRouter><AppProviders><Page /></AppProviders></MemoryRouter>);
  await act(async () => {});
  fireEvent.error(sdk());
  expect(screen.getByRole("alert")).toHaveTextContent("Không thể tải Google Sign-In.");
  expect(post).toHaveBeenCalledTimes(1);

  fireEvent.click(screen.getByRole("button", { name: retry }));
  await act(async () => {});
  fireEvent.load(sdk());
  const previous = initialize.mock.lastCall[0].callback;
  await act(async () => { await vi.advanceTimersByTimeAsync(300_000); });
  expect(screen.getByRole("alert")).toHaveTextContent(expired);
  await act(async () => previous({ credential: "expired-fixture" }));
  expect(post).toHaveBeenCalledTimes(2);

  fireEvent.click(screen.getByRole("button", { name: retry }));
  await act(async () => {});
  const lastScript = sdk();
  fireEvent.load(lastScript);
  const last = initialize.mock.lastCall[0].callback;
  unmount();
  fireEvent.error(lastScript);
  await act(async () => last({ credential: "unmounted-fixture" }));
  expect(post).toHaveBeenCalledTimes(3);
  expect(login).not.toHaveBeenCalled();
});

it("retranslates the confirmation after a password reset request without resubmitting", async () => {
  vi.mocked(client.restoreSession).mockResolvedValueOnce(null);
  const post = vi.spyOn(client.api, "post").mockResolvedValue({});
  await setLanguage("en");
  render(<MemoryRouter><AppProviders><ForgotPasswordPage /></AppProviders></MemoryRouter>);
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: "viewer@example.test" } });
  fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
  expect(await screen.findByText("If the account matches, a password reset email will be sent.")).toBeVisible();
  act(() => setLanguage("vi"));
  expect(screen.getByText("Nếu tài khoản phù hợp, bạn sẽ nhận được email đặt lại mật khẩu.")).toBeVisible();
  expect(post).toHaveBeenCalledTimes(1);
});
