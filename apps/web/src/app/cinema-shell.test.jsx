import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Navigate, Route, Routes, useLocation } from "react-router";
import { AppProviders, useSession } from "./providers.jsx";
import { CinemaShell } from "./cinema-shell.jsx";
import * as client from "../api/client.js";
import * as i18n from "../lib/i18n.js";

function LocationProbe() {
  const { user } = useSession();
  const { pathname } = useLocation();
  return <span data-testid="location">{user?.role ?? "guest"} at {pathname}</span>;
}

function ProtectedRoute({ children }) {
  const session = useSession();
  if (!session.ready) return null;
  if (!session.user) return session.logoutRedirect ? null : <Navigate to="/login" replace />;
  return children;
}

function mount(initialEntry = "/profile") {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <AppProviders>
        <CinemaShell hasRoute={() => true}>
          <LocationProbe />
          <Routes>
            <Route path="/" element={<div>Nội dung trang chủ</div>} />
            <Route path="/login" element={<div>Nội dung đăng nhập</div>} />
            <Route path="/schedule" element={<div>Nội dung lịch chiếu</div>} />
            <Route
              path="/profile"
              element={<ProtectedRoute><div>Nội dung hồ sơ</div></ProtectedRoute>}
            />
            <Route
              path="/admin/catalog"
              element={<ProtectedRoute><div>Nội dung danh mục</div></ProtectedRoute>}
            />
          </Routes>
        </CinemaShell>
      </AppProviders>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
  sessionStorage.clear();
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    configurable: true,
    value: vi.fn().mockImplementation(query => ({
      matches: true,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});

it("ignores an English load error after the user switches back to Vietnamese", async () => {
  i18n.setLanguage("vi");
  const { promise, reject } = Promise.withResolvers();
  const useLanguage = i18n.useLanguage;
  const changeLanguage = vi.fn(next => next === "en" ? promise : i18n.setLanguage(next));
  vi.spyOn(i18n, "useLanguage").mockImplementation(() => ({
    ...useLanguage(),
    setLanguage: changeLanguage,
  }));
  vi.spyOn(client, "restoreSession").mockResolvedValueOnce(null);
  const user = userEvent.setup();
  mount("/");
  await screen.findByRole("link", { name: "Đăng nhập" });
  const select = screen.getByRole("combobox", { name: "Ngôn ngữ" });

  await user.selectOptions(select, "en");
  expect(select).toHaveValue("en");
  expect(document.documentElement.lang).toBe("vi");
  await user.selectOptions(select, "vi");
  await act(async () => reject(new Error("English dictionary unavailable")));

  expect(changeLanguage.mock.calls).toEqual([["en"], ["vi"]]);
  expect(select).toHaveValue("vi");
  expect(document.documentElement.lang).toBe("vi");
  expect(localStorage.getItem("starlight-language")).toBe("vi");
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

describe("CinemaShell logout redirect", () => {
  it("redirects to Home (/) when logging out from a protected profile route", async () => {
    vi.spyOn(client, "restoreSession").mockResolvedValueOnce({
      id: "u1",
      role: "customer",
      fullName: "Nguyễn Minh",
    });
    const logoutSpy = vi.spyOn(client, "logout").mockResolvedValueOnce(undefined);

    mount("/profile");

    expect(await screen.findByText("Nội dung hồ sơ")).toBeVisible();

    await userEvent.click(screen.getByRole("button", { name: "Menu tài khoản" }));
    await userEvent.click(screen.getByRole("button", { name: "Đăng xuất" }));

    await waitFor(() => {
      expect(screen.getByTestId("location")).toHaveTextContent("guest at /");
    });
    expect(screen.getByText("Nội dung trang chủ")).toBeVisible();
    expect(logoutSpy).toHaveBeenCalledOnce();
  });

  it("redirects to Home (/) when logging out from an admin workspace route", async () => {
    vi.spyOn(client, "restoreSession").mockResolvedValueOnce({
      id: "a1",
      role: "admin",
      fullName: "Admin",
    });
    const logoutSpy = vi.spyOn(client, "logout").mockResolvedValueOnce(undefined);

    mount("/admin/catalog");

    expect(await screen.findByText("Nội dung danh mục")).toBeVisible();

    await userEvent.click(screen.getByRole("button", { name: "Menu tài khoản" }));
    await userEvent.click(screen.getByRole("button", { name: "Đăng xuất" }));

    await waitFor(() => {
      expect(screen.getByTestId("location")).toHaveTextContent("guest at /");
    });
    expect(screen.getByText("Nội dung trang chủ")).toBeVisible();
    expect(screen.queryByRole("navigation", { name: "Nghiệp vụ rạp" })).not.toBeInTheDocument();
    expect(logoutSpy).toHaveBeenCalledOnce();
  });

  it("redirects to Home (/) when logging out from a public route", async () => {
    vi.spyOn(client, "restoreSession").mockResolvedValueOnce({
      id: "u1",
      role: "customer",
      fullName: "Nguyễn Minh",
    });
    vi.spyOn(client, "logout").mockResolvedValueOnce(undefined);

    mount("/schedule");

    expect(await screen.findByText("Nội dung lịch chiếu")).toBeVisible();

    await userEvent.click(screen.getByRole("button", { name: "Menu tài khoản" }));
    await userEvent.click(screen.getByRole("button", { name: "Đăng xuất" }));

    await waitFor(() => {
      expect(screen.getByTestId("location")).toHaveTextContent("guest at /");
    });
    expect(screen.getByText("Nội dung trang chủ")).toBeVisible();
  });

  it("keeps redirecting unauthenticated direct visits to protected routes to /login", async () => {
    vi.spyOn(client, "restoreSession").mockResolvedValueOnce(null);

    mount("/admin/catalog");

    await waitFor(() => {
      expect(screen.getByTestId("location")).toHaveTextContent("guest at /login");
    });
    expect(screen.getByText("Nội dung đăng nhập")).toBeVisible();
  });
});
