import { test, expect } from "@playwright/test";
import { example, respond } from "./helpers.js";

test("mock shared cookie from tab B cannot replay tab A's password change", async ({ page, context }) => {
  const other = await context.newPage();
  const secondId = "00000000-0000-4000-8000-000000000002";
  for (const [tab, account] of [[page, "A"], [other, "B"]]) {
    await respond(tab, "**/api/v1/auth/refresh", "/auth/refresh", "post", 401);
    await tab.route("**/api/v1/auth/login", route => {
      const body = example("/auth/login", "post", 200);
      body.data.accessToken = "token-" + account;
      if (account === "B") body.data.user.id = secondId;
      return route.fulfill({ json: body, headers: { "Set-Cookie": "refresh_token=" + account + "; Path=/api/v1/auth; HttpOnly; SameSite=Strict" } });
    });
    await tab.goto("/login");
    await tab.getByLabel("Email", { exact: true }).fill(account + "@example.test");
    await tab.getByLabel("Mật khẩu", { exact: true }).fill("demo-pass-123");
    await tab.getByRole("button", { name: "Đăng nhập", exact: true }).click();
    await tab.getByRole("link", { name: "Đổi mật khẩu" }).click();
    await expect(tab.getByLabel("Mật khẩu hiện tại")).toBeVisible();
  }

  const writes = [];
  const checks = [];
  await page.route("**/api/v1/me/password", route => {
    writes.push(route.request().headers().authorization);
    const body = example("/me/password", "put", 401);
    body.error.code = "UNAUTHENTICATED";
    return route.fulfill({ status: 401, json: body });
  });
  await page.route("**/api/v1/auth/refresh", async route => {
    expect(await route.request().headerValue("cookie")).toContain("refresh_token=B");
    const body = example("/auth/refresh", "post", 200);
    body.data.accessToken = "token-B";
    await route.fulfill({ json: body });
  });
  await page.route("**/api/v1/me", route => {
    checks.push(route.request().headers().authorization);
    const body = example("/me", "get", 200);
    body.data.id = secondId;
    return route.fulfill({ json: body });
  });
  await page.getByLabel("Mật khẩu hiện tại").fill("demo-pass-123");
  await page.getByLabel("Mật khẩu mới").fill("demo-next-456");
  await page.getByRole("button", { name: "Xác nhận" }).click();
  await expect(page).toHaveURL(/\/login$/);
  expect(checks).toEqual(["Bearer token-B"]);
  expect(writes).toEqual(["Bearer token-A"]);
  await expect(page.getByRole("link", { name: "Hồ sơ" })).toHaveCount(0);
  await expect(other.getByLabel("Mật khẩu hiện tại")).toBeVisible();
  expect(await context.cookies()).toContainEqual(expect.objectContaining({ name: "refresh_token", value: "B" }));
});
