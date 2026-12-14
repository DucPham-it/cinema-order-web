import { test, expect } from "@playwright/test";
import { respond } from "./helpers.js";

test("mock Catalog empty state", async ({ page }) => {
  await respond(page, "**/api/v1/movies?*", "/movies", "get", 200, body => { body.data.items = []; body.data.pagination.total = 0; return body; });
  await page.goto("/");
  await expect(page.getByText("Không có phim phù hợp.")).toBeVisible();
});

for (const state of ["empty", "error"]) test(`mock SeatMap ${state} state`, async ({ page }) => {
  const path = "/showtimes/{showtimeId}/seats";
  await respond(page, "**/api/v1/showtimes/*/seats", path, "get", state === "empty" ? 200 : 500, body => {
    if (state === "empty") body.data.seats = [];
    return body;
  });
  await page.goto("/showtimes/00000000-0000-4000-8000-000000000009/seats");
  if (state === "empty") await expect(page.getByText("Chưa có ghế cho suất này.")).toBeVisible();
  else await expect(page.getByRole("alert")).toBeVisible();
});

for (const state of ["empty", "error"]) test(`mock Admin cinema query ${state} state`, async ({ page }) => {
  await respond(page, "**/api/v1/auth/login", "/auth/login", "post", 200, body => { body.data.user.role = "admin"; return body; });
  await respond(page, "**/api/v1/cinemas?*", "/cinemas", "get", state === "empty" ? 200 : 500, body => {
    if (state === "empty") body.data.items = [];
    return body;
  });
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill("admin@example.test");
  await page.getByLabel("Mật khẩu", { exact: true }).fill("demo-pass-123");
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  if (state === "empty") await expect(page.getByText("Chưa có rạp để phân công nhân viên.")).toBeVisible();
  else await expect(page.getByRole("alert")).toBeVisible();
});

for (const width of [360, 768, 1280]) test("public Auth forms focus the first error at " + width, async ({ page }) => {
  await page.setViewportSize({ width, height: 812 });
  for (const path of ["/login", "/register", "/forgot-password", "/reset-password", "/verify-email", "/resend-verification"]) {
    await page.goto(path);
    await expect(page.getByRole("main").getByRole("heading")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.getByRole("main").getByRole("button", { name: path === "/login" ? "Đăng nhập" : "Xác nhận", exact: true }).click();
    const invalid = page.locator('[aria-invalid="true"]').first();
    await expect(invalid).toBeFocused();
    await expect(invalid).toHaveAccessibleDescription(/.+/);
  }
});
