import { test, expect } from "@playwright/test";
import { example } from "./helpers.js";

async function checkViewport(page, control) {
  await expect(control).toBeVisible();
  await expect(control).toBeInViewport({ ratio: 1 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
}

for (const width of [360, 768, 1280]) {
  test("N5 mock catalog, login and SeatMap at " + width + "px", async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    await page.goto("/");
    await checkViewport(page, page.getByRole("main").getByRole("link", { name: "Mặt Trời" }));
    await page.goto("/login");
    await checkViewport(page, page.getByLabel("Email", { exact: true }));
    await checkViewport(page, page.getByRole("button", { name: "Đăng nhập", exact: true }));
    const show = example("/showtimes", "get", 200).data.items[0];
    await page.goto("/showtimes/" + show.id + "/seats");
    const seat = page.getByRole("button", { name: "A2", exact: true });
    await checkViewport(page, seat);
    await seat.click();
    await expect(seat).toHaveAttribute("aria-pressed", "true");
    const hold = page.getByRole("button", { name: "Giữ ghế" });
    await expect(hold).toBeEnabled();
    await checkViewport(page, hold);
  });
}
