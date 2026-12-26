import { test, expect } from "@playwright/test";
import { example } from "./helpers.js";

const movie = example("/movies", "get", 200).data.items[0];
const cinema = example("/cinemas", "get", 200).data.items[0];
const path = "/movies/" + movie.id;

test("homepage filters movie status and genre and restores the selection on reload", async ({ page }) => {
  const genre = example("/genres", "get", 200).data.items[0];
  await page.goto("/");
  const tabs = page.getByRole("navigation", { name: "Trạng thái phim" });
  const now = tabs.getByRole("link", { name: "Phim đang chiếu" });
  const soon = tabs.getByRole("link", { name: "Phim sắp chiếu" });
  const genres = page.getByRole("combobox", { name: "Thể loại phim" });
  const results = page.getByRole("region", { name: "Kết quả tìm phim" });
  await expect(now).toHaveAttribute("aria-current", "true");
  await genres.selectOption(genre.id);
  await expect(page).toHaveURL(new RegExp("genreId=" + genre.id));
  await expect(results.getByRole("link", { name: movie.title })).toBeVisible();
  await soon.click();
  await expect(soon).toHaveAttribute("aria-current", "true");
  await expect(results).toHaveText("Không có phim phù hợp.");
  await page.reload();
  await expect(soon).toHaveAttribute("aria-current", "true");
  await expect(genres).toHaveValue(genre.id);
  await now.click();
  await expect(results.getByRole("link", { name: movie.title })).toBeVisible();
});

test("suggestions support keyboard selection, dismissal and empty results", async ({ page }) => {
  await page.goto("/");
  const search = page.getByRole("searchbox");
  await search.fill("zzzz");
  await expect(page.getByText("Không có gợi ý.")).toBeVisible();
  await search.fill("Mặt");
  await expect(page.getByText("Gợi ý phim")).toBeVisible();
  await search.press("Escape");
  await expect(page.getByText("Gợi ý phim")).toBeHidden();
  await search.fill("Mặt Tr");
  await expect(page.getByText("Gợi ý phim")).toBeVisible();
  await search.press("Tab");
  await page.keyboard.press("Tab");
  await expect(page.locator(".suggestions a")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(new RegExp(path + "$"));
});

for (const width of [360, 768, 1280]) test("mock filters, local time and empty result at " + width, async ({ page }) => {
  await page.setViewportSize({ width, height: 850 });
  await page.goto(path);
  const submit = page.getByRole("button", { name: "Lọc suất chiếu" });
  const show = page.getByRole("link", { name: /Cinema Quận 1.*19:30.*Chọn ghế/ });
  await expect(show).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole("combobox", { name: "Rạp", exact: true }).selectOption(cinema.id);
  await page.getByLabel("Từ giờ").fill("19:00");
  await submit.click();
  await expect(page.getByLabel("Ngày chiếu")).toBeFocused();
  await page.getByLabel("Ngày chiếu").fill("2026-12-20");
  await page.getByLabel("Đến giờ").fill("18:00");
  await submit.click();
  await expect(page.getByLabel("Đến giờ")).toBeFocused();
  await page.getByLabel("Đến giờ").fill("20:00");
  await page.getByLabel("Định dạng").selectOption("2D");
  const request = page.waitForRequest(r => r.url().includes("/showtimes?"));
  await submit.click();
  expect(Object.fromEntries(new URL((await request).url()).searchParams)).toMatchObject({
    movieId: movie.id, cinemaId: cinema.id, format: "2D", date: "2026-12-20", fromTime: "19:00", toTime: "20:00",
  });
  await expect(page).toHaveURL(/format=2D/);
  await expect(show).toBeVisible();
  await page.getByLabel("Định dạng").selectOption("IMAX");
  await submit.click();
  await expect(page.getByText("Chưa có suất chiếu mở bán.")).toBeVisible();
  await page.getByRole("button", { name: "Xóa bộ lọc" }).click();
  await expect(show).toBeVisible();
});

test("showtime pagination preserves filters on reload", async ({ page }) => {
  await page.route("**/api/v1/showtimes?*", route => {
    const body = example("/showtimes", "get", 200);
    body.data.pagination = { page: Number(new URL(route.request().url()).searchParams.get("page")), pageSize: 1, total: 2 };
    return route.fulfill({ json: body });
  });
  await page.goto(path + "?format=2D");
  await page.getByRole("link", { name: "Trang sau" }).click();
  await expect(page).toHaveURL(/format=2D&page=2/);
  await page.reload();
  await expect(page.getByLabel("Định dạng")).toHaveValue("2D");
  await expect(page.getByText("Trang 2/2")).toBeVisible();
});
