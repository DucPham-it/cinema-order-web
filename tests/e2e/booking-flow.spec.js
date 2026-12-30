import { expectTicketCopy, expectTicketText } from "../ticket-assertions.js";
import { expectTicketQr } from "../expect-ticket-qr.js";
import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";

const { paths } = JSON.parse(readFileSync("contracts/openapi.core.json"));
const example = (path, method, status) => paths[path][method].responses[status].content["application/json"].example.data;
const showtime = example("/showtimes/{showtimeId}", "get", 200);
const booking = example("/bookings/{bookingId}", "get", 200);
const createdBooking = example("/bookings", "post", 201);
const hold = example("/showtimes/{showtimeId}/holds", "post", 201);
const comboList = example("/cinemas/{cinemaId}/combos", "get", 200);
const payment = example("/bookings/{bookingId}/payments", "post", 201);
const code = createdBooking.bookingCode;
const mockApp = "/test/booking-mock.html#";
const seatMap = "/showtimes/" + showtime.id + "/seats";
const customer = {
  id: "00000000-0000-4000-8000-000000000020", role: "customer",
  fullName: "Nguyễn Linh", email: "linh@example.test", phone: "0900000000",
};

function envelope(status, data) {
  if (status < 400) return { success: true, statusCode: status, message: "OK", data };
  const codes = { 401: "UNAUTHORIZED", 404: "NOT_FOUND", 409: "CANCELLATION_CONFLICT" };
  return { success: false, statusCode: status, message: "Dữ liệu mô phỏng", error: { code: codes[status], details: [] }, requestId: "booking-fixture" };
}

async function installBookingFixture(page, { signedIn = false, free = false, cancellationConflict = false, bookingGate, holdExpiresAt, preparePayment = false, checkoutCombos = comboList, expectedCombos } = {}) {
  let status = "pending_payment";
  let booked = false;
  let simulatedOutcome;
  let previousAttempt = false;
  let seatWasReleased = false;
  const startsAt = new Date(
    Date.now() + 180 * 60_000,
  ).toISOString();

  const expiresAt = new Date(
    Date.now() + 5 * 60_000,
  ).toISOString();

  const seats = example("/showtimes/{showtimeId}/seats", "get", 200);
  const prices = (includeCombo = true) => free
    ? { seats: booking.seats.map(seat => ({ ...seat, priceVnd: 0 })), combos: [], totalVnd: 0, ticketSubtotalVnd: 0, comboSubtotalVnd: 0 }
    : includeCombo ? {} : { combos: [], totalVnd: booking.ticketSubtotalVnd, comboSubtotalVnd: 0 };
  let bookedWithCombo = false;

  await page.route("**/api/v1/**", async route => {
    const req = route.request();
    const path = new URL(req.url()).pathname.replace("/api/v1", "");
    const reply = (httpStatus, data) => route.fulfill({ status: httpStatus, json: envelope(httpStatus, data) });

    if (path === "/auth/refresh") return signedIn ? reply(200, { accessToken: "customer-fixture" }) : reply(401);
    if (path === "/me") return reply(200, customer);
    if (path === seatMap) {
      if (status === "cancelled") seatWasReleased = true;
      const seatStatus = { confirmed: "sold", pending_payment: "held" }[status] ?? "available";
      return reply(200, { ...seats, seats: seats.seats.map((seat, index) => ({
        ...seat, status: index === 0 && booked ? seatStatus : "available",
      })) });
    }
    if (path.endsWith("/holds")) return reply(201, {
      ...hold, expiresAt: holdExpiresAt ?? new Date(Date.now() + 5 * 60_000).toISOString(), holdToken: signedIn ? null : hold.holdToken,
    });
    if (path === "/showtimes/" + showtime.id) return reply(200, showtime);
    if (path.endsWith("/combos")) return reply(200, checkoutCombos);
    if (path === "/bookings") {
      const data = req.postDataJSON();
      expect(data).toMatchObject({ holdId: hold.id, holdVersion: hold.version });
      expect(req.headers()["x-hold-token"]).toBe(signedIn ? undefined : hold.holdToken);
      expect(req.headers().authorization).toBe(signedIn ? "Bearer customer-fixture" : undefined);
      bookedWithCombo = data.combos.length === 1;
      if (expectedCombos) expect(data.combos).toEqual(expectedCombos);
      else if (bookedWithCombo) expect(data.combos).toEqual([{ comboId: comboList.items[0].id, quantity: 1 }]);
      if (bookingGate) await bookingGate;
      booked = true;
      status = free ? "confirmed" : "pending_payment";
      return reply(201, {
        ...createdBooking,
        ...prices(bookedWithCombo),
        status,
        expiresAt,
        paymentRequired: !free,
        bookingCode: signedIn ? null : code,
        tickets: free ? booking.tickets : [],
      });
    }
    if (path.endsWith("/payments") || path.endsWith("/simulations")) {
      expect(req.headers()["x-booking-code"]).toBe(signedIn ? undefined : code);
      expect(req.headers().authorization).toBe(signedIn ? "Bearer customer-fixture" : undefined);
      if (path.endsWith("/payments")) {
        if (preparePayment) {
          preparePayment = false;
          return reply(202, { status: "processing", paymentId: payment.paymentId });
        }
        return reply(201, payment);
      }
      simulatedOutcome = req.postDataJSON().outcome;
      expect(["succeeded", "failed"]).toContain(simulatedOutcome);
      return reply(202, { paymentId: payment.paymentId, status: "processing" });
    }
    if (path === "/bookings/lookup" || path === "/bookings/" + booking.id) {
      if (path.endsWith("/lookup") && req.postDataJSON().bookingCode !== code) return reply(404);
      const current = status;
      if (simulatedOutcome && current === "pending_payment") {
        status = simulatedOutcome === "succeeded" ? "confirmed" : "payment_failed";
      }
      const details = path.endsWith("/lookup") ? example("/bookings/lookup", "post", 200) : booking;
      return reply(200, {
        ...details,
        ...prices(bookedWithCombo),
        status: current,
        showtime: {
          ...details.showtime,
          startsAt,
        },
        expiresAt,
        tickets: current === "confirmed" ? booking.tickets : [],
  });
    }
    if (path === "/me/bookings") {
      const history = example(path, "get", 200);
      return reply(200, {
        ...history,
        items: [{
          ...history.items[0],
          status,
          expiresAt,
          totalVnd: prices(bookedWithCombo).totalVnd ?? booking.totalVnd,
        }],
      });
    }
    if (path.endsWith("/cancellations")) {
      expect(req.headers()["x-booking-code"]).toBe(signedIn ? undefined : code);
      if (cancellationConflict && !previousAttempt) {
        previousAttempt = true;
        return reply(409);
      }
      status = "cancelled";
      return reply(200, { id: booking.id, status });
    }
    return route.fallback();
  });

  return { seatWasReleased: () => seatWasReleased };
}

async function selectSeat(page, target = mockApp + seatMap) {
  await page.goto(target);
  await page.getByRole("button", { name: "A1", exact: true }).click();
  await page.getByRole("button", { name: "Tiếp tục →" }).click();
  await expect(page).toHaveURL(/\/checkout$/, { timeout: 15_000 });
}

async function fillGuestContact(page) {
  await page.getByLabel("Họ và tên").fill("Nguyễn Linh");
  await page.getByLabel("Email").fill("linh@example.test");
  await page.getByLabel("Số điện thoại").fill("0900000000");
}

async function checkScreen(page, testInfo, name) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize().width);
  await testInfo.attach(name, { body: await page.screenshot({ fullPage: true }), contentType: "image/png" });
}

test("checkout renders Cinestar combo images and keeps quantities, prices and payload intact", async ({ page }, testInfo) => {
  const comboImageBase = "https://api-website.cinestar.com.vn/media/.thumbswysiwyg/pictures/HINHQRORDER/";
  const combos = [
    ["Combo Gấu", "1 bắp phô mai, 1 Coke 22oz, 1 snack Thái", 134_000, "Combo_G_u_k_m_Snack_Th_i_.jpg?rand=1788947004"],
    ["Combo Có Gấu", "1 bắp phô mai caramel, 2 Coke 22oz, 1 snack Thái", 144_000, "Combo_C_G_u_k_m_Snack_Th_i_.jpg?rand=1785204020"],
    ["Combo Nhà Gấu", "2 bắp phô mai caramel, 4 Coke 22oz, 1 snack Thái", 274_000, "Combo_Nh_G_u_k_m_Snack_Th_i_.jpg?rand=1785204020"],
    ["Nước suối", "", 20_000],
  ].map(([title, description, priceVnd, image], index) => ({
    title, description, priceVnd, image,
    id: `00000000-0000-4000-8000-00000000005${index}`,
    name: description ? `${title} · ${description}` : title,
  }));
  const items = combos.map(({ id, name, priceVnd }) => ({ ...comboList.items[0], id, name, priceVnd }));
  const expectedCombos = [{ comboId: items[0].id, quantity: 2 }];
  await installBookingFixture(page, {
    checkoutCombos: { items, pagination: { ...comboList.pagination, total: items.length } }, expectedCombos,
  });
  const fixtureImage = "apps/web/src/features/catalog/popcorn.png";
  await page.route(url => url.href.startsWith(comboImageBase), route => {
    const image = process.env.CINESTAR_IMAGE_DIR && new URL(route.request().url()).pathname.split("/").pop();
    return route.fulfill({ path: image ? `${process.env.CINESTAR_IMAGE_DIR}/${image}` : fixtureImage });
  });

  const response = page.waitForResponse(res => res.url().includes("/combos?") && res.ok());
  await selectSeat(page, seatMap);
  expect((await (await response).json()).data.items).toEqual(items);
  const format = new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" });
  const row = title => page.locator(".checkout-combo").filter({ has: page.getByText(title, { exact: true }) });
  for (const combo of combos) {
    const item = row(combo.title);
    await expect(item.locator("strong")).toHaveText(combo.title);
    if (combo.description) await expect(item.getByText(combo.description, { exact: true })).toBeVisible();
    await expect(item.getByText(format.format(combo.priceVnd))).toBeVisible();
    if (combo.image) {
      const image = item.locator("img");
      await expect(image).toHaveAttribute("src", comboImageBase + combo.image);
      await expect.poll(() => image.evaluate(img => img.complete && img.naturalWidth > 0)).toBe(true);
    } else {
      await expect(item.locator(".checkout-combo-icon")).toBeVisible();
    }
  }

  const selected = row(combos[0].title);
  const quantity = selected.getByRole("spinbutton");
  const plus = selected.getByRole("button", { name: /^Thêm / });
  await page.setViewportSize({ width: 360, height: 900 });
  await quantity.fill("2147483648");
  await expect(quantity).toHaveValue("2147483647");
  await expect(plus).toBeDisabled();
  expect(await plus.evaluate(button => button.getBoundingClientRect().right <= innerWidth)).toBe(true);
  await quantity.fill("0");
  await plus.click();
  await plus.click();
  await plus.click();
  await selected.getByRole("button", { name: /^Giảm / }).click();
  await expect(quantity).toHaveValue("2");
  await expect(page.locator(".checkout-summary").getByText(combos[0].name, { exact: true })).toBeVisible();
  const ticketPrice = example("/showtimes/{showtimeId}/seats", "get", 200).seats.find(seat => seat.label === "A1").priceVnd;
  await expect(page.locator(".booking-total")).toContainText(format.format(ticketPrice + 268_000));

  for (const width of [360, 768, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    for (const language of ["vi", "en"]) {
      await page.locator(".language-select").selectOption(language);
      await expect(selected.locator(".checkout-combo-copy .booking-muted")).toHaveText(language === "en"
        ? "1 cheese popcorn, 1 22 oz Coke, and 1 Thai snack" : combos[0].description);
      for (const theme of ["light", "dark"]) {
        const toggle = page.locator(".theme-toggle-btn");
        const dark = String(theme === "dark");
        if (await toggle.getAttribute("aria-pressed") !== dark) await toggle.click();
        await expect(toggle).toHaveAttribute("aria-pressed", dark);
        expect(await selected.locator(".checkout-quantity").evaluate(controls => {
          const bounds = controls.getBoundingClientRect();
          return bounds.left >= 0 && bounds.right <= innerWidth && document.documentElement.scrollWidth <= innerWidth;
        })).toBe(true);
        if ((language === "vi") === (theme === "light")) {
          const name = `checkout-${width}-${language}-${theme}`;
          await page.locator(".checkout-fields .panel").last().screenshot({ path: testInfo.outputPath(`${name}.png`) });
        }
      }
    }
  }
  await page.locator(".language-select").selectOption("vi");
  await row(combos[2].title).locator("img").dispatchEvent("error");
  await expect(row(combos[2].title).locator(".checkout-combo-icon")).toBeVisible();
  await expect(row(combos[2].title).locator("img")).toHaveCount(0);
  await fillGuestContact(page);
  await page.getByRole("button", { name: "Tiếp tục thanh toán →" }).click();
  await expect(page).toHaveURL(/\/checkout\/payment$/);
});

for (const outcome of ["succeeded", "failed"]) {
  test(`local mock keeps an order pending until simulation ${outcome}`, async ({ page }) => {
    await page.route("**/api/v1/auth/refresh", route => route.fulfill({ status: 401, json: envelope(401) }));
    await selectSeat(page, seatMap);
    await fillGuestContact(page);
    const created = page.waitForResponse(response =>
      response.request().method() === "POST" && new URL(response.url()).pathname === "/api/v1/bookings");
    await page.getByRole("button", { name: "Tiếp tục thanh toán →" }).click();
    const { data } = await (await created).json();
    expect(data.status).toBe("pending_payment");
    expect(Date.parse(data.expiresAt)).toBeGreaterThan(Date.now());
    await expect(page).toHaveURL(/\/checkout\/payment$/);

    await page.reload();
    const actions = page.getByRole("region", { name: "Thanh toán", exact: true });
    await expect(actions.getByRole("button", { name: "Thanh toán thành công" })).toBeVisible();
    await expect(page.getByRole("img", { name: "Mã QR soát vé" })).toHaveCount(0);
    await actions.getByRole("button", {
      name: outcome === "succeeded" ? "Thanh toán thành công" : "Thanh toán thất bại",
    }).click();
    if (outcome === "succeeded") {
      await expect(page).toHaveURL(/\/checkout\/ticket$/);
      await expect(page.getByRole("img", { name: "Mã QR soát vé" })).toBeVisible();
    } else {
      await expect(page.getByRole("heading", { name: "Thanh toán thất bại" })).toBeVisible();
      await expect(page.getByRole("img", { name: "Mã QR soát vé" })).toHaveCount(0);
    }
  });
}

test("payment review keeps the prototype controls usable in the real shell", async ({ page }, testInfo) => {
  const paymentWrites = [];
  page.on("request", request => {
    const path = new URL(request.url()).pathname;
    if (request.method() === "POST" && /\/(payments|simulations)$/.test(path)) paymentWrites.push(path);
  });
  await page.setViewportSize({ width: 1280, height: 900 });
  await installBookingFixture(page);
  await selectSeat(page, seatMap);
  await fillGuestContact(page);
  await page.getByRole("button", { name: "Tiếp tục thanh toán →" }).click();
  await expect(page).toHaveURL(/\/checkout\/payment$/);
  await expect(page.getByRole("navigation", { name: "Tiến trình đặt vé" }).locator("[aria-current=step]")).toHaveText(/Thanh toán/);
  const actions = page.getByRole("region", { name: "Thanh toán", exact: true });
  const back = actions.getByRole("link", { name: "← Quay lại" });
  const success = actions.getByRole("button", { name: "Thanh toán thành công" });
  await back.focus();
  await page.keyboard.press("Tab");
  await expect(success).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(actions.getByRole("button", { name: "Thanh toán thất bại" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(actions.getByRole("button", { name: "Hủy đơn" })).toBeFocused();
  for (const width of [1280, 768, 360]) {
    await page.setViewportSize({ width, height: 900 });
    await page.evaluate(() => { document.activeElement.blur(); window.scrollTo(0, 0); });
    await checkScreen(page, testInfo, "payment-shell-" + width);
  }
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.getByRole("button", { name: "Giao diện tối" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.evaluate(() => document.activeElement.blur());
  await checkScreen(page, testInfo, "payment-shell-1280-dark");
  expect(paymentWrites).toEqual([]);
  await expect(page.getByRole("img", { name: "Mã QR soát vé" })).toHaveCount(0);

  await success.click();
  await expect(page).toHaveURL(/\/checkout\/ticket$/);
  await expect(page.getByRole("heading", { name: "Đặt vé thành công" })).toBeVisible();
  await expectTicketQr(page, booking.tickets[0].qrToken);
  const paymentPath = `/api/v1/bookings/${createdBooking.id}/payments`;
  expect(paymentWrites).toEqual([paymentPath, `${paymentPath}/${payment.paymentId}/simulations`]);
});

for (const width of [360, 768, 1280]) {
  test(`Guest pays, copies the booking code, looks it up and copies a ticket at ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 900 });
    await page.addInitScript(() => Object.defineProperty(navigator, "clipboard", {
      value: { writeText: value => { window.copiedCode = value; return Promise.resolve(); } },
    }));
    await installBookingFixture(page);
    await selectSeat(page);
    await fillGuestContact(page);
    const quantity = page.getByRole("spinbutton", { name: /Combo Bắp Nước/ });
    await page.getByRole("button", { name: "Thêm Combo Bắp Nước" }).click();
    await expect(quantity).toHaveValue("1");
    await page.getByRole("button", { name: "Giảm Combo Bắp Nước" }).click();
    await expect(quantity).toHaveValue("0");
    await quantity.fill("1");
    const submit = page.getByRole("button", { name: "Tiếp tục thanh toán →" });
    await submit.focus();
    await expect(submit).toBeFocused();
    await checkScreen(page, testInfo, "guest-checkout");
    await submit.press("Enter");
    await expect(page.getByRole("heading", { name: "Thanh toán", exact: true })).toBeVisible();
    await expect(page.locator(".booking-total").getByText(/160[.]000/)).toBeVisible();
    await checkScreen(page, testInfo, "payment-pending");
    await page.getByRole("button", { name: "Thanh toán thành công" }).click();
    await expect(page.getByText("Đang chờ máy chủ xác nhận kết quả…")).toBeVisible();
    await expect(page.getByRole("img", { name: "Mã QR soát vé" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Đặt vé thành công" })).toBeVisible();
    await expectTicketQr(page, booking.tickets[0].qrToken);
    // The lookup response omits the credential. The receipt must recover the
    // original code issued at booking creation after a reload.
    await page.reload();
    const orderHeader = page.locator(".booking-review-top");
    await expect(orderHeader.getByText("Đã xác nhận", { exact: true })).toBeVisible();
    await expect(orderHeader.getByLabel("Mã dùng để tra cứu đặt chỗ")).toHaveText(code);
    await orderHeader.getByRole("button", { name: "Sao chép mã đặt chỗ" }).click();
    await expect(orderHeader.getByRole("status")).toHaveText("Đã sao chép mã đặt chỗ.");
    const copiedBookingCode = await page.evaluate(() => window.copiedCode);
    expect(copiedBookingCode).toBe(code);
    await checkScreen(page, testInfo, "payment-confirmed");

    await page.locator(".booking-receipt-actions").getByRole("link", { name: "Tra cứu đặt chỗ" }).click();
    await page.getByRole("textbox", {
      name: "Mã đặt chỗ",
      exact: true,
    }).fill(copiedBookingCode);
    await page.getByRole("button", { name: "Tra cứu" }).click();
    await expectTicketText(page, booking.tickets[0].qrToken);
    await page.getByRole("button", { name: "Sao chép mã vé" }).click();
    await expectTicketCopy(() => page.evaluate(() => window.copiedCode), booking.tickets[0].qrToken);
    await checkScreen(page, testInfo, "guest-ticket");
  });

  test(`Guest handles a cancellation conflict and sees the seat become available at ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 900 });
    const fixture = await installBookingFixture(page, { cancellationConflict: true });
    await selectSeat(page);
    await fillGuestContact(page);
    await page.getByRole("button", { name: "Tiếp tục thanh toán →" }).click();
    await page.getByRole("link", { name: "Tra cứu", exact: true }).click();
    await page.getByRole("textbox", {
            name: "Mã đặt chỗ",
            exact: true,
          }).fill(code);
    await page.getByRole("button", { name: "Tra cứu" }).click();
    await page.getByRole("button", { name: "Hủy đặt chỗ" }).click();
    await page.getByRole("button", { name: "Xác nhận hủy" }).click();
    await expect(page.getByRole("alert")).toContainText("Dữ liệu đã thay đổi");
    await expect(page.getByText("Chờ thanh toán")).toBeVisible();
    await checkScreen(page, testInfo, "guest-cancellation-conflict");
    await page.getByRole("button", { name: "Xác nhận hủy" }).click();
    await expect(page.getByText("Đã hủy")).toBeVisible();
    await expect(page.getByRole("img", { name: "Mã QR soát vé" })).toHaveCount(0);
    await page.goto(mockApp + seatMap);
    await expect(page.getByRole("button", { name: "A1", exact: true })).toBeEnabled();
    expect(fixture.seatWasReleased()).toBe(true);
  });

  test(`Customer books for free and cancels from booking history at ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 900 });
    await installBookingFixture(page, { signedIn: true, free: true });
    await selectSeat(page);
    await expect(page.getByLabel("Email")).toHaveValue(customer.email);
    await checkScreen(page, testInfo, "customer-checkout");
    await page.getByRole("button", { name: "Tiếp tục thanh toán →" }).click();
    await expect(page.getByText("Đã xác nhận", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Thanh toán thành công" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Sao chép mã đặt chỗ" })).toHaveCount(0);
    await page.getByRole("link", { name: "Lịch sử" }).click();
    const order = page.getByRole("link", { name: "Xem chi tiết" });
    await expect(order).toBeVisible();
    await checkScreen(page, testInfo, "customer-booking-history");
    await order.click();
    await expect(page.getByRole("img", { name: "Mã QR soát vé" })).toBeVisible();
    await page.getByRole("button", { name: "Hủy đặt chỗ" }).click();
    await page.getByRole("button", { name: "Xác nhận hủy" }).click();
    await expect(page.getByText("Đã hủy")).toBeVisible();
    await expect(page.getByRole("img", { name: "Mã QR soát vé" })).toHaveCount(0);
    await checkScreen(page, testInfo, "customer-booking-cancelled");
  });
}

for (const signedIn of [false, true]) {
  test(`${signedIn ? "Customer" : "Guest"} resumes payment after reload without creating another booking`, async ({ page }) => {
    let bookingsCreated = 0;
    page.on("request", request => {
      if (request.method() === "POST" && new URL(request.url()).pathname === "/api/v1/bookings") bookingsCreated++;
    });
    await installBookingFixture(page, { signedIn });
    await selectSeat(page);
    if (!signedIn) await fillGuestContact(page);
    await page.getByRole("button", { name: "Tiếp tục thanh toán →" }).click();
    const pay = page.getByRole("button", { name: "Thanh toán thành công" });
    await expect(pay).toBeVisible();
    await expect(page).toHaveURL(/\/checkout\/payment$/);

    await page.reload();
    await pay.click();
    const ticket = page.getByRole("img", { name: "Mã QR soát vé" });
    await expect(ticket).toBeVisible();
    await expect(page).toHaveURL(/\/checkout\/ticket$/);

    await page.reload();
    await expect(ticket).toBeVisible();
    await expect(pay).toHaveCount(0);
    expect(bookingsCreated).toBe(1);
  });
}

test("Guest sees the booking result when checkout finishes after the hold expires", async ({ page }) => {
  const start = Date.now();
  const deadline = start + 60_000;
  await page.clock.setFixedTime(start);

  let finishBooking;
  const bookingGate = new Promise(resolve => { finishBooking = resolve; });
  await installBookingFixture(page, { bookingGate, holdExpiresAt: new Date(deadline).toISOString() });

  try {
    await selectSeat(page, seatMap);
    await fillGuestContact(page);
    await page.clock.setFixedTime(deadline - 2000);
    await expect(page.getByText("Còn 0:02 giữ ghế")).toBeVisible();

    const pendingRequest = page.waitForRequest(request => new URL(request.url()).pathname === "/api/v1/bookings");
    await page.getByRole("button", { name: "Tiếp tục thanh toán →" }).click();
    expect((await pendingRequest).postDataJSON().holdId).toBe(hold.id);

    await page.clock.setFixedTime(deadline + 1000);
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    const pendingResponse = page.waitForResponse(response => new URL(response.url()).pathname === "/api/v1/bookings");
    finishBooking();
    expect((await pendingResponse).status()).toBe(201);

    await expect(page.getByText(code, { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Thanh toán thành công" })).toBeVisible();
  } finally {
    finishBooking();
  }
});

test("a late booking response leaves the new Guest hold available at SeatMap", async ({ page }) => {
  const start = new Date();
  await page.clock.install({ time: start });
  let finishBooking;
  const bookingGate = new Promise(resolve => { finishBooking = resolve; });
  await installBookingFixture(page, { bookingGate });

  const holdB = { ...hold, id: "00000000-0000-4000-8000-000000000099", holdToken: "new-guest-hold-token" };
  let holdCount = 0;
  await page.route("**/api/v1/showtimes/*/holds", async route => {
    const { seatIds } = route.request().postDataJSON();
    const selectedHold = ++holdCount === 1 ? hold : holdB;
    const expiresAt = new Date(start.getTime() + (holdCount === 1 ? 60_000 : 360_000)).toISOString();
    await route.fulfill({ status: 201, json: envelope(201, { ...selectedHold, seatIds, expiresAt }) });
  });

  await selectSeat(page, seatMap);
  await fillGuestContact(page);
  const oldRequest = page.waitForRequest(req => new URL(req.url()).pathname === "/api/v1/bookings");
  await page.getByRole("button", { name: "Tiếp tục thanh toán →" }).click();
  expect((await oldRequest).postDataJSON().holdId).toBe(hold.id);

  await page.goBack();
  const continueBooking = page.getByRole("button", { name: "Tiếp tục →" });
  await expect(page.getByRole("heading", { name: "Chọn ghế" })).toBeVisible();
  await page.clock.setSystemTime(new Date(start.getTime() + 61_000));
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await expect(continueBooking).toBeDisabled();
  const newSeat = page.getByRole("button", { name: "A2", exact: true });
  await newSeat.click();
  await continueBooking.click();
  await expect(page).toHaveURL(/\/checkout$/);

  const oldResponse = page.waitForResponse(res => new URL(res.url()).pathname === "/api/v1/bookings");
  finishBooking();
  const response = await oldResponse;
  expect(response.status()).toBe(201);
  await response.finished();

  await expect(page).toHaveURL(/\/checkout$/);
  await fillGuestContact(page);
  await page.route("**/api/v1/bookings", route => route.fulfill({ status: 409, json: envelope(409) }));
  const newRequest = page.waitForRequest(req => new URL(req.url()).pathname === "/api/v1/bookings");
  await page.getByRole("button", { name: "Tiếp tục thanh toán →" }).click();
  const request = await newRequest;
  expect(request.postDataJSON()).toMatchObject({ holdId: holdB.id, holdVersion: holdB.version });
  expect(request.headers()["x-hold-token"]).toBe(holdB.holdToken);
});

test("Customer sees payment failure after Core resolves the simulation", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 360, height: 900 });
  await installBookingFixture(page, { signedIn: true });
  await selectSeat(page);
  await page.getByRole("button", { name: "Tiếp tục thanh toán →" }).click();
  await page.getByRole("button", { name: "Thanh toán thất bại" }).click();
  await expect(page.getByText("Đang chờ máy chủ xác nhận kết quả…")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Thanh toán thất bại", exact: true })).toBeVisible();
  await expect(page.getByRole("img", { name: "Mã QR soát vé" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Thanh toán thành công" })).toHaveCount(0);
  await checkScreen(page, testInfo, "customer-payment-failed");
});
for (const signedIn of [false, true]) {
  const actor = signedIn ? "Customer" : "Guest";
  const source = signedIn ? "booking history" : "lookup";

  test(`${actor} resumes payment from ${source} without creating another booking`, async ({ page }) => {
    const posts = [];

    page.on("request", request => {
      if (request.method() === "POST") {
        posts.push(new URL(request.url()).pathname);
      }
    });

    await installBookingFixture(page, { signedIn, preparePayment: signedIn });
    await selectSeat(page);

    if (!signedIn) {
      await fillGuestContact(page);
    }

    await page.getByRole("button", {
      name: "Tiếp tục thanh toán →",
    }).click();

    const createPayment = page.getByRole("button", {
      name: "Thanh toán thành công",
    });

    await expect(createPayment).toBeVisible();

    if (signedIn) {
      // Customer đã tạo giao dịch nhưng chưa thanh toán.
      await createPayment.click();

      await expect(page.getByRole("button", { name: "Kiểm tra giao dịch" })).toBeVisible();

      await page.getByRole("link", {
        name: "Lịch sử",
      }).click();

      await page.getByRole("link", {
        name: "Xem chi tiết",
      }).click();
    } else {
      // Guest rời checkout trước khi tạo giao dịch.
      await page.getByRole("link", {
        name: "Tra cứu",
        exact: true,
      }).click();

      await page.getByRole("textbox", {
              name: "Mã đặt chỗ",
              exact: true,
            }).fill(code);

      await page.getByRole("button", {
        name: "Tra cứu",
      }).click();
    }

    const resume = page.getByRole("button", {
      name: "Tiếp tục thanh toán",
    });

    await expect(resume).toBeVisible();
    await resume.click();

    await page.getByRole("button", {
      name: "Mô phỏng thành công",
    }).click();

    await expect(page.getByRole("img", {
      name: "Mã QR soát vé",
    })).toBeVisible({ timeout: 10000 });

    await expectTicketQr(page, booking.tickets[0].qrToken);
    await expect(resume).toHaveCount(0);

    // Chỉ tạo đúng một booking.
    const bookingPath = "/api/v1/bookings";
    const paymentPath = `${bookingPath}/${booking.id}/payments`;

    expect(posts.filter(path => path === bookingPath))
      .toHaveLength(1);

    // Customer gọi lại API thanh toán để tiếp tục giao dịch.
    expect(posts.filter(path => path === paymentPath))
      .toHaveLength(signedIn ? 2 : 1);

    // Chỉ mô phỏng thanh toán một lần, đúng paymentId.
    expect(posts.filter(path => path.endsWith("/simulations")))
      .toEqual([
        `${paymentPath}/${payment.paymentId}/simulations`,
      ]);
  });
}
