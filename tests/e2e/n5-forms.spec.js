import { test, expect } from "@playwright/test";
import { example, openAccountMenu, openAdminPasswordReset, openStaffCreation, respond, signIn } from "./helpers.js";

for (const role of ["staff", "manager"]) test(`mock Admin creates ${role}, logs out and new account logs in directly`, async ({ page }) => {
  let created;
  await page.route("**/api/v1/admin/users", async route => {
    const { password, ...values } = route.request().postDataJSON();
    expect(password.length).toBeGreaterThanOrEqual(8);
    created = values;
    const body = example("/admin/users", "post", 201);
    Object.assign(body.data, values);
    await route.fulfill({ status: 201, contentType: "application/json", body: JSON.stringify(body) });
  });
  await signIn(page, "admin");
  await openStaffCreation(page);
  await expect(page.getByRole("heading", { name: "Tạo nhân viên", exact: true })).toBeVisible();
  await page.getByLabel("Email", { exact: true }).fill("new-staff@example.test");
  await page.getByLabel("Họ tên", { exact: true }).fill("Nhân viên mới");
  await page.getByLabel("Vai trò", { exact: true }).selectOption(role);
  await page.getByLabel("Rạp", { exact: true }).selectOption("00000000-0000-4000-8000-000000000003");
  await page.getByLabel("Mật khẩu ban đầu").fill("demo-staff-pass-123");
  await page.getByRole("button", { name: "Tạo tài khoản" }).click();
  await expect(page.getByRole("status")).toContainText("Đã tạo tài khoản");
  await expect(page.getByLabel("Mật khẩu ban đầu")).toHaveValue("");
  await (await openAccountMenu(page)).getByRole("button", { name: "Đăng xuất" }).click();
  await page.unroute("**/api/v1/auth/login");
  await respond(page, "**/api/v1/auth/login", "/auth/login", "post", 200, body => { Object.assign(body.data.user, created); return body; });
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill(created.email);
  await page.getByLabel("Mật khẩu", { exact: true }).fill("demo-staff-pass-123");
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Soát vé", exact: true })).toBeVisible();
  expect(created.role).toBe(role);
});

test("mock check-in accepts pasted formatted code and displays conflict", async ({ page }) => {
  await signIn(page, "staff");
  await respond(page, "**/api/v1/ticket-check-ins", "/ticket-check-ins", "post", 409, body => {
    body.error.code = "TICKET_ALREADY_USED";
    return body;
  });
  await page.getByLabel("Mã vé", { exact: true }).fill(" k7m9 - q3xa ");
  const request = page.waitForRequest(request => request.url().endsWith("/ticket-check-ins"));
  await page.getByRole("button", { name: "Kiểm tra vé" }).click();
  expect((await request).postDataJSON()).toEqual({ qrToken: " k7m9 - q3xa " });
  await expect(page.getByRole("alert")).toHaveText("Vé đã được soát. Không thể soát lại.");
});

for (const role of ["customer", "staff", "manager", "admin"]) test(`mock ${role} self password success clears session and returns to login`, async ({ page }) => {
  await signIn(page, role);
  await expect(page).not.toHaveURL(/\/login$/);
  await (await openAccountMenu(page)).getByRole("link", { name: "Đổi mật khẩu", exact: true }).click();
  await page.getByLabel("Mật khẩu hiện tại", { exact: true }).fill("demo-pass-123");
  await page.getByLabel("Mật khẩu mới", { exact: true }).fill("demo-pass-456");
  await page.getByRole("button", { name: "Xác nhận", exact: true }).click();
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole("link", { name: "Đăng nhập", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Đổi mật khẩu", exact: true })).toHaveCount(0);
});

test("mock Admin reset keeps the Admin session and current page", async ({ page }) => {
  await signIn(page, "admin");
  await expect(page).toHaveURL(/\/operations\/showtimes$/);
  await openAdminPasswordReset(page);
  await page.getByLabel("ID nhân viên", { exact: true }).fill("00000000-0000-4000-8000-000000000002");
  await page.getByLabel("Mật khẩu mới", { exact: true }).fill("demo-next-123");
  await page.getByRole("button", { name: "Xác nhận", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Bạn vẫn đăng nhập với quyền quản trị viên.");
  await expect(page).toHaveURL(/\/admin\/users\/password$/);
  await expect((await openAccountMenu(page)).getByRole("button", { name: "Đăng xuất", exact: true })).toBeVisible();
});

test("expired Admin refresh clears protected navigation and returns to login", async ({ page }) => {
  await signIn(page, "admin");
  await expect(page).toHaveURL(/\/operations\/showtimes$/);
  await openAdminPasswordReset(page);
  await respond(page, "**/api/v1/auth/refresh", "/auth/refresh", "post", 401);
  await respond(page, "**/api/v1/admin/users/*/password", "/admin/users/{userId}/password", "put", 401,
    body => { body.error.code = "UNAUTHENTICATED"; return body; });
  await page.getByLabel("ID nhân viên").fill("74ee9029-f5c3-84f1-213f-c09add4bf262");
  await page.getByLabel("Mật khẩu mới").fill("demo-next-123");
  await page.getByRole("button", { name: "Xác nhận" }).click();
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole("link", { name: "Tạo nhân viên" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Đăng nhập" })).toBeVisible();
});

for (const [status, code, message] of [[401, "INVALID_CREDENTIALS", "không đúng"], [403, "ACCOUNT_NOT_ACTIVE", "chưa xác minh email hoặc đã bị khóa"]]) test(`mock login error ${status} stays on login`, async ({ page }) => {
  await respond(page, "**/api/v1/auth/login", "/auth/login", "post", status, body => { body.error.code = code; return body; });
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill("staff@example.test");
  await page.getByLabel("Mật khẩu", { exact: true }).fill("fixture-password");
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText(message);
  await expect(page).toHaveURL(/\/login$/);
});

test("mock UI fits a phone viewport and keeps check-in controls accessible", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await signIn(page, "manager");
  await expect(page.getByLabel("Mã vé", { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: "test-results/n5-checkin-mock-mobile.png", fullPage: true });
});

test("mock staff cannot mistake an invalid code for the previous successful check-in", async ({ page }) => {
  await signIn(page, "staff");
  const input = page.getByLabel("Mã vé", { exact: true });
  const check = page.getByRole("button", { name: "Kiểm tra vé" });
  const success = page.getByText(/Soát vé thành công/);
  let requests = 0;
  page.on("request", request => {
    if (request.method() === "POST" && request.url().endsWith("/ticket-check-ins")) requests++;
  });
  await input.fill("K7M9-Q3XA");
  await check.click();
  await expect(success).toBeVisible();
  await input.fill("INVALID0");
  await expect(success).toHaveCount(0);
  await check.click();
  await expect(input).toHaveAttribute("aria-invalid", "true");
  await expect(success).toHaveCount(0);
  expect(requests).toBe(1);
});
