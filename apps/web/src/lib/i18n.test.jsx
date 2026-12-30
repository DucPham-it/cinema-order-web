import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { getLanguage, initializeLanguage, setLanguage, translateText, useLanguage } from "./i18n.js";
import { AppProviders } from "../app/providers.jsx";
import { CinemaShell } from "../app/cinema-shell.jsx";
import { showtimeDateKey, showtimeDateLabel, showtimeTimeLabel } from "../features/catalog/showtime-date.js";
import * as client from "../api/client.js";

beforeEach(() => {
  localStorage.clear();
  setLanguage("vi");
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
  setLanguage("vi");
  localStorage.clear();
  vi.restoreAllMocks();
});

function Example({ loaded = false, movieTitle }) {
  const { setLanguage, t } = useLanguage();
  return <>
    <h1>{loaded ? t("Lịch chiếu") : t("Đang tải dữ liệu…")}</h1>
    <button type="button" aria-label={t("Phim trước")} onClick={() => setLanguage("en")}>{t("Đặt vé ngay")}</button>
    <input placeholder={t("Tìm tên phim...")} />
    <code>{movieTitle}</code>
  </>;
}

describe("i18n language switcher", () => {
  it("keeps the latest choice while the English dictionary loads", async () => {
    const loading = setLanguage("en");
    setLanguage("vi");
    await loading;
    expect(getLanguage()).toBe("vi");
    expect(document.documentElement.lang).toBe("vi");
  });

  it("loads a saved English preference before rendering and translates UI keys", async () => {
    expect(getLanguage()).toBe("vi");
    localStorage.setItem("starlight-language", "en");
    await initializeLanguage();
    expect(document.documentElement.lang).toBe("en");
    expect(translateText("Lịch chiếu", "en")).toBe("Showtimes");
    expect(translateText("Lịch chiếu 2", "en")).toBe("Lịch chiếu 2");
    expect(translateText("Thêm {combo}", "en", { combo: "Đặt vé ngay" })).toBe("Add Đặt vé ngay");
  });

  it("renders dynamic content and accessibility attributes in React without editing business data", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<Example movieTitle="Đặt vé ngay" />);
    await user.click(screen.getByRole("button", { name: "Phim trước" }));

    expect(document.documentElement.lang).toBe("en");
    expect(localStorage.getItem("starlight-language")).toBe("en");
    expect(screen.getByRole("heading", { name: "Loading data…" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Previous movie" })).toHaveTextContent("Book now");
    expect(screen.getByPlaceholderText("Search by movie title...")).toBeVisible();

    rerender(<Example loaded movieTitle="Lịch chiếu" />);
    expect(screen.getByRole("heading", { name: "Showtimes" })).toBeVisible();
    expect(screen.getByText("Lịch chiếu", { selector: "code" })).toBeVisible();
  });

  it("switches header navigation via the VI/EN selector in CinemaShell", async () => {
    vi.spyOn(client, "restoreSession").mockResolvedValueOnce(null);
    const user = userEvent.setup();

    render(
      <MemoryRouter>
        <AppProviders>
          <CinemaShell hasRoute={() => true}>
            <Example />
          </CinemaShell>
        </AppProviders>
      </MemoryRouter>,
    );

    const select = await screen.findByLabelText("Ngôn ngữ");
    expect(select).toHaveValue("vi");
    await user.selectOptions(select, "en");

    expect(document.documentElement.lang).toBe("en");
    const enNav = screen.getByRole("navigation", { name: "Main navigation" });
    expect(within(enNav).getByRole("link", { name: "Cinemas" })).toBeVisible();
    expect(within(enNav).getByRole("link", { name: "Showtimes" })).toBeVisible();
    expect(within(screen.getByRole("banner")).getByRole("link", { name: "Sign in" })).toBeVisible();

    await user.selectOptions(select, "vi");

    expect(document.documentElement.lang).toBe("vi");
    const viNav = screen.getByRole("navigation", { name: "Điều hướng chính" });
    expect(within(viNav).getByRole("link", { name: "Rạp chiếu" })).toHaveAttribute("href", "/cinema");
    expect(within(viNav).getByRole("link", { name: "Lịch chiếu" })).toBeVisible();
    expect(within(screen.getByRole("banner")).getByRole("link", { name: "Đăng nhập" })).toBeVisible();
  });

  it("localizes showtime labels while keeping the cinema day and hour in Vietnam time", () => {
    const startsAt = "2030-08-04T17:30:00Z";
    expect(showtimeDateKey(startsAt)).toBe("2030-08-05");
    expect(showtimeDateLabel(startsAt, "en-GB")).toContain("Mon");
    expect(showtimeDateLabel(startsAt, "vi-VN")).not.toBe(showtimeDateLabel(startsAt, "en-GB"));
    expect(showtimeTimeLabel(startsAt, "en-GB")).toBe("00:30");
  });
});
