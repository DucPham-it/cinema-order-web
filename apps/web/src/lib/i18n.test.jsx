import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { getLanguage, initI18n, setLanguage, translateText } from "./i18n.js";
import { AppProviders } from "../app/providers.jsx";
import { CinemaShell } from "../app/cinema-shell.jsx";
import * as client from "../api/client.js";

beforeEach(() => {
  localStorage.clear();
  document.documentElement.lang = "vi";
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

describe("i18n language switcher", () => {
  it("keeps Vietnamese as default and translates exact/partial phrases in English", () => {
    expect(getLanguage()).toBe("vi");
    expect(translateText("Lịch chiếu")).toBe("Lịch chiếu");
    expect(translateText("Lịch chiếu", "en")).toBe("Showtimes");
    expect(translateText("120 phút", "en")).toBe("120 min");
  });

  it("switches UI text, attributes and document.lang between VI and EN without touching code or data-no-translate", async () => {
    const { container } = render(
      <div>
        <h1>Lịch chiếu</h1>
        <button aria-label="Phim trước">Đặt vé ngay</button>
        <input placeholder="Tìm tên phim..." />
        <code>Đặt vé ngay</code>
        <span data-no-translate="">Lịch chiếu</span>
      </div>,
    );

    initI18n();
    setLanguage("en");

    expect(document.documentElement.lang).toBe("en");
    expect(localStorage.getItem("starlight-language")).toBe("en");
    expect(container.querySelector("h1")).toHaveTextContent("Showtimes");
    expect(container.querySelector("button")).toHaveTextContent("Book now");
    expect(container.querySelector("button")).toHaveAttribute("aria-label", "Previous movie");
    expect(container.querySelector("input")).toHaveAttribute("placeholder", "Search by movie title...");
    expect(container.querySelector("code")).toHaveTextContent("Đặt vé ngay");
    expect(container.querySelector("[data-no-translate]")).toHaveTextContent("Lịch chiếu");

    const dynamic = document.createElement("p");
    dynamic.textContent = "Đang tải dữ liệu…";
    container.appendChild(dynamic);
    await waitFor(() => {
      expect(dynamic).toHaveTextContent("Loading data…");
    });

    setLanguage("vi");
    expect(document.documentElement.lang).toBe("vi");
    expect(localStorage.getItem("starlight-language")).toBe("vi");
    expect(container.querySelector("h1")).toHaveTextContent("Lịch chiếu");
    expect(container.querySelector("button")).toHaveTextContent("Đặt vé ngay");
    expect(container.querySelector("button")).toHaveAttribute("aria-label", "Phim trước");
    expect(container.querySelector("input")).toHaveAttribute("placeholder", "Tìm tên phim...");
  });

  it("switches header navigation via the VI/EN selector in CinemaShell", async () => {
    vi.spyOn(client, "restoreSession").mockResolvedValueOnce(null);

    render(
      <MemoryRouter>
        <AppProviders>
          <CinemaShell hasRoute={() => true}>
            <h1>Phim</h1>
          </CinemaShell>
        </AppProviders>
      </MemoryRouter>,
    );

    const select = await screen.findByLabelText("Ngôn ngữ");
    expect(select).toHaveValue("vi");

    await userEvent.selectOptions(select, "en");

    expect(document.documentElement.lang).toBe("en");
    const enNav = screen.getByRole("navigation", { name: "Main navigation" });
    expect(within(enNav).getByRole("link", { name: "Cinemas" })).toBeVisible();
    expect(within(enNav).getByRole("link", { name: "Showtimes" })).toBeVisible();
    expect(within(screen.getByRole("banner")).getByRole("link", { name: "Sign in" })).toBeVisible();
    expect(screen.getByRole("heading", { name: "Movies" })).toBeVisible();

    await userEvent.selectOptions(select, "vi");

    expect(document.documentElement.lang).toBe("vi");
    const viNav = screen.getByRole("navigation", { name: "Điều hướng chính" });
    expect(within(viNav).getByRole("link", { name: "Rạp chiếu" })).toHaveAttribute("href", "/cinema");
    expect(within(viNav).getByRole("link", { name: "Lịch chiếu" })).toBeVisible();
    expect(within(screen.getByRole("banner")).getByRole("link", { name: "Đăng nhập" })).toBeVisible();
  });

  it("translates added and changed UI without rescanning the body or editing business data", async () => {
    const { container } = render(<div><p>Lịch chiếu</p><button title="Phim trước">Đặt vé ngay</button></div>);
    initI18n();
    setLanguage("en");
    const walk = vi.spyOn(document, "createTreeWalker");
    const button = container.querySelector("button");
    const option = document.createElement("option");
    option.dataset.noTranslate = "";
    option.textContent = "Đặt vé ngay";
    option.title = "Phim trước";
    const select = document.createElement("select");
    select.appendChild(option);
    container.appendChild(select);
    button.firstChild.nodeValue = "Lịch chiếu";
    button.title = "Phim tiếp theo";

    await waitFor(() => {
      expect(button).toHaveTextContent("Showtimes");
      expect(button).toHaveAttribute("title", "Next movie");
    });
    expect(option).toHaveTextContent("Đặt vé ngay");
    expect(option).toHaveAttribute("title", "Phim trước");
    expect(walk).toHaveBeenCalledWith(select, NodeFilter.SHOW_TEXT);
    expect(walk).not.toHaveBeenCalledWith(document.body, NodeFilter.SHOW_TEXT);

    setLanguage("vi");
    expect(button).toHaveTextContent("Lịch chiếu");
    expect(button).toHaveAttribute("title", "Phim tiếp theo");
  });
});
