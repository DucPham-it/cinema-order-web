import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";

const spec = JSON.parse(readFileSync("contracts/openapi.core.json"));
const example = (path, method, status) => spec.paths[path][method].responses[status].content["application/json"].example.data;
const showtime = example("/showtimes/{showtimeId}", "get", 200);
const booking = example("/bookings/{bookingId}", "get", 200);
const hold = example("/showtimes/{showtimeId}/holds", "post", 201);
const code = "B".repeat(43);
const customer = {
  id: "00000000-0000-4000-8000-000000000020", role: "customer",
  fullName: "Nguyễn Linh", email: "linh@example.test", phone: "0900000000",
};
const envelope = (status, data) => ({ success: status < 400, statusCode: status, message: "Fixture N4", data });

async function fixture(page, { signedIn = false, free = false } = {}) {
  let status = "pending_payment";
  const seats = example("/showtimes/{showtimeId}/seats", "get", 200);
  const reserved = () => ["pending_payment", "confirmed"].includes(status);
  let booked = false;
  let simulated = false;

  await page.route("**/api/v1/**", async route => {
    const req = route.request();
    const path = new URL(req.url()).pathname.replace("/api/v1", "");
    const reply = (httpStatus, data) => route.fulfill({ status: httpStatus, json: envelope(httpStatus, data) });
    if (path === "/auth/refresh") return signedIn ? reply(200, { accessToken: "customer-fixture" }) : reply(401);
    if (path === "/me") return reply(200, customer);
    if (path.endsWith("/seats")) return reply(200, { ...seats, seats: seats.seats.map((seat, index) => ({
      ...seat, status: index === 0 && booked && reserved() ? "held" : "available",
    })) });
    if (path.endsWith("/holds")) return reply(201, {
      ...hold, expiresAt: new Date(Date.now() + 5 * 60_000).toISOString(), holdToken: signedIn ? null : hold.holdToken,
    });
    if (path === "/showtimes/" + showtime.id) return reply(200, showtime);
    if (path.endsWith("/combos")) return reply(200, example("/cinemas/{cinemaId}/combos", "get", 200));
    if (path === "/bookings") {
      expect(req.postDataJSON()).toMatchObject({ holdId: hold.id, holdVersion: hold.version });
      expect(req.headers()["x-hold-token"]).toBe(signedIn ? undefined : hold.holdToken);
      booked = true;
      status = free ? "confirmed" : "pending_payment";
      return reply(201, {
        ...booking, status, totalVnd: free ? 0 : booking.totalVnd, paymentRequired: !free,
        bookingCode: signedIn ? null : code, tickets: free ? booking.tickets : [],
      });
    }
    if (path.endsWith("/payments")) {
      expect(req.headers()["x-booking-code"]).toBe(code);
      return reply(201, { paymentId: "payment-1", status: "pending" });
    }
    if (path.endsWith("/simulations")) {
      expect(req.postDataJSON()).toEqual({ outcome: "succeeded" });
      simulated = true;
      return reply(202, { status: "processing" });
    }
    if (path === "/bookings/lookup") {
      if (req.postDataJSON().bookingCode !== code) return reply(404);
      const current = status;
      if (simulated && current === "pending_payment") status = "confirmed";
      return reply(200, { ...booking, status: current, tickets: current === "confirmed" ? booking.tickets : [] });
    }
    if (path === "/me/bookings") return reply(200, {
      items: [{ ...booking, status, totalVnd: free ? 0 : booking.totalVnd }], pagination: { page: 1, pageSize: 20, total: 1 },
    });
    if (path === "/bookings/" + booking.id) return reply(200, {
      ...booking, status, totalVnd: free ? 0 : booking.totalVnd, tickets: status === "confirmed" ? booking.tickets : [],
    });
    if (path.endsWith("/cancellations")) {
      status = "cancelled";
      return reply(200, { id: booking.id, status });
    }
    return route.fallback();
  });
}

async function selectSeat(page) {
  await page.goto("/n4-mock.html#/showtimes/" + showtime.id + "/seats");
  await page.getByRole("button", { name: "A1", exact: true }).click();
  await page.getByRole("button", { name: "Giữ ghế" }).click();
  await page.getByRole("link", { name: "Tiếp tục đặt vé" }).click();
}

async function checkViewport(page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize().width);
}

for (const width of [360, 768, 1280]) {
  test(`Guest pays, looks up and copies the ticket at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.addInitScript(() => Object.defineProperty(navigator, "clipboard", {
      value: { writeText: value => { window.copiedTicket = value; return Promise.resolve(); } },
    }));
    await fixture(page);
    await selectSeat(page);
    await checkViewport(page);
    await page.getByLabel("Họ tên").fill("Nguyễn Linh");
    await page.getByLabel("Email").fill("linh@example.test");
    await page.getByLabel("Số điện thoại").fill("0900000000");
    await page.getByRole("button", { name: "Xác nhận đặt vé" }).click();
    await page.getByRole("button", { name: "Tạo giao dịch" }).click();
    await page.getByRole("button", { name: "Mô phỏng thành công" }).click();
    await expect(page.getByText("Đang chờ máy chủ xác nhận kết quả…")).toBeVisible();
    await expect(page.getByRole("img", { name: "Mã QR soát vé" })).toBeVisible();
    await checkViewport(page);
    await page.getByRole("link", { name: "Tra cứu", exact: true }).click();
    await page.getByLabel("Mã đặt chỗ").fill(code);
    await page.getByRole("button", { name: "Tra cứu" }).click();
    await expect(page.getByText("K7M9-Q3XA")).toBeVisible();
    await page.getByRole("button", { name: "Sao chép mã vé" }).click();
    expect(await page.evaluate(() => window.copiedTicket)).toBe("K7M9-Q3XA");
    await checkViewport(page);
  });

  test(`Customer books for free and cancels from booking history at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await fixture(page, { signedIn: true, free: true });
    await selectSeat(page);
    await checkViewport(page);
    await expect(page.getByLabel("Email")).toHaveValue(customer.email);
    await page.getByRole("button", { name: "Xác nhận đặt vé" }).click();
    await expect(page.getByText("Đã xác nhận")).toBeVisible();
    await expect(page.getByRole("button", { name: "Tạo giao dịch" })).toHaveCount(0);
    await page.getByRole("link", { name: "Lịch sử" }).click();
    await checkViewport(page);
    await page.getByRole("link", { name: "Đơn " + booking.id }).click();
    await expect(page.getByRole("img", { name: "Mã QR soát vé" })).toBeVisible();
    await page.getByRole("button", { name: "Hủy đặt chỗ" }).click();
    await page.getByRole("button", { name: "Xác nhận hủy" }).click();
    await expect(page.getByText("Đã hủy")).toBeVisible();
    await expect(page.getByRole("img", { name: "Mã QR soát vé" })).toHaveCount(0);
    await checkViewport(page);
  });
}
