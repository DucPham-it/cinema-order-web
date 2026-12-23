import { test, expect } from "@playwright/test";
import { example, respond } from "./helpers.js";

// Keep the real router, session provider, API client and query cache. Only HTTP is mocked.
async function restore(page, role) {
  await respond(page, "**/api/v1/auth/refresh", "/auth/refresh", "post", 200);
  await respond(page, "**/api/v1/me", "/me", "get", 200, body => {
    body.data.role = role;
    body.data.cinemaId = role === "customer" ? null : "00000000-0000-4000-8000-000000000003";
    return body;
  });
  await respond(page, "**/api/v1/auth/logout", "/auth/logout", "post", 200);
}

for (const [role, path] of [["customer", "/admin/catalog"], ["staff", "/operations/reports"]]) {
  test(role + " cannot open " + path + " directly", async ({ page }) => {
    await restore(page, role);
    const calls = [];
    page.on("request", request => {
      const url = new URL(request.url()).pathname;
      if (/\/api\/v1\/(admin|operations)\//.test(url)) calls.push(url);
    });
    await page.goto(path);
    await expect(page.getByRole("alert")).toHaveText("Bạn không có quyền truy cập màn hình này.");
    await expect(page.getByRole("link", { name: role === "staff" ? "Doanh thu" : "Danh mục", exact: true })).toHaveCount(0);
    if (role === "staff") await expect(page.getByRole("link", { name: "Suất chiếu", exact: true })).toBeVisible();
    expect(calls).toEqual([]);
  });
}

async function logout(page) {
  const result = page.waitForResponse(r => r.url().endsWith("/auth/logout"));
  await page.getByRole("button", { name: "Đăng xuất", exact: true }).click();
  expect((await result).status()).toBe(200);
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole("navigation", { name: "Nghiệp vụ rạp" })).toHaveCount(0);
}

test("logout removes Admin catalog and blocks it on reload", async ({ page }) => {
  await restore(page, "admin");
  await page.route("**/api/v1/admin/cinemas?*", route => route.fulfill({ json: { data: {
    items: [{ id: "a", name: "Rạp phiên Admin", status: "active" }],
    pagination: { page: 1, pageSize: 12, total: 1 },
  } } }));
  await page.goto("/admin/catalog");
  await expect(page.getByText("Rạp phiên Admin")).toBeVisible();
  await logout(page);
  await expect(page.getByText("Rạp phiên Admin")).toHaveCount(0);
  await respond(page, "**/api/v1/auth/refresh", "/auth/refresh", "post", 401);
  await page.goto("/admin/catalog");
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByText("Rạp phiên Admin")).toHaveCount(0);
});

test("Operations logout and another Manager login isolate movie choices in the same tab", async ({ page }) => {
  await restore(page, "manager");
  let second = false;
  const movieId = "00000000-0000-4000-8000-000000000010";
  await page.route("**/api/v1/operations/reports/sales?*", route => {
    const params = new URL(route.request().url()).searchParams;
    const items = params.get("groupBy") === "movie" ? [{ movieId, label: second ? "Phim rạp B" : "Phim rạp A" }] : [];
    return route.fulfill({ json: { data: { items, totals: { occupancyRate: 0 },
      pagination: { page: 1, pageSize: 100, total: items.length } } } });
  });
  await page.goto("/operations/reports");
  const films = page.locator('select[name="movieId"]');
  await expect(films).toContainText("Phim rạp A");
  await films.selectOption(movieId);
  await logout(page);
  second = true;
  await page.route("**/api/v1/auth/login", route => {
    const body = example("/auth/login", "post", 200);
    Object.assign(body.data.user, { role: "manager", id: "00000000-0000-4000-8000-000000000080",
      cinemaId: "00000000-0000-4000-8000-000000000081" });
    return route.fulfill({ json: body });
  });
  await page.getByLabel("Email", { exact: true }).fill("manager-b@example.test");
  await page.getByLabel("Mật khẩu", { exact: true }).fill("demo-pass-123");
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await page.getByRole("link", { name: "Vận hành", exact: true }).click();
  await page.getByRole("link", { name: "Doanh thu", exact: true }).click();
  await expect(films).toContainText("Phim rạp B");
  await expect(films).not.toContainText("Phim rạp A");
  await expect(films).toHaveValue("");
});
