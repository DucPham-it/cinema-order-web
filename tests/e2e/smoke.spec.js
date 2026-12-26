import { test, expect } from "@playwright/test";
import { respond } from "./helpers.js";

test("mock Catalog loads and survives direct URL reload", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Phim tại rạp", exact: true })).toBeVisible();
  await expect(page.getByText("Dữ liệu mô phỏng · Không dùng vé hoặc tài khoản thật", { exact: true })).toHaveCount(0);
  await page.getByRole("main").getByRole("link", { name: "Mặt Trời" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Mặt Trời", exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { level: 1, name: "Mặt Trời", exact: true })).toBeVisible();
});

test("mock Catalog reports load failure", async ({ page }) => {
  await respond(page, "**/api/v1/movies?*", "/movies", "get", 500);
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Chưa tải được dữ liệu" })).toBeVisible();
});
