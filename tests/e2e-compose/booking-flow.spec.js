import { expect, test } from "@playwright/test";

const {
  W3_E2E_GUEST_SHOWTIME_ID: guestShowtime,
  W3_E2E_GUEST_SEAT: guestSeat,
  W3_E2E_FREE_SHOWTIME_ID: freeShowtime,
  W3_E2E_FREE_SEAT: freeSeat,
  W3_E2E_CUSTOMER_PAID_SHOWTIME_ID: customerPaidShowtime,
  W3_E2E_CUSTOMER_PAID_SEAT: customerPaidSeat,
  W3_E2E_CUSTOMER_EMAIL: customerEmail,
  W3_E2E_CUSTOMER_PASSWORD: customerPassword,
} = process.env;

async function holdAndCheckout(page, showtime, seat) {
  await page.goto("/showtimes/" + encodeURIComponent(showtime) + "/seats");
  await page.getByRole("button", { name: seat, exact: true }).click();
  const held = page.waitForResponse(response =>
    response.request().method() === "POST" && response.url().endsWith("/holds"),
  );
  await page.getByRole("button", { name: "Giữ ghế" }).click();
  expect((await held).status()).toBe(201);
  await page.getByRole("link", { name: "Tiếp tục đặt vé" }).click();
  await expect(page).toHaveURL(/\/checkout(?:[?#].*)?$/);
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

async function loginCustomer(page) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(customerEmail);
  await page.getByLabel("Mật khẩu").fill(customerPassword);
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

test("Guest pays, looks up a ticket and cancels against Compose APIs", async ({ page, context }) => {
  test.skip(!guestShowtime || !guestSeat, "Configure the paid Guest showtime and seat fixture");
  test.setTimeout(60_000);
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await holdAndCheckout(page, guestShowtime, guestSeat);
  const booking = await checkout(page, { name: "Guest W3", email: "guest-w3@example.test" });
  expect(booking).toMatchObject({ paymentRequired: true, status: "pending_payment" });

  await page.getByRole("button", { name: "Tạo giao dịch" }).click();
  const simulate = page.getByRole("button", { name: "Mô phỏng thành công" });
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
  test.skip(!freeShowtime || !freeSeat || !customerEmail || !customerPassword,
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
  test.skip(!customerPaidShowtime || !customerPaidSeat || !customerEmail || !customerPassword,
    "Configure a separate paid showtime and seat for pending cancellation");
  await loginCustomer(page);
  await holdAndCheckout(page, customerPaidShowtime, customerPaidSeat);
  const booking = await checkout(page, { name: "Customer W3", email: customerEmail });
  expect(booking).toMatchObject({ paymentRequired: true, status: "pending_payment" });
  await page.goto("/me/bookings/" + booking.id);
  expect((await requestCancellation(page)).status()).toBe(200);
  await expect(page.getByText("Đã hủy", { exact: true })).toBeVisible();
  await page.goto("/showtimes/" + encodeURIComponent(customerPaidShowtime) + "/seats");
  await expect(page.getByRole("button", { name: customerPaidSeat, exact: true })).toBeEnabled();
});
