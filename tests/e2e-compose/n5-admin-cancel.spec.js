import { expect, test } from "@playwright/test";

test.use({ trace: "off", screenshot: "off", video: "off" });

async function paidGuestOrder(page) {
  const { W3_E2E_GUEST_SHOWTIME_ID: showtime, W3_E2E_GUEST_SEAT: seat } = process.env;
  expect(Boolean(showtime && seat)).toBe(true);
  await page.goto("/showtimes/" + encodeURIComponent(showtime) + "/seats");
  await page.getByRole("button", { name: seat, exact: true }).click();
  await page.getByRole("button", { name: "Giữ ghế" }).click();
  await page.getByRole("link", { name: "Tiếp tục đặt vé" }).click();
  await page.getByRole("button", { name: "Bỏ qua bắp nước" }).click();
  await page.getByLabel("Họ tên").fill("Guest AC06");
  await page.getByLabel("Email").fill("ac06@example.test");
  await page.getByLabel("Số điện thoại").fill("0900000000");
  const created = page.waitForResponse(r => r.request().method() === "POST" && r.url().endsWith("/api/v1/bookings"));
  await page.getByRole("button", { name: "Xác nhận đặt vé" }).click();
  const response = await created;
  expect(response.status()).toBe(201);
  const { data } = await response.json();
  expect(data.paymentRequired).toBe(true);
  await page.getByRole("button", { name: "Tạo giao dịch" }).click();
  const simulate = page.getByRole("button", { name: "Mô phỏng thành công" });
  const check = page.getByRole("button", { name: "Kiểm tra giao dịch" });
  await expect.poll(async () => {
    if (await simulate.isVisible()) return true;
    if (await check.isVisible() && await check.isEnabled()) await check.click();
    return false;
  }, { timeout: 15000, intervals: [1000, 2000, 3000] }).toBe(true);
  await simulate.click();
  await expect(page.getByRole("img", { name: "Mã QR soát vé" })).toBeVisible({ timeout: 25000 });
  return data.id;
}

test("AC06 Admin rechecks a paid cancellation after HTTP 202 without resubmitting", async ({ browser, page, baseURL }) => {
  test.skip(process.env.W3_N5_ADMIN_CANCEL !== "1", "Run the admin-cancel group on its own disposable stack");
  test.setTimeout(90000);
  const guest = await browser.newPage({ baseURL, serviceWorkers: "block" });
  let id;
  try {
    id = await paidGuestOrder(guest);
  } finally {
    await guest.close();
  }
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill("admin@cinema.example");
  await page.getByLabel("Mật khẩu", { exact: true }).fill(process.env.W3_SEED_PASSWORD);
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await expect(page.getByRole("button", { name: "Menu tài khoản" })).toBeVisible();
  await page.goto("/operations/bookings");
  const row = page.getByRole("row").filter({ hasText: id });
  await row.getByRole("button", { name: "Xem đơn " + id }).click();
  const detail = page.getByRole("region", { name: "Chi tiết đơn" });
  const submit = detail.getByRole("button", { name: "Yêu cầu hủy đơn" });
  const refresh = detail.getByRole("button", { name: "Kiểm tra lại trạng thái" });
  const path = "/api/v1/operations/bookings/" + id;
  const isCancel = req => req.method() === "POST" && req.url().endsWith(path + "/cancellations");
  let posts = 0;
  page.on("request", req => { if (isCancel(req)) posts++; });
  await detail.getByLabel("Lý do hủy").fill("Hỗ trợ khách AC06");
  page.once("dialog", dialog => dialog.accept());
  const isDetail = req => req.method() === "GET" && new URL(req.url()).pathname === path;
  const [response, automatic] = await Promise.all([
    page.waitForResponse(r => isCancel(r.request())),
    page.waitForResponse(r => isDetail(r.request())),
    submit.click(),
  ]);
  expect(automatic.status()).toBe(200);
  expect(response.status()).toBe(202);
  const { data } = await response.json();
  expect(data.id === id).toBe(true);
  expect(data.status).toBe("cancellation_pending");
  await expect(detail).toBeVisible();
  await expect(submit).toHaveCount(0);

  // Let the automatic refetch finish. Require a fresh detail request from the button.
  await expect.poll(async () => {
    await expect(refresh).toBeEnabled();
    const [requested] = await Promise.all([page.waitForRequest(isDetail), refresh.click()]);
    const result = await requested.response();
    expect(result?.status()).toBe(200);
    const { data: order } = await result.json();
    expect(order.id === id).toBe(true);
    expect(["cancellation_pending", "cancelled"]).toContain(order.status);
    return order.status;
  }, { timeout: 30000, intervals: [1000, 2000, 3000] }).toBe("cancelled");
  await expect(detail.getByText("Đã hủy", { exact: true })).toBeVisible();
  await expect(row.getByRole("cell", { name: "Đã hủy", exact: true })).toBeVisible();
  await expect(detail.getByText(/chưa xác nhận hoàn tiền/)).toHaveCount(0);
  await expect(submit).toHaveCount(0);
  expect(posts).toBe(1);
});
