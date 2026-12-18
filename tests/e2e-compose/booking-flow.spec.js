import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";

const {
  W3_E2E_GUEST_SHOWTIME_ID: guestShowtime,
  W3_E2E_GUEST_SEAT: guestSeat,
  W3_E2E_FREE_SHOWTIME_ID: freeShowtime,
  W3_E2E_FREE_SEAT: freeSeat,
  W3_E2E_CUSTOMER_PAID_SHOWTIME_ID: customerPaidShowtime,
  W3_E2E_CUSTOMER_PAID_SEAT: customerPaidSeat,
  W3_E2E_CUSTOMER_CANCEL_SHOWTIME_ID: customerCancelShowtime,
  W3_E2E_CUSTOMER_CANCEL_SEAT: customerCancelSeat,
  W3_E2E_CUSTOMER_PATCH_SHOWTIME_ID: customerPatchShowtime,
  W3_E2E_CUSTOMER_PATCH_SEAT: customerPatchSeat,
  W3_E2E_CUSTOMER_PATCH_COMPETING_SEAT_ID: competingSeatId,
  W3_E2E_CUSTOMER_FAILED_SHOWTIME_ID: customerFailedShowtime,
  W3_E2E_CUSTOMER_FAILED_SEAT: customerFailedSeat,
  W3_E2E_CUSTOMER_EMAIL: customerEmail,
  W3_E2E_OTHER_EMAIL: otherEmail,
  W3_E2E_CUSTOMER_PASSWORD: customerPassword,
} = process.env;
const password = customerPassword || process.env.W3_SEED_PASSWORD;

async function holdSeat(page, showtime, seat) {
  await page.goto("/showtimes/" + encodeURIComponent(showtime) + "/seats");
  await page.getByRole("button", { name: seat, exact: true }).click();
  const held = page.waitForResponse(response =>
    response.request().method() === "POST" && response.url().endsWith("/holds"),
  );
  await page.getByRole("button", { name: "Giữ ghế" }).click();
  const response = await held;
  expect(response.status()).toBe(201);
  return (await response.json()).data;
}

async function openCheckout(page) {
  await page.getByRole("link", { name: "Tiếp tục đặt vé" }).click();
  await expect(page).toHaveURL(/\/checkout(?:[?#].*)?$/);
}

async function holdAndCheckout(page, showtime, seat) {
  await holdSeat(page, showtime, seat);
  await openCheckout(page);
}

async function checkout(page, { name, email }) {
  await page.getByLabel("Họ tên").fill(name);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Số điện thoại").fill("0900000000");
  const created = page.waitForResponse(response =>
    response.request().method() === "POST" && response.url().endsWith("/api/v1/bookings"),
  );
  await page.getByRole("button", { name: "Xác nhận đặt vé" }).click();
  const response = await created;
  expect(response.status()).toBe(201);
  return (await response.json()).data;
}

function ticketCode(token) {
  return token.slice(0, 4) + "-" + token.slice(4);
}

async function loginCustomer(page, email = customerEmail) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Mật khẩu").fill(password);
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await expect(page.getByRole("button", { name: "Đăng xuất" })).toBeVisible();
}

async function requestCancellation(page) {
  await page.getByRole("button", { name: "Hủy đặt chỗ" }).click();
  const result = page.waitForResponse(response =>
    response.request().method() === "POST" && response.url().endsWith("/cancellations"),
  );
  await page.getByRole("button", { name: "Xác nhận hủy" }).click();
  return result;
}

async function simulatePayment(page, outcome = "succeeded") {
  await page.getByRole("button", { name: "Tạo giao dịch" }).click();
  const simulate = page.getByRole("button", { name: outcome === "succeeded" ? "Mô phỏng thành công" : "Mô phỏng thất bại" });
  const check = page.getByRole("button", { name: "Kiểm tra giao dịch" });
  await expect.poll(async () => {
    if (await simulate.isVisible()) return true;
    if (await check.isVisible() && await check.isEnabled()) await check.click();
    return false;
  }, { intervals: [1000, 2000, 3000] }).toBe(true);
  const simulated = page.waitForResponse(response =>
    response.request().method() === "POST" && response.url().endsWith("/simulations"),
  );
  await simulate.click();
  expect((await simulated).status()).toBe(202);
}

test("Guest pays, looks up a ticket and cancels against Compose APIs", async ({ page, context }) => {
  test.skip(!guestShowtime || !guestSeat, "Configure the paid Guest showtime and seat fixture");
  test.setTimeout(60_000);
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await holdAndCheckout(page, guestShowtime, guestSeat);
  const booking = await checkout(page, { name: "Guest W3", email: "guest-w3@example.test" });
  expect(booking).toMatchObject({ paymentRequired: true, status: "pending_payment" });

  await simulatePayment(page);
  await expect(page.getByRole("img", { name: "Mã QR soát vé" })).toBeVisible({ timeout: 25_000 });

  await page.goto("/lookup");
  await page.getByLabel("Mã đặt chỗ").fill(booking.bookingCode);
  const lookedUp = page.waitForResponse(response =>
    response.request().method() === "POST" && response.url().endsWith("/bookings/lookup"),
  );
  await page.getByRole("button", { name: "Tra cứu" }).click();
  const lookup = await lookedUp;
  expect(lookup.status()).toBe(200);
  const { data } = await lookup.json();
  expect(data).toMatchObject({ status: "confirmed", tickets: [{ status: "valid", qrToken: expect.stringMatching(/^[A-Z0-9]{8}$/) }] });
  const code = ticketCode(data.tickets[0].qrToken);
  await expect(page.getByText(code, { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Sao chép mã vé" }).click();
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(code);

  const cancelled = await requestCancellation(page);
  expect(cancelled.status()).toBe(202);
  await expect(page.getByText("Đang xử lý hủy", { exact: true })).toBeVisible();
  // Reload the Guest lookup through its authenticated business endpoint until refund delivery completes.
  await expect.poll(async () => {
    const result = await page.request.post("/api/v1/bookings/lookup", { data: { bookingCode: booking.bookingCode } });
    expect(result.status()).toBe(200);
    return (await result.json()).data.status;
  }, { intervals: [1000, 2000, 3000], timeout: 25_000 }).toBe("cancelled");
  await page.getByRole("button", { name: "Tra cứu" }).click();
  await expect(page.getByText("Đã hủy", { exact: true })).toBeVisible();
  await expect(page.getByRole("img", { name: "Mã QR soát vé" })).toHaveCount(0);
});

test("Customer books a free showtime and sees the ticket in history against Compose APIs", async ({ page }) => {
  test.skip(!freeShowtime || !freeSeat || !customerEmail || !password,
    "Configure the free showtime, seat and verified Customer fixture");
  await loginCustomer(page);
  await holdAndCheckout(page, freeShowtime, freeSeat);
  const booking = await checkout(page, { name: "Customer W3", email: customerEmail });
  expect(booking).toMatchObject({ paymentRequired: false, status: "confirmed", totalVnd: 0 });
  await expect(page.getByRole("button", { name: "Tạo giao dịch" })).toHaveCount(0);
  await page.goto("/me/bookings");
  await page.getByRole("link", { name: "Đơn " + booking.id }).click();
  await expect(page.getByText(ticketCode(booking.tickets[0].qrToken), { exact: true })).toBeVisible();
  await expect(page.getByRole("img", { name: "Mã QR soát vé" })).toBeVisible();
  expect((await requestCancellation(page)).status()).toBe(200);
  await expect(page.getByText("Đã hủy", { exact: true })).toBeVisible();
  await expect(page.getByRole("img", { name: "Mã QR soát vé" })).toHaveCount(0);
});

test("Customer cancels a pending booking and can select the released seat", async ({ page }) => {
  test.skip(!customerCancelShowtime || !customerCancelSeat || !customerEmail || !password,
    "Configure a separate paid showtime and seat for pending cancellation");
  await loginCustomer(page);
  await holdAndCheckout(page, customerCancelShowtime, customerCancelSeat);
  const booking = await checkout(page, { name: "Customer W3", email: customerEmail });
  expect(booking).toMatchObject({ paymentRequired: true, status: "pending_payment" });
  await page.goto("/me/bookings/" + booking.id);
  expect((await requestCancellation(page)).status()).toBe(200);
  await expect(page.getByText("Đã hủy", { exact: true })).toBeVisible();
  await page.goto("/showtimes/" + encodeURIComponent(customerCancelShowtime) + "/seats");
  await expect(page.getByRole("button", { name: customerCancelSeat, exact: true })).toBeEnabled();
});

test("Customer pays and can copy the same ticket from history while another account is denied", async ({ page, browser, baseURL, context }) => {
  test.skip(!customerPaidShowtime || !customerPaidSeat || !customerEmail || !otherEmail || !password, "Configure the Customer payment fixture");
  test.setTimeout(60_000);
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await loginCustomer(page);
  await holdAndCheckout(page, customerPaidShowtime, customerPaidSeat);
  const booking = await checkout(page, { name: "Customer W3", email: customerEmail });
  expect(booking).toMatchObject({ paymentRequired: true, status: "pending_payment" });
  await simulatePayment(page);
  await expect(page.getByRole("img", { name: "Mã QR soát vé" })).toBeVisible({ timeout: 25_000 });
  await page.goto("/me/bookings");
  const detailsRequest = page.waitForResponse(response =>
    response.request().method() === "GET" && response.url().endsWith("/api/v1/bookings/" + booking.id),
  );
  await page.getByRole("link", { name: "Đơn " + booking.id }).click();
  const details = await detailsRequest;
  expect(details.status()).toBe(200);
  const { data } = await details.json();
  expect(data).toMatchObject({ status: "confirmed", tickets: [{ status: "valid", qrToken: expect.stringMatching(/^[ABCDEFGHJKMNPQRTUVWXY346789]{8}$/) }] });
  const code = ticketCode(data.tickets[0].qrToken);
  await expect(page.getByText(code, { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Sao chép mã vé" }).click();
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(code);

  const otherContext = await browser.newContext({ baseURL, serviceWorkers: "block" });
  try {
    const other = await otherContext.newPage();
    await loginCustomer(other, otherEmail);
    const unauthorized = other.waitForResponse(response => response.url().endsWith("/api/v1/bookings/" + booking.id));
    await other.goto("/me/bookings/" + booking.id);
    expect((await unauthorized).status()).toBe(404);
    await expect(other.getByRole("alert")).toBeVisible();
    await expect(other.getByRole("img", { name: "Mã QR soát vé" })).toHaveCount(0);
    await expect(other.getByText(code, { exact: true })).toHaveCount(0);
  } finally {
    await otherContext.close();
  }
});

test("Customer keeps the original hold and countdown when an actual PATCH conflicts", async ({ page }) => {
  test.skip(!customerPatchShowtime || !customerPatchSeat || !competingSeatId || !customerEmail || !password,
    "Configure the Customer hold conflict fixture");
  await loginCustomer(page);
  const hold = await holdSeat(page, customerPatchShowtime, customerPatchSeat);
  const countdown = page.getByRole("status").filter({ hasText: /Còn .+ giữ ghế/ });
  const remaining = async () => {
    const [, minutes, seconds] = (await countdown.textContent()).match(/(\d+):(\d{2})/);
    return Number(minutes) * 60 + Number(seconds);
  };
  const first = await remaining();
  await expect.poll(remaining).toBeLessThan(first);
  const beforePatch = await remaining();
  await page.getByRole("button", { name: customerPatchSeat, exact: true }).click();
  await page.getByRole("button", { name: "A4", exact: true }).click();
  await page.route(`**/api/v1/holds/${hold.id}`, async route => {
    // Make the selected seat unavailable after selection, then forward PATCH to Core.
    const competitor = await page.request.post(`/api/v1/showtimes/${customerPatchShowtime}/holds`, {
      headers: { "Idempotency-Key": randomUUID(), "X-Guest-Session": randomUUID() },
      data: { seatIds: [competingSeatId] },
    });
    expect(competitor.status()).toBe(201);
    await route.continue();
  }, { times: 1 });
  const changed = page.waitForResponse(response => response.request().method() === "PATCH" &&
    response.url().endsWith("/holds/" + hold.id));
  await page.getByRole("button", { name: "Đổi ghế" }).click();
  expect((await changed).status()).toBe(409);
  await expect(page.getByRole("button", { name: customerPatchSeat, exact: true })).toHaveAttribute("aria-pressed", "true");
  expect(await remaining()).toBeLessThanOrEqual(beforePatch);
  await openCheckout(page);
  const bookingRequest = page.waitForRequest(request => request.method() === "POST" && request.url().endsWith("/api/v1/bookings"));
  const booking = await checkout(page, { name: "Customer W3", email: customerEmail });
  expect((await bookingRequest).postDataJSON()).toMatchObject({ holdId: hold.id, holdVersion: hold.version });
  expect(booking.seats).toEqual([expect.objectContaining({ seatLabel: customerPatchSeat })]);
});

test("Customer sees payment_failed and can only start a new booking", async ({ page }) => {
  test.skip(!customerFailedShowtime || !customerFailedSeat || !customerEmail || !password, "Configure the failed payment fixture");
  await loginCustomer(page);
  await holdAndCheckout(page, customerFailedShowtime, customerFailedSeat);
  await checkout(page, { name: "Customer W3", email: customerEmail });
  await simulatePayment(page, "failed");
  await expect(page.getByText("Thanh toán thất bại", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Mô phỏng thất bại" })).toHaveCount(0);
  await expect(page.getByRole("img", { name: "Mã QR soát vé" })).toHaveCount(0);
  await page.getByRole("link", { name: "Chọn ghế cho đơn mới" }).click();
  await expect(page.getByRole("button", { name: customerFailedSeat, exact: true })).toBeEnabled();
});
