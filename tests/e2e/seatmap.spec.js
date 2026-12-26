import { test, expect } from "@playwright/test";
import { existsSync } from "node:fs";
import { respond } from "./helpers.js";

test("shared router offers checkout only with the N4 route manifest and a confirmed hold", async ({ page }) => {
  const integrated = existsSync(new URL("../../apps/web/src/features/checkout/booking-routes.js", import.meta.url));
  await page.setViewportSize({ width: 360, height: 800 });
  await respond(page, "**/api/v1/showtimes/*/holds", "/showtimes/{showtimeId}/holds", "post", 201, body => {
    body.data.expiresAt = new Date(Date.now() + 120000).toISOString();
    return body;
  });
  await page.goto("/showtimes/00000000-0000-4000-8000-000000000009/seats");
  const checkout = page.getByRole("link", { name: "Tiếp tục đặt vé" });
  await page.getByRole("button", { name: "A1", exact: true }).click();
  await expect(checkout).toHaveCount(0);
  await page.getByRole("button", { name: "Giữ ghế", exact: true }).click();
  await expect(page.getByRole("button", { name: "Đổi ghế" })).toBeVisible();
  await expect(checkout).toHaveCount(integrated ? 1 : 0);
  if (!integrated) return;
  await checkout.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/checkout$/);
  await page.getByRole("button", { name: "Bỏ qua bắp nước" }).click();
  await expect(page.getByRole("heading", { name: "Thông tin đặt vé" })).toBeVisible();
  await expect(page.getByLabel("Họ tên")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("mock hold conflict and singleton error are visible without inventing a confirmed hold", async ({ page }) => {
  const showtime = "00000000-0000-4000-8000-000000000009";
  await respond(page, "**/api/v1/showtimes/*/holds", "/showtimes/{showtimeId}/holds", "post", 409);
  await page.goto(`/showtimes/${showtime}/seats`);
  await page.getByRole("button", { name: "A1", exact: true }).click();
  await page.getByRole("button", { name: "Giữ ghế", exact: true }).click();
  await expect(page.getByRole("alert")).toBeVisible();
  await expect(page.getByText("Đã chọn 0/8 vị trí ghế.")).toBeVisible();
  await page.unroute("**/api/v1/showtimes/*/holds");
  await respond(page, "**/api/v1/showtimes/*/holds", "/showtimes/{showtimeId}/holds", "post", 409, body => {
    body.error.code = "ORPHAN_SEAT"; body.message = "Không để ghế lẻ mới giữa đoạn ghế."; return body;
  });
  await page.getByRole("button", { name: "A1", exact: true }).click();
  await page.getByRole("button", { name: "Giữ ghế", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("ghế sát mép vẫn có thể chọn");
});

test("mock Staff session is restored before a direct public SeatMap can create a hold", async ({ page }) => {
  await respond(page, "**/api/v1/auth/refresh", "/auth/refresh", "post", 200);
  await respond(page, "**/api/v1/me", "/me", "get", 200, body => {
    body.data.role = "staff"; body.data.cinemaId = "00000000-0000-4000-8000-000000000003"; return body;
  });
  await page.goto("/showtimes/00000000-0000-4000-8000-000000000009/seats");
  await expect(page.getByText("Tài khoản vận hành không thể đặt vé.")).toBeVisible();
  await expect(page.getByRole("button", { name: "A1", exact: true })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Giữ ghế", exact: true })).toHaveCount(0);
});

test("mock customer uses JWT without guest credentials on hold and PATCH", async ({ page }) => {
  await respond(page, "**/api/v1/auth/refresh", "/auth/refresh", "post", 200);
  await respond(page, "**/api/v1/me", "/me", "get", 200);
  await respond(page, "**/api/v1/showtimes/*/holds", "/showtimes/{showtimeId}/holds", "post", 201, body => {
    body.data.expiresAt = new Date(Date.now() + 240000).toISOString();
    delete body.data.holdToken;
    return body;
  });
  await page.goto("/showtimes/00000000-0000-4000-8000-000000000009/seats");
  await page.getByRole("button", { name: "A1", exact: true }).click();
  for (const [name, method] of [["Giữ ghế", "POST"], ["Đổi ghế", "PATCH"]]) {
    if (method === "PATCH") await page.getByRole("button", { name: "A2", exact: true }).click();
    const sent = page.waitForRequest(r => r.method() === method && r.url().includes("/holds"));
    await page.getByRole("button", { name, exact: true }).click();
    const headers = (await sent).headers();
    expect(headers.authorization).toMatch(/^Bearer /);
    expect(headers["x-guest-session"]).toBeUndefined();
    expect(headers["x-hold-token"]).toBeUndefined();
    expect(Boolean(headers["idempotency-key"])).toBe(method === "POST");
  }
});

test("zero-based grid and selected seat remain visually distinct", async ({ page }) => {
  await respond(page, "**/api/v1/showtimes/*/seats", "/showtimes/{showtimeId}/seats", "get", 200, body => {
    body.data.seats.forEach((seat, index) => { seat.x = index; seat.y = 0; });
    return body;
  });
  await page.goto("/showtimes/00000000-0000-4000-8000-000000000009/seats");
  const seat = page.getByRole("button", { name: "A1", exact: true });
  await expect(seat).toHaveCSS("grid-column-start", "1");
  await expect(seat).toHaveCSS("grid-row-start", "1");
  const color = await seat.evaluate(el => getComputedStyle(el).backgroundColor);
  await seat.click();
  await expect(seat).not.toHaveCSS("background-color", color);
});
