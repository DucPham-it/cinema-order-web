import { test, expect } from "@playwright/test";
import { respond } from "./helpers.js";

test("mock hold conflict and singleton error are visible without inventing a confirmed hold", async ({ page }) => {
  const showtime = "00000000-0000-4000-8000-000000000009";
  await respond(page, "**/api/v1/showtimes/*/holds", "/showtimes/{showtimeId}/holds", "post", 409);
  await page.goto(`/showtimes/${showtime}/seats`);
  await page.getByRole("button", { name: "A1", exact: true }).click();
  await page.getByRole("button", { name: "Giữ ghế", exact: true }).click();
  await expect(page.getByRole("alert")).toBeVisible();
  await expect(page.getByText("Đã chọn 0/8 vị trí ghế.")).toBeVisible();
  await page.unroute("**/api/v1/showtimes/*/holds");
  await respond(page, "**/api/v1/showtimes/*/holds", "/showtimes/{showtimeId}/holds", "post", 422, body => {
    body.error.code = "SEAT_ORPHAN"; body.message = "Không để ghế lẻ mới giữa đoạn ghế."; return body;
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
