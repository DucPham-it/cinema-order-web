import { test, expect } from "@playwright/test";
import { testOrigin } from "./readiness.js";

test("W2 SPA loads the Core catalog through the Compose proxy", async ({ page }) => {
  await page.route("**/*", route => new URL(route.request().url()).origin === testOrigin
    ? route.continue() : route.abort());
  const catalog = page.waitForResponse(r => new URL(r.url()).pathname === "/api/v1/movies");
  await page.goto("/");
  const response = await catalog;
  expect(response.status()).toBe(200);
  expect(Array.isArray((await response.json()).data.items)).toBe(true);
  await expect(page.getByRole("heading", { name: "Phim tại rạp", exact: true })).toBeVisible();
  await expect(page.locator(".mock-banner")).toHaveCount(0);
});
