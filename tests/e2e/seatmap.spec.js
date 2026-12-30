import { test, expect } from "@playwright/test";
import { existsSync } from "node:fs";
import { example, respond } from "./helpers.js";

test("shared router offers checkout only with the booking route manifest and a confirmed hold", async ({ page }) => {
  const integrated = existsSync(new URL("../../apps/web/src/features/checkout/booking-routes.js", import.meta.url));
  await page.setViewportSize({ width: 360, height: 800 });
  const showtime = example("/showtimes", "get", 200).data.items[0];
  await page.goto("/");
  await page.getByRole("combobox", { name: "Phim", exact: true }).selectOption(showtime.movieId);
  await page.getByRole("combobox", { name: "Rạp", exact: true }).selectOption(showtime.cinemaId);
  await page.getByRole("combobox", { name: "Ngày chiếu", exact: true }).selectOption({ index: 1 });
  await page.getByRole("combobox", { name: "Giờ chiếu", exact: true }).selectOption(showtime.id);
  await page.getByRole("form", { name: "Đặt vé nhanh" }).getByRole("button", { name: /Chọn ghế/ }).click();
  await expect(page).toHaveURL(new RegExp("/showtimes/" + showtime.id + "/seats$"));
  const checkout = page.getByRole("button", { name: integrated ? "Tiếp tục →" : "Giữ ghế", exact: true });
  await expect(checkout).toBeDisabled();
  await page.getByRole("button", { name: "A2", exact: true }).click();
  await expect(checkout).toBeEnabled();
  await checkout.focus();
  await page.keyboard.press("Enter");
  if (!integrated) {
    await expect(page.getByRole("button", { name: "Đổi ghế" })).toBeVisible();
    return;
  }
  await expect(page).toHaveURL(/\/checkout$/);
  await expect(page.getByRole("heading", { name: "Thông tin đặt vé" })).toBeVisible();
  await expect(page.locator(".booking-review")).toContainText("A2");
  await expect(page.getByLabel("Họ và tên")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("mock hold conflict and singleton error are visible without inventing a confirmed hold", async ({ page }) => {
  const showtime = "00000000-0000-4000-8000-000000000009";
  await respond(page, "**/api/v1/showtimes/*/holds", "/showtimes/{showtimeId}/holds", "post", 409, body => {
    body.error.code = "SEAT_UNAVAILABLE";
    return body;
  });
  await page.goto(`/showtimes/${showtime}/seats`);
  await page.getByRole("button", { name: "A1", exact: true }).click();
  await page.getByRole("button", { name: "Tiếp tục →", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("Vui lòng chọn ghế khác");
  await expect(page.getByText("Đã chọn 0/8 vị trí ghế.")).toBeVisible();
  await page.unroute("**/api/v1/showtimes/*/holds");
  await respond(page, "**/api/v1/showtimes/*/holds", "/showtimes/{showtimeId}/holds", "post", 409, body => {
    body.error.code = "ORPHAN_SEAT"; body.message = "Không để ghế lẻ mới giữa đoạn ghế."; return body;
  });
  await page.getByRole("button", { name: "A1", exact: true }).click();
  await page.getByRole("button", { name: "Tiếp tục →", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("ghế sát mép vẫn có thể chọn");
});

test("after losing a hold race the refreshed seat is disabled and a different seat can be selected", async ({ page }) => {
  let lost = false;
  await page.route("**/api/v1/showtimes/*/seats", route => {
    const json = example("/showtimes/{showtimeId}/seats", "get", 200);
    if (lost) json.data.seats.find(seat => seat.label === "A1").status = "held";
    return route.fulfill({ json });
  });
  await page.route("**/api/v1/showtimes/*/holds", route => {
    const json = example("/showtimes/{showtimeId}/holds", "post", 409);
    json.error.code = "SEAT_UNAVAILABLE";
    lost = true;
    return route.fulfill({ status: 409, json });
  });
  await page.goto("/showtimes/00000000-0000-4000-8000-000000000009/seats");
  const seat = name => page.getByRole("button", { name, exact: true });
  await seat("A1").click();
  await seat("Tiếp tục →").click();
  await expect(seat("A1")).toBeDisabled();
  await expect(seat("A1")).toHaveAttribute("aria-pressed", "false");
  await page.getByRole("combobox", { name: "Ngôn ngữ" }).selectOption("en");
  await expect(page.getByRole("alert")).toContainText("Please choose other seats");
  await seat("A2").click();
  await expect(seat("A2")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("alert")).toHaveCount(0);
});

test("a 409 on seat change preserves the previous hold and explains the conflict in VI and EN", async ({ page }) => {
  await respond(page, "**/api/v1/holds/*", "/holds/{holdId}", "patch", 409, body => {
    body.error.code = "SEAT_UNAVAILABLE";
    return body;
  });
  await page.goto("/showtimes/00000000-0000-4000-8000-000000000009/seats");
  const seat = name => page.getByRole("button", { name, exact: true });
  await seat("A1").click();
  await seat("Tiếp tục →").click();
  await expect(page).toHaveURL(/\/checkout$/);
  await page.goBack();
  await seat("A2").click();
  await seat("Tiếp tục →").click();
  await expect(page.getByRole("alert")).toContainText("Bạn vẫn đang giữ các ghế trước đó");
  await expect(seat("A1")).toHaveAttribute("aria-pressed", "true");
  await expect(seat("A2")).toHaveAttribute("aria-pressed", "false");
  await page.getByRole("combobox", { name: "Ngôn ngữ" }).selectOption("en");
  await expect(page.getByRole("alert")).toContainText("Your previous seats are still held");
  await page.getByRole("combobox", { name: "Language" }).selectOption("vi");
  await seat("Tiếp tục →").click();
  await expect(page).toHaveURL(/\/checkout$/);
  await expect(page.locator(".booking-review")).toContainText("A1");
  await expect(page.locator(".booking-review")).not.toContainText("A2");
});

test("mock Staff session is restored before a direct public SeatMap can create a hold", async ({ page }) => {
  await respond(page, "**/api/v1/auth/refresh", "/auth/refresh", "post", 200);
  await respond(page, "**/api/v1/me", "/me", "get", 200, body => {
    body.data.role = "staff"; body.data.cinemaId = "00000000-0000-4000-8000-000000000003"; return body;
  });
  await page.goto("/showtimes/00000000-0000-4000-8000-000000000009/seats");
  await expect(page.getByText("Tài khoản vận hành không thể đặt vé.")).toBeVisible();
  await expect(page.getByRole("button", { name: "A1", exact: true })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Tiếp tục →", exact: true })).toHaveCount(0);
});

test("mock customer uses JWT without guest credentials on hold and PATCH", async ({ page }) => {
  await respond(page, "**/api/v1/auth/refresh", "/auth/refresh", "post", 200);
  await respond(page, "**/api/v1/me", "/me", "get", 200);
  await page.goto("/showtimes/00000000-0000-4000-8000-000000000009/seats");
  await page.getByRole("button", { name: "A1", exact: true }).click();
  for (const method of ["POST", "PATCH"]) {
    if (method === "PATCH") {
      await expect(page).toHaveURL(/\/checkout$/);
      await page.goBack();
      await page.getByRole("button", { name: "A2", exact: true }).click();
    }
    const sent = page.waitForRequest(r => r.method() === method && r.url().includes("/holds"));
    await page.getByRole("button", { name: "Tiếp tục →", exact: true }).click();
    const headers = (await sent).headers();
    expect(headers.authorization).toMatch(/^Bearer /);
    expect(headers["x-guest-session"]).toBeUndefined();
    expect(headers["x-hold-token"]).toBeUndefined();
    expect(Boolean(headers["idempotency-key"])).toBe(method === "POST");
  }
  await expect(page).toHaveURL(/\/checkout$/);
  await expect(page.locator(".booking-review")).toContainText("A1, A2");
});

test("zero-based grid and selected seat remain visually distinct", async ({ page }) => {
  await respond(page, "**/api/v1/showtimes/*/seats", "/showtimes/{showtimeId}/seats", "get", 200, body => {
    body.data.seats.forEach((seat, index) => { seat.x = index; seat.y = 0; });
    return body;
  });
  await page.goto("/showtimes/00000000-0000-4000-8000-000000000009/seats");
  const seat = page.getByRole("button", { name: "A1", exact: true });
  await expect(seat).toHaveCSS("grid-column-start", "2");
  await expect(seat).toHaveCSS("grid-row-start", "1");
  const layout = page.locator(".booking-seat-layout");
  for (const width of [360, 768, 1280]) {
    await page.setViewportSize({ width, height: 850 });
    const [map, order, container] = await Promise.all([
      layout.locator(":scope > section").boundingBox(),
      layout.locator(":scope > aside").boundingBox(),
      layout.boundingBox(),
    ]);
    expect(map.width).toBe(container.width);
    expect(order.width).toBe(container.width);
    expect(order.y).toBeGreaterThan(map.y + map.height);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    if (width >= 768) expect((await seat.boundingBox()).height).toBeGreaterThanOrEqual(44);
  }
  const color = await seat.evaluate(el => getComputedStyle(el).backgroundColor);
  await seat.click();
  await expect(seat).not.toHaveCSS("background-color", color);
});
