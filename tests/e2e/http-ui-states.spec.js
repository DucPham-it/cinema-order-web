import { test, expect } from "@playwright/test";
import { openStaffCreation, respond, signIn } from "./helpers.js";

test("mock Catalog empty state", async ({ page }) => {
  await respond(page, "**/api/v1/movies?*", "/movies", "get", 200, body => { body.data.items = []; body.data.pagination.total = 0; return body; });
  await page.goto("/");
  await expect(page.getByText("Không có phim phù hợp.")).toBeVisible();
});

test("SeatMap reports HTTP 400 without displaying the raw HTML response", async ({ page }) => {
  await page.route("**/api/v1/showtimes/*/seats", route => route.fulfill({
    status: 400, contentType: "text/html", body: "<p>private proxy details</p>",
  }));
  await page.goto("/showtimes/00000000-0000-4000-8000-000000000009/seats");
  await expect(page.getByRole("alert")).toContainText("Yêu cầu không hợp lệ. Vui lòng kiểm tra lại thông tin.");
  await expect(page.locator("body")).not.toContainText("private proxy details");
});

for (const [status, vi, en] of [
  [413, "Dữ liệu gửi lên quá lớn.", "The request is too large."],
  [415, "Định dạng dữ liệu không được hỗ trợ.", "Unsupported data format."],
  [451, "Không thể xử lý yêu cầu.", "Could not process the request."],
]) test(`registration reports HTTP ${status} in VI and EN without exposing proxy HTML`, async ({ page }) => {
  let requests = 0;
  await page.route("**/api/v1/auth/register", route => {
    requests++;
    return route.fulfill({ status, contentType: "text/html", body: "<p>private proxy details</p>" });
  });
  await page.goto("/register");
  await page.getByLabel("Họ tên", { exact: true }).fill("Demo Customer");
  await page.getByLabel("Email", { exact: true }).fill("n5@example.test");
  await page.getByLabel("Mật khẩu", { exact: true }).fill("Demo-Form-2026!");
  await page.getByRole("button", { name: "Xác nhận", exact: true }).click();
  const alert = page.getByRole("alert");
  await expect(alert).toContainText(vi);
  await expect(page.locator("body")).not.toContainText("private proxy details");
  await page.locator(".language-select").selectOption("en");
  await expect(alert).toContainText(en);
  await expect(page.locator("body")).not.toContainText("private proxy details");
  expect(requests).toBe(1);
});

for (const state of ["empty", "error"]) test(`mock SeatMap ${state} state`, async ({ page }) => {
  const path = "/showtimes/{showtimeId}/seats";
  await respond(page, "**/api/v1/showtimes/*/seats", path, "get", state === "empty" ? 200 : 500, body => {
    if (state === "empty") body.data.seats = [];
    return body;
  });
  await page.goto("/showtimes/00000000-0000-4000-8000-000000000009/seats");
  if (state === "empty") await expect(page.getByText("Chưa có ghế cho suất này.")).toBeVisible();
  else await expect(page.getByRole("alert")).toContainText("Máy chủ gặp lỗi. Vui lòng thử lại sau.");
});

for (const state of ["empty", "error"]) test(`mock Admin cinema query ${state} state`, async ({ page }) => {
  await respond(page, "**/api/v1/cinemas?*", "/cinemas", "get", state === "empty" ? 200 : 500, body => {
    if (state === "empty") body.data.items = [];
    return body;
  });
  await signIn(page, "admin");
  await openStaffCreation(page);
  await expect(page).toHaveURL(/\/admin\/users\/new$/);
  const main = page.getByRole("main");
  if (state === "empty") await expect(main.getByText("Chưa có rạp để phân công nhân viên.")).toBeVisible();
  else await expect(main.getByRole("alert")).toContainText("Máy chủ gặp lỗi. Vui lòng thử lại sau.");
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
