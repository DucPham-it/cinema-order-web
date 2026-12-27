import { test, expect } from "@playwright/test";
import { example, openAccountMenu, respond } from "./helpers.js";

// Keep the real router, session provider, API client and query cache. Only HTTP is mocked.
async function restore(page, role) {
  await respond(page, "**/api/v1/auth/refresh", "/auth/refresh", "post", 200);
  await respond(page, "**/api/v1/me", "/me", "get", 200, body => {
    body.data.role = role;
    body.data.cinemaId = role === "customer" ? null : "00000000-0000-4000-8000-000000000003";
    return body;
  });
  await respond(page, "**/api/v1/auth/logout", "/auth/logout", "post", 200);
}

const bookings = "/operations/bookings";
for (const [role, path, link] of [
  ["customer", "/admin/catalog", "Danh mục"],
  ["staff", "/operations/reports", "Báo cáo"],
  ["customer", bookings, "Đơn đặt vé"],
  ["staff", bookings, "Đơn đặt vé"],
]) {
  test(role + " cannot open " + path + " directly", async ({ page }) => {
    await restore(page, role);
    const calls = [];
    page.on("request", request => {
      const url = new URL(request.url()).pathname;
      if (/\/api\/v1\/(admin|operations)\//.test(url)) calls.push(url);
    });
    await page.goto(path);
    await expect(page.getByRole("alert")).toHaveText("Bạn không có quyền truy cập màn hình này.");
    await expect(page.getByRole("link", { name: link, exact: true })).toHaveCount(0);
    if (role === "staff") await expect(page.getByRole("link", { name: "Suất chiếu", exact: true })).toBeVisible();
    expect(calls).toEqual([]);
  });
}

async function logout(page) {
  const result = page.waitForResponse(r => r.url().endsWith("/auth/logout"));
  await (await openAccountMenu(page)).getByRole("button", { name: "Đăng xuất", exact: true }).click();
  expect((await result).status()).toBe(200);
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("navigation", { name: "Nghiệp vụ rạp" })).toHaveCount(0);
}

test("logout removes Admin catalog and blocks it on reload", async ({ page }) => {
  await restore(page, "admin");
  await page.route("**/api/v1/admin/cinemas?*", route => route.fulfill({ json: { data: {
    items: [{ id: "a", name: "Rạp phiên Admin", status: "active" }],
    pagination: { page: 1, pageSize: 12, total: 1 },
  } } }));
  await page.goto("/admin/catalog");
  await expect(page.getByText("Rạp phiên Admin")).toBeVisible();
  await logout(page);
  await expect(page.getByText("Rạp phiên Admin")).toHaveCount(0);
  await respond(page, "**/api/v1/auth/refresh", "/auth/refresh", "post", 401);
  await page.goto("/admin/catalog");
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByText("Rạp phiên Admin")).toHaveCount(0);
});

test("Operations logout and another Manager login isolate movie choices in the same tab", async ({ page }) => {
  await restore(page, "manager");
  let second = false;
  const movieId = "00000000-0000-4000-8000-000000000010";
  await page.route("**/api/v1/operations/reports/sales?*", route => {
    const params = new URL(route.request().url()).searchParams;
    const items = params.get("groupBy") === "movie" ? [{ movieId, label: second ? "Phim rạp B" : "Phim rạp A" }] : [];
    return route.fulfill({ json: { data: { items, totals: { occupancyRate: 0 },
      pagination: { page: 1, pageSize: 100, total: items.length } } } });
  });
  await page.goto("/operations/reports");
  const films = page.locator('select[name="movieId"]');
  await expect(films).toContainText("Phim rạp A");
  await films.selectOption(movieId);
  await logout(page);
  second = true;
  await page.goto("/login");
  await page.route("**/api/v1/auth/login", route => {
    const body = example("/auth/login", "post", 200);
    Object.assign(body.data.user, { role: "manager", id: "00000000-0000-4000-8000-000000000080",
      cinemaId: "00000000-0000-4000-8000-000000000081" });
    return route.fulfill({ json: body });
  });
  await page.getByLabel("Email", { exact: true }).fill("manager-b@example.test");
  await page.getByLabel("Mật khẩu", { exact: true }).fill("demo-pass-123");
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await page.getByRole("link", { name: "Báo cáo", exact: true }).click();
  await expect(films).toContainText("Phim rạp B");
  await expect(films).not.toContainText("Phim rạp A");
  await expect(films).toHaveValue("");
});

for (const role of ["admin", "manager"]) {
  test(role + " can open /operations/bookings directly but loses access on logout", async ({ page }) => {
    await restore(page, role);
    const id = example(bookings, "get", 200).data.items[0].id;
    await respond(page, "**/api/v1/operations/bookings?*", bookings, "get", 200);
    await respond(page, "**/api/v1/operations/bookings/" + id, bookings + "/{bookingId}", "get", 200);
    if (role === "admin") {
      await respond(page, "**/api/v1/admin/cinemas?*", "/admin/cinemas", "get", 200);
    }

    await page.goto(bookings);
    const heading = page.getByRole("heading", { name: "Đơn đặt vé", exact: true });
    const details = page.getByRole("heading", { name: "Chi tiết đơn" });
    const reason = page.getByLabel("Lý do hủy");
    await expect(heading).toBeVisible();
    await page.getByRole("button", { name: "Xem đơn " + id }).click();
    await expect(details).toBeVisible();
    await expect(page.getByText(/^Giờ chiếu \(UTC\+7\)/)).toBeVisible();
    if (role === "admin") await expect(reason).toBeVisible();
    else await expect(reason).toHaveCount(0);

    const calls = [];
    page.on("request", request => {
      const path = new URL(request.url()).pathname;
      if (path.startsWith("/api/v1" + bookings)) calls.push(path);
    });
    await logout(page);
    await expect(heading).toHaveCount(0);
    await expect(details).toHaveCount(0);
    await expect(reason).toHaveCount(0);
    await expect(page.getByText(id)).toHaveCount(0);
    await respond(page, "**/api/v1/auth/refresh", "/auth/refresh", "post", 401);
    await page.goto(bookings);
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByText(id)).toHaveCount(0);
    expect(calls).toEqual([]);
  });
}

async function reportRows(page) {
  await respond(page, "**/api/v1/operations/reports/sales?*", "/operations/reports/sales", "get", 200, body => {
    body.data.items = [{ groupKey: "1", label: "Ngày mẫu", netRevenueVnd: 20000, activeTicketCount: 1, occupancyRate: 0.5 }];
    Object.assign(body.data.totals, {
      netRevenueVnd: 90000, ticketRevenueVnd: 80000, comboRevenueVnd: 10000,
      issuedTicketCount: 4, cancelledTicketCount: 1, activeTicketCount: 3,
      ticketCount: 4, soldSeatCount: 3, capacity: 12, occupancyRate: 0.25,
    });
    body.data.pagination = { page: 1, pageSize: 1, total: 2 };
    return body;
  });
}

for (const width of [360, 768, 1280]) {
  test("N5 mock keyboard and viewport across Admin and Operations at " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    await restore(page, "admin");
    const id = example(bookings, "get", 200).data.items[0].id;
    await respond(page, "**/api/v1/operations/bookings?*", bookings, "get", 200);
    await respond(page, "**/api/v1/operations/bookings/" + id, bookings + "/{bookingId}", "get", 200);
    await respond(page, "**/api/v1/admin/cinemas?*", "/admin/cinemas", "get", 200);
    await reportRows(page);
    async function checkLayout() {
      await expect(page.locator("main img:not([alt])")).toHaveCount(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      for (const field of await page.locator("main input:visible, main select:visible, main textarea:visible").all())
        await expect(field).toHaveAccessibleName(/.+/);
    }
    await page.goto("/admin/catalog");
    await expect(page.getByRole("heading", { name: "Danh mục", exact: true })).toBeVisible();
    const add = page.getByRole("button", { name: "Thêm mới", exact: true });
    await expect(add).toBeEnabled();
    await page.getByRole("button", { name: "Phim", exact: true }).click();
    await expect(page.getByRole("button", { name: "Phim", exact: true })).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("columnheader", { name: "Phân loại tuổi" })).toBeVisible();
    await checkLayout();
    await page.goto("/admin/users");
    await expect(page.getByRole("heading", { name: "Người dùng", exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Người dùng", exact: true })).toHaveCSS("font-family", /Starlight Admin Display/);
    await expect(page.getByRole("link", { name: "Tạo nhân viên" })).toHaveCSS("color", "rgb(255, 255, 255)");
    await expect(page.getByRole("columnheader", { name: "Email", exact: true })).toBeVisible();
    await checkLayout();
    await page.goto("/operations/showtimes");
    await expect(page.getByLabel("Ngày chiếu", { exact: true })).toBeVisible();
    await checkLayout();
    await page.goto("/operations/reports");
    await expect(page.getByRole("heading", { name: "Báo cáo doanh thu" })).toBeVisible();
    await expect(page.locator(".report-metrics .metric")).toHaveCount(4);
    const table = page.getByRole("region", { name: "Bảng kết quả" });
    await page.getByRole("link", { name: "Xem số liệu trong bảng" }).press("Enter");
    await expect(table).toBeFocused();
    await expect(page.locator(".report-chart svg").first()).toBeVisible();
    await checkLayout();
    await page.goto(bookings);
    const filter = page.getByLabel("Mã suất chiếu", { exact: true });
    const apply = page.getByRole("button", { name: "Lọc đơn" });
    await expect(apply).toBeEnabled();
    await filter.press("Tab");
    await expect(apply).toBeFocused();
    await apply.press("Shift+Tab");
    await expect(filter).toBeFocused();
    const open = page.getByRole("button", { name: "Xem đơn " + id });
    await open.press("Enter");
    const panel = page.getByRole("region", { name: "Chi tiết đơn" });
    await expect(panel).toBeFocused();
    await expect(page.getByLabel("Lý do hủy")).toBeVisible();
    await checkLayout();
    await panel.press("Escape");
    await expect(open).toBeFocused();
    await page.goto("/operations/check-in");
    const input = page.getByLabel("Mã vé", { exact: true });
    await input.press("Enter");
    await expect(input).toHaveAccessibleDescription(/ít nhất 8/);
    await expect(input).toBeFocused();
    await checkLayout();
  });
}

test("logout in another tab removes Admin data before restoring a Staff session", async ({ page, context }) => {
  const peer = await context.newPage();
  await restore(page, "admin");
  await restore(peer, "admin");
  await page.route("**/api/v1/admin/cinemas?*", route => route.fulfill({ json: { data: {
    items: [{ id: "a", name: "Rạp nội bộ", status: "active" }],
    pagination: { page: 1, pageSize: 12, total: 1 },
  } } }));
  await page.goto("/admin/catalog");
  await expect(page.getByText("Rạp nội bộ")).toBeVisible();
  await peer.goto("/profile");
  await logout(peer);
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByText("Rạp nội bộ")).toHaveCount(0);
  const persisted = await page.evaluate(() => [localStorage, sessionStorage].some(store =>
    Object.values(store).some(value => value.includes("Rạp nội bộ"))));
  expect(persisted).toBe(false);
  await restore(page, "staff");
  let calls = 0;
  page.on("request", r => { if (r.url().includes("/api/v1/admin/")) calls++; });
  await page.goto("/admin/catalog");
  await expect(page.getByRole("alert")).toHaveText("Bạn không có quyền truy cập màn hình này.");
  await expect(page.getByText("Rạp nội bộ")).toHaveCount(0);
  expect(calls).toBe(0);
});

const chartChunk = /\/sales-chart(?:\.jsx|-[\w-]+\.js)(?:\?.*)?$/;

test("a slow chart does not move the focused report table on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await restore(page, "admin");
  await reportRows(page);
  const gate = Promise.withResolvers();
  await page.route(chartChunk, async route => {
    await gate.promise;
    await route.continue();
  });
  const table = page.locator("#report-table");
  let top;
  try {
    await page.goto("/operations/reports", { waitUntil: "domcontentloaded" });
    await expect(page.getByText("Đang tải biểu đồ…")).toBeVisible();
    await page.locator(".report-table-link").press("Enter");
    await expect(table).toBeFocused();
    await expect(table).toBeInViewport();
    top = (await table.boundingBox()).y;
  } finally { gate.resolve(); }
  await expect(page.locator(".report-chart svg").first()).toBeVisible();
  await expect(table).toBeFocused();
  await expect(table).toBeInViewport();
  expect(Math.abs((await table.boundingBox()).y - top)).toBeLessThan(2);
});

test("chart retry preserves independent totals and rows without reloading", async ({ page }) => {
  await restore(page, "admin");
  await reportRows(page);
  let attempts = 0;
  await page.route(chartChunk, route => ++attempts === 1 ? route.abort() : route.continue());
  await page.goto("/operations/reports");
  await expect(page.getByText(/Không tải được biểu đồ/)).toBeVisible();
  const checkValues = async () => {
    const metrics = page.locator(".report-metrics .metric");
    await expect(metrics.filter({ hasText: "Doanh thu ròng" }).locator("strong")).toHaveText("90.000 ₫");
    await expect(metrics.filter({ hasText: "Tỷ lệ lấp đầy" }).locator("strong")).toHaveText("25%");
    const row = page.getByRole("row").filter({ hasText: "Ngày mẫu" });
    await expect(row.getByRole("cell")).toHaveText(["Ngày mẫu", "20.000 ₫", "1", "50%"]);
  };
  await checkValues();
  const navigations = [];
  page.on("framenavigated", frame => { if (frame === page.mainFrame()) navigations.push(frame.url()); });
  await page.getByRole("button", { name: "Thử lại biểu đồ" }).press("Enter");
  await expect(page.locator(".report-chart svg").first()).toBeVisible();
  await expect(page.getByText(/Không tải được biểu đồ/)).toHaveCount(0);
  await checkValues();
  expect(attempts).toBe(2);
  expect(navigations).toEqual([]);
});

test("expired Staff session cannot re-open check-in after reload", async ({ page }) => {
  await restore(page, "staff");
  await page.goto("/operations/check-in");
  const input = page.getByLabel("Mã vé", { exact: true });
  await expect(input).toBeVisible();
  await respond(page, "**/api/v1/auth/refresh", "/auth/refresh", "post", 401);
  let calls = 0;
  page.on("request", r => { if (r.url().endsWith("/ticket-check-ins")) calls++; });
  await page.reload();
  await expect(page).toHaveURL(/\/login$/);
  await expect(input).toHaveCount(0);
  expect(calls).toBe(0);
});

for (const scenario of ["expired cookie", "different Staff account"]) {
  test("check-in is not replayed after 401 with " + scenario, async ({ page }) => {
    await restore(page, "staff");
    await page.goto("/operations/check-in");
    const input = page.getByLabel("Mã vé", { exact: true });
    const sample = ["K7M9", "Q3XA"].join("-");
    await input.fill(sample);
    let submissions = 0;
    let validBody = false;
    await page.route("**/api/v1/ticket-check-ins", route => {
      submissions++;
      const body = route.request().postDataJSON();
      validBody = route.request().method() === "POST" && Object.keys(body).length === 1 && body.qrToken === sample;
      return route.fulfill({ status: 401, json: { error: { code: "UNAUTHENTICATED" } } });
    });
    const expired = scenario === "expired cookie";
    let refreshes = 0;
    let identityChecks = 0;
    await page.route("**/api/v1/auth/refresh", route => {
      refreshes++;
      const status = expired ? 401 : 200;
      return route.fulfill({ status, json: example("/auth/refresh", "post", status) });
    });
    await page.route("**/api/v1/me", route => {
      identityChecks++;
      const profile = example("/me", "get", 200);
      Object.assign(profile.data, { id: "00000000-0000-4000-8000-000000000099", role: "staff" });
      return route.fulfill({ json: profile });
    });
    await page.getByRole("button", { name: "Kiểm tra vé" }).click();
    await expect(page).toHaveURL(/\/login$/);
    await expect(input).toHaveCount(0);
    await expect(page.getByText(/Soát vé thành công/)).toHaveCount(0);
    expect(validBody).toBe(true);
    expect(submissions).toBe(1);
    expect(refreshes).toBe(1);
    expect(identityChecks).toBe(expired ? 0 : 1);
  });
}

const catalogRows = (items = []) => ({ data: { items, pagination: { page: 1, pageSize: 12, total: items.length } } });
const buttonNamed = (page, name) => page.getByRole("button", { name, exact: true });
async function noPageOverflow(page) {
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
}

test("release: mobile menu respects a dirty showtime across resize, dismissal and confirmation", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await restore(page, "admin");
  await page.route("**/api/v1/admin/**", route => route.fulfill({ json: catalogRows() }));
  await page.goto("/operations/showtimes");
  await buttonNamed(page, "Tạo suất").click();
  const time = page.locator('.panel [name="startsAt"]');
  await time.fill("2030-08-01T15:30");
  await page.setViewportSize({ width: 768, height: 800 });
  await expect(time).toHaveValue("2030-08-01T15:30");
  const menu = buttonNamed(page, "Menu");
  await menu.press("Enter");
  const link = page.getByRole("link", { name: "Soát vé", exact: true });
  const prompts = [];
  page.on("dialog", async dialog => {
    prompts.push(dialog.message());
    if (prompts.length === 1) await dialog.dismiss();
    else await dialog.accept();
  });
  await link.press("Enter");
  await expect.poll(() => prompts.length).toBe(1);
  await expect(time).toHaveValue("2030-08-01T15:30");
  await expect(menu).toHaveAttribute("aria-expanded", "true");
  await expect(page).toHaveURL(/operations\/showtimes$/);
  await link.press("Enter");
  await expect(page).toHaveURL(/operations\/check-in$/);
  await expect(page.getByRole("main")).toBeFocused();
  await expect(menu).toHaveAttribute("aria-expanded", "false");
  expect(prompts).toEqual(Array(2).fill("Bỏ các thay đổi chưa lưu?"));
});

for (const phase of ["POST", "refetch"]) {
  test("release: saving a cinema blocks menu navigation during " + phase, async ({ page }) => {
    await saveWithBlockedNavigation(page, phase, false);
  });

  test("release: saving a cinema never replays a click as " + phase + " settles", async ({ page }) => {
    await saveWithBlockedNavigation(page, phase, true);
  });
}

async function saveWithBlockedNavigation(page, phase, releaseOnClick) {
  await page.setViewportSize({ width: 768, height: 850 });
  await restore(page, "admin");
  const gate = Promise.withResolvers();
  const writes = [];
  let refreshing = false;
  await page.route("**/api/v1/admin/cinemas*", async route => {
    const request = route.request();
    if (request.method() === "GET") {
      if (writes.length) {
        refreshing = true;
        if (phase === "refetch") await gate.promise;
      }
      return route.fulfill({ json: catalogRows() });
    }
    writes.push(request.method());
    if (phase === "POST") await gate.promise;
    await route.fulfill({ status: 201, json: { data: {} } });
  });

  const add = buttonNamed(page, "Thêm mới");
  const menu = buttonNamed(page, "Menu");
  const checkIn = page.getByRole("navigation", { name: "Điều hướng chính" })
    .getByRole("link", { name: "Soát vé", exact: true });
  const name = page.locator('.panel [name="name"]');
  const save = buttonNamed(page, "Lưu");
  await page.goto("/admin/catalog");
  await add.click();
  await name.fill("Rạp thử");
  await page.locator('.panel [name="address"]').fill("Địa chỉ thử");
  await page.locator('.panel [name="status"]').selectOption("active");
  try {
    await save.click();
    await expect.poll(() => writes).toEqual(["POST"]);
    if (phase === "refetch") {
      await expect.poll(() => refreshing).toBe(true);
      await expect(name).toHaveCount(0);
    } else {
      await expect(name).toBeDisabled();
      await expect(save).toBeDisabled();
    }
    await menu.click();
    await expect(add).toBeDisabled();
    if (releaseOnClick) {
      // Let the request finish as soon as React has handled the link, before
      // Playwright can issue any further commands or wait for a render.
      let clicked = false;
      await page.exposeFunction("finishCinemaRequest", () => {
        clicked = true;
        gate.resolve();
      });
      await checkIn.evaluate(link => {
        document.addEventListener("click", event => {
          if (link.contains(event.target)) window.finishCinemaRequest();
        }, { once: true });
      });
      await checkIn.click();
      await expect.poll(() => clicked).toBe(true);
    } else {
      await checkIn.click();
      await expect(menu).toHaveAttribute("aria-expanded", "true");
      await expect(add).toBeDisabled();
      await expect(page).toHaveURL(/admin\/catalog$/);
    }
  } finally { gate.resolve(); }

  // The panel restores focus after queries settle. The success message alone
  // can render before that effect and before the menu stops moving.
  await expect(page.getByText("Đã cập nhật danh mục.")).toBeVisible();
  await expect(add).toBeEnabled();
  await expect(add).toBeFocused();
  await expect(page).toHaveURL(/admin\/catalog$/);
  await expect(checkIn).toBeVisible();
  await checkIn.click();
  await expect(page).toHaveURL(/operations\/check-in$/);
  await expect(page.getByLabel("Mã vé", { exact: true })).toBeVisible();
  await expect(menu).toHaveAttribute("aria-expanded", "false");
  expect(writes).toEqual(["POST"]);
}

for (const width of [360, 768, 1280, 640]) {
  // 640 CSS px also exercises the reflow width of a 1280 px viewport at 200%.
  test("release: catalog loading, failure, empty, long rows and keyboard validation at " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    await restore(page, "admin");
    const gate = Promise.withResolvers();
    let calls = 0;
    const name = "Rạp-" + "X".repeat(150);
    await page.route("**/api/v1/admin/cinemas?*", async route => {
      if (++calls === 1) {
        await gate.promise;
        return route.fulfill({ status: 503, json: { error: { code: "UNAVAILABLE" } } });
      }
      const items = calls === 2 ? [] : [{ id: "a", name, address: name, status: "active" }];
      await route.fulfill({ json: catalogRows(items) });
    });
    await page.goto("/admin/catalog");
    try {
      await expect(page.getByText("Đang tải dữ liệu…")).toBeVisible();
      await noPageOverflow(page);
    } finally { gate.resolve(); }
    const retry = buttonNamed(page, "Thử lại");
    await expect(retry).toBeVisible();
    await noPageOverflow(page);
    await retry.press("Enter");
    await expect(page.getByText("Không có dữ liệu phù hợp.")).toBeVisible();
    await noPageOverflow(page);
    await page.reload();
    await expect(page.locator(".ops-scroll")).toContainText(name);
    await noPageOverflow(page);
    const add = buttonNamed(page, "Thêm mới");
    await add.press("Enter");
    await expect(page.getByRole("region", { name: "Thêm mới · Rạp" })).toBeFocused();
    await page.keyboard.press("Tab");
    const first = page.locator('.panel [name="name"]');
    await expect(first).toBeFocused();
    await buttonNamed(page, "Lưu").press("Enter");
    await expect(first).toBeFocused();
    await expect(first).toHaveAttribute("aria-invalid", "true");
    await expect(first).toHaveAccessibleDescription("Nhập thông tin.");
    await expect(page.locator('.panel [role="alert"]').nth(1)).toBeVisible();
    await noPageOverflow(page);
    await buttonNamed(page, "Đóng").press("Enter");
    await expect(add).toBeFocused();
  });
}

test("switching report language formats occupancy and chart labels without translating API data", async ({ page }) => {
  await restore(page, "admin");
  await respond(page, "**/api/v1/operations/reports/sales?*", "/operations/reports/sales", "get", 200, body => {
    body.data.items = [{ groupKey: "1", label: "Ngày mẫu", netRevenueVnd: 20000, activeTicketCount: 1, occupancyRate: 0.125 }];
    body.data.totals.occupancyRate = 0.125;
    return body;
  });
  await page.goto("/operations/reports");
  const metrics = page.locator(".report-metrics");
  const row = page.getByRole("row").filter({ hasText: "Ngày mẫu" });
  await expect(metrics).toContainText("12,5%");
  await expect(row).toContainText("12,5%");
  await page.getByRole("combobox", { name: "Ngôn ngữ" }).selectOption("en");
  await expect(metrics).toContainText("12.5%");
  await expect(row).toContainText("12.5%");
  await expect(page.locator(".report-chart svg").first()).toContainText(/20[kK]/);
  await page.locator(".report-chart .recharts-bar-rectangle").first().hover();
  await expect(page.locator(".recharts-tooltip-wrapper")).toContainText("Net revenue");
});
