import { test, expect } from "@playwright/test";
import { example } from "./helpers.js";

const movie = example("/movies", "get", 200).data.items[0];
const cinema = example("/cinemas", "get", 200).data.items[0];
const path = "/movies/" + movie.id;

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
  const show = page.getByRole("link", { name: /Cinema Quận 1.*19:30.*Chọn ghế/ });
  await expect(show).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole("searchbox", { name: "Tìm rạp" }).fill("quan 1");
  await expect(show).toBeVisible();
  await page.getByLabel("Tìm rạp").fill("khong co");
  await expect(show).toBeHidden();
  await page.getByLabel("Tìm rạp").clear();
  await page.getByText(/Bộ lọc giờ/).click();
  await page.getByLabel("Từ giờ").fill("19:00");
  await page.getByLabel("Đến giờ").fill("18:00");
  await expect(page.getByText("Giờ kết thúc phải sau giờ bắt đầu.")).toBeVisible();
  await page.getByLabel("Đến giờ").fill("20:00");
  await page.getByLabel("Định dạng").selectOption("2D");
  await expect(page).toHaveURL(/format=2D/);
  await expect(show).toBeVisible();
  await page.getByLabel("Định dạng").selectOption("IMAX");
  await expect(page.getByText("Chưa có suất chiếu mở bán.")).toBeVisible();
  await page.getByRole("button", { name: "Xóa bộ lọc" }).click();
  await expect(show).toBeVisible();
});

test("groups every page and keeps the selected date on reload", async ({ page }) => {
  await page.route("**/api/v1/showtimes?*", route => {
    const body = structuredClone(example("/showtimes", "get", 200));
    const query = new URL(route.request().url()).searchParams;
    expect(query.get("movieId")).toBe(movie.id);
    const number = Number(query.get("page"));
    body.data.pagination = { page: number, pageSize: 1, total: 2 };
    body.data.items = [{ ...body.data.items[0], startsAt: '2026-12-2' + number + 'T12:30:00Z' }];
    return route.fulfill({ json: body });
  });
  await page.goto(path + "?format=2D");
  await page.getByRole("button", { name: /22\/12/ }).click();
  await expect(page).toHaveURL(/format=2D&date=2026-12-22/);
  await page.reload();
  await expect(page.getByRole("button", { name: /22\/12/ })).toHaveAttribute("aria-pressed", "true");
});

test("cinema first narrows the schedule and opens seats", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Rạp chiếu" }).first().click();
  await page.getByLabel("Tìm rạp").fill("quan 1");
  await page.getByRole("link", { name: /Cinema Quận 1/ }).click();
  await expect(page).toHaveURL(new RegExp(cinema.id));
  await page.getByLabel("Tìm phim tại rạp").fill("zzz");
  await expect(page.getByText("Không có phim phù hợp.")).toBeVisible();
  await page.getByLabel("Tìm phim tại rạp").clear();
  await page.getByRole("link", { name: /19:30.*Chọn ghế/ }).click();
  await expect(page).toHaveURL(/\/seats$/);
});

test("quick booking clears dependent choices and opens seats", async ({ page }) => {
  await page.goto("/");
  const bar = page.getByRole("region", { name: "Đặt vé nhanh" });
  const submit = bar.getByRole("button");
  await expect(submit).toBeDisabled();
  await bar.getByLabel("Phim").selectOption(movie.id);
  await bar.getByLabel("Rạp").selectOption(cinema.id);
  await bar.getByLabel("Ngày").selectOption({ index: 1 });
  await bar.getByLabel("Giờ").selectOption({ index: 1 });
  await expect(submit).toBeEnabled();
  await bar.getByLabel("Ngày").selectOption("");
  await expect(submit).toBeDisabled();
  await bar.getByLabel("Ngày").selectOption({ index: 1 });
  await bar.getByLabel("Giờ").selectOption({ index: 1 });
  await submit.click();
  await expect(page).toHaveURL(/\/seats$/);
});

test("cinema directory hides venues without a showtime", async ({ page }) => {
  await page.route("**/api/v1/cinemas?*", route => {
    const body = structuredClone(example("/cinemas", "get", 200));
    body.data.items.push({ ...cinema, id: "empty", name: "Rạp trống" });
    body.data.pagination.total++;
    return route.fulfill({ json: body });
  });
  await page.goto("/cinemas");
  await expect(page.getByRole("link", { name: /Cinema Quận 1/ })).toBeVisible();
  await expect(page.getByText("Rạp trống")).toHaveCount(0);
});
