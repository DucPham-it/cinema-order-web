import { test, expect } from "@playwright/test";
import { example, respond, signIn } from "./helpers.js";

async function checkViewport(page, control) {
  await expect(control).toBeVisible();
  await expect(control).toBeInViewport({ ratio: 1 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
}

for (const width of [360, 768, 1280]) {
  test("N5 mock catalog, login and SeatMap at " + width + "px", async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    await page.goto("/");
    await checkViewport(page, page.getByRole("heading", { name: "NOW SHOWING", exact: true }));
    const movie = page.getByRole("region", { name: "Kết quả tìm phim" }).getByRole("link", { name: "Mặt Trời" });
    await movie.scrollIntoViewIfNeeded();
    await checkViewport(page, movie);
    await page.goto("/login");
    await checkViewport(page, page.getByLabel("Email", { exact: true }));
    await checkViewport(page, page.getByRole("button", { name: "Đăng nhập", exact: true }));
    const show = example("/showtimes", "get", 200).data.items[0];
    await page.goto("/showtimes/" + show.id + "/seats");
    const seat = page.getByRole("button", { name: "A2", exact: true });
    await checkViewport(page, seat);
    await seat.click();
    await expect(seat).toHaveAttribute("aria-pressed", "true");
    const hold = page.getByRole("button", { name: "Giữ ghế" });
    await expect(hold).toBeEnabled();
    await checkViewport(page, hold);
  });

  test("N5 mock account and operations navigation at " + width + "px", async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    await signIn(page, "admin");
    await checkViewport(page, page.getByLabel("Vai trò", { exact: true }));
    for (const [link, label] of [
      ["Reset nhân viên", "ID nhân viên"],
      ["Hồ sơ", "Họ tên"],
      ["Đổi mật khẩu", "Mật khẩu hiện tại"],
      ["Soát vé", "Mã vé"],
    ]) {
      if (width < 1024) await page.getByRole("button", { name: "Menu" }).press("Enter");
      const target = page.getByRole("link", { name: link, exact: true });
      await target.scrollIntoViewIfNeeded();
      await checkViewport(page, target);
      await target.press("Enter");
      await checkViewport(page, page.getByLabel(label, { exact: true }));
    }
  });
}

test("keyboard skip link moves focus past navigation into the login form", async ({ page }) => {
  await page.goto("/login");
  const email = page.getByLabel("Email", { exact: true });
  await expect(email).toBeVisible();
  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: "Đến nội dung chính" });
  await expect(skip).toBeFocused();
  await checkViewport(page, skip);
  await page.keyboard.press("Enter");
  await expect(page.getByRole("main")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(email).toBeFocused();
});

test("compact header keeps the brand and Menu on one row with fallback fonts", async ({ page }) => {
  await page.route("https://fonts.googleapis.com/**", route => route.abort());
  await page.goto("/login");
  await checkCompactHeader(page);
});

test("compact header fits wide fallback fonts without condensed system fonts", async ({ page }) => {
  await page.goto("/login");
  await page.addStyleTag({ content: ".cinema-bar .cinema-brand { font-family: Arial, sans-serif; }" });
  await checkCompactHeader(page);
});

async function checkCompactHeader(page) {
  const menu = page.getByRole("button", { name: "Menu", exact: true });
  const brand = page.locator(".cinema-brand");
  for (const width of [320, 360, 390, 768]) {
    await page.setViewportSize({ width, height: 640 });
    await checkViewport(page, brand);
    await checkViewport(page, menu);
    const logo = await brand.boundingBox();
    const toggle = await menu.boundingBox();
    expect(logo.x + logo.width).toBeLessThanOrEqual(toggle.x);
    expect(Math.abs(logo.y + logo.height / 2 - toggle.y - toggle.height / 2)).toBeLessThan(2);
    expect(toggle.height).toBeGreaterThanOrEqual(44);
    expect(await page.locator("header.cinema-header").evaluate(el => el.offsetHeight)).toBeLessThanOrEqual(64);
  }
}

test("mock login text, error messages and input borders have sufficient contrast", async ({ page }) => {
  await page.goto("/login");
  await checkLoginContrast(page);
});

test("dark login keeps input borders and validation readable after reload", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 850 });
  await page.goto("/login");
  await page.getByRole("button", { name: "Giao diện tối" }).click();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await checkLoginContrast(page);
});

async function checkLoginContrast(page) {
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(page.locator(".field-error").first()).toBeVisible();
  const ratios = {
    label: await contrast(page.locator("label").first(), page.locator(".panel").first()),
    error: await contrast(page.locator(".field-error").first(), page.locator(".panel").first()),
    button: await contrast(page.locator("main button").first()),
    link: await contrast(page.locator("header a").first(), page.locator("header")),
    border: await contrast(page.locator("input").first(), page.locator(".panel").first(), "borderTopColor"),
  };
  for (const [part, ratio] of Object.entries(ratios)) expect(ratio, part).toBeGreaterThanOrEqual(part === "border" ? 3 : 4.5);
}

function luminance(color) {
  const rgb = color.match(/[0-9.]+/g).slice(0, 3).map(Number).map(channel => {
    const n = channel / 255;
    return n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4;
  });
  return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
}

async function contrast(control, background = control, property = "color") {
  const fg = luminance(await control.evaluate((el, prop) => getComputedStyle(el)[prop], property));
  const bg = luminance(await background.evaluate(el => getComputedStyle(el).backgroundColor));
  return (Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05);
}

for (const theme of ["light", "dark"]) {
  test("showtime filter borders have sufficient contrast in " + theme + " mode", async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 850 });
    await page.addInitScript(value => localStorage.setItem("starlight-theme", value), theme);
    await respond(page, "**/api/v1/auth/refresh", "/auth/refresh", "post", 200);
    await respond(page, "**/api/v1/me", "/me", "get", 200, body => {
      body.data.role = "admin";
      body.data.cinemaId = null;
      return body;
    });
    await page.goto("/operations/showtimes");
    if (theme === "dark") await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    const filters = page.getByRole("form", { name: "Bộ lọc suất chiếu" });
    for (const label of ["Ngày chiếu", "Rạp", "Trạng thái"]) {
      const field = label === "Ngày chiếu"
        ? filters.getByLabel(label, { exact: true })
        : filters.getByRole("combobox", { name: label, exact: true });
      await expect(field).toBeVisible();
      await expect(field).toBeEnabled();
      await expect(field).toHaveCSS("border-top-style", "solid");
      expect(await contrast(field, field, "borderTopColor"), label).toBeGreaterThanOrEqual(3);
    }
  });
}

for (const role of ["guest", "customer", "staff", "manager", "admin"]) {
  test("role menu is compact, keyboard accessible and scoped for " + role, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 });
    if (role === "guest") {
      await respond(page, "**/api/v1/auth/refresh", "/auth/refresh", "post", 401);
      await page.goto("/login");
      await expect(page.getByLabel("Email", { exact: true })).toBeEnabled();
    } else {
      await signIn(page, role);
      await expect(page).not.toHaveURL(/\/login$/);
    }
    const menu = page.getByRole("button", { name: "Menu", exact: true });
    await expect(menu).toHaveAttribute("aria-expanded", "false");
    expect(await page.locator("header.cinema-header").evaluate(el => el.offsetHeight)).toBeLessThanOrEqual(64);
    await menu.press("Enter");
    await expect(menu).toHaveAttribute("aria-expanded", "true");
    const nav = page.getByRole("navigation", { name: "Điều hướng chính" });
    for (const [label, allowed] of [
      ["Người dùng", role === "admin"], ["Danh mục", role === "admin"], ["Đơn đặt vé", ["admin", "manager"].includes(role)],
      ["Soát vé", ["admin", "manager", "staff"].includes(role)], ["Vé của tôi", role === "customer"],
      ["Đăng ký", role === "guest"],
    ]) await expect(nav.getByRole("link", { name: label, exact: true })).toHaveCount(allowed ? 1 : 0);
    await page.keyboard.press("Tab");
    await expect(nav.getByRole("link").first()).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(menu).toBeFocused();
    await expect(nav).toBeHidden();
    await menu.press("Space");
    const target = nav.getByRole("link", { name: role === "guest" ? "Đăng ký" : "Hồ sơ", exact: true });
    await target.press("Enter");
    await expect(page).toHaveURL(role === "guest" ? /\/register$/ : /\/profile$/);
    await expect(menu).toHaveAttribute("aria-expanded", "false");
  });
}

test("workspace keeps one active route and closes the menu when resizing", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await signIn(page, "admin");
  const rail = page.getByRole("navigation", { name: "Nghiệp vụ rạp" });
  await expect(rail.locator('[aria-current="page"]')).toHaveText("Tạo nhân viên");
  await rail.getByRole("link", { name: "Soát vé" }).press("Enter");
  await expect(rail.locator('[aria-current="page"]')).toHaveText("Soát vé");
  const menu = page.getByRole("button", { name: "Menu" });
  await page.setViewportSize({ width: 768, height: 850 });
  await expect(rail).toBeHidden();
  await menu.click();
  await expect(page.locator('#cinema-links [aria-current="page"]')).toHaveText("Soát vé");
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(rail).toBeVisible();
  await expect(page.locator(".cinema-toggle")).toHaveAttribute("aria-expanded", "false");
  await page.setViewportSize({ width: 360, height: 640 });
  await expect(page.getByLabel("Mã vé", { exact: true })).toBeInViewport();
});

async function openStaff(page, url = "/operations/check-in", width = 360) {
  await page.setViewportSize({ width, height: 800 });
  await respond(page, "**/api/v1/auth/refresh", "/auth/refresh", "post", 200);
  await respond(page, "**/api/v1/me", "/me", "get", 200, body => {
    body.data.role = "staff";
    body.data.cinemaId = "00000000-0000-4000-8000-000000000003";
    return body;
  });
  await page.goto(url);
  await expect(page.getByRole("heading", { name: "Soát vé" })).toBeVisible();
}

for (const width of [360, 768]) {
  test("menu preserves the first outside submit at " + width, async ({ page }) => {
    await openStaff(page, undefined, width);
    const menu = page.getByRole("button", { name: "Menu" });
    await menu.click();
    await expect(menu).toHaveAttribute("aria-expanded", "true");
    await page.getByRole("button", { name: "Kiểm tra vé" }).click();
    await expect(menu).toHaveAttribute("aria-expanded", "false");
    await expect(page.getByLabel("Mã vé", { exact: true })).toBeFocused();
    await expect(page.locator(".field-error").first()).toBeVisible();
  });
}

test("menu focuses the destination after keyboard navigation", async ({ page }) => {
  await openStaff(page);
  await page.getByRole("button", { name: "Menu" }).press("Enter");
  await page.getByRole("link", { name: "Suất chiếu", exact: true }).press("Enter");
  await expect(page.getByRole("heading", { name: "Suất chiếu", exact: true })).toBeVisible();
  await expect(page.getByRole("main")).toBeFocused();
});

for (const url of ["/operations/check-in/", "/OPERATIONS/CHECK-IN"]) {
  test("workspace matches router at " + url, async ({ page }) => {
    await openStaff(page, url, 1280);
    await expect(page.getByRole("navigation", { name: "Nghiệp vụ rạp" })).toBeVisible();
    await expect(page.locator(".work-path span")).toHaveText("Soát vé");
    await expect(page.locator('.work-rail [aria-current="page"]')).toHaveText("Soát vé");
  });
}

test("menu transfers focus across breakpoints without stealing form focus", async ({ page }) => {
  await openStaff(page);
  const menu = page.getByRole("button", { name: "Menu" });
  await menu.press("Enter");
  const link = page.getByRole("link", { name: "Suất chiếu", exact: true });
  await link.focus();
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(page.locator('.work-rail a[href="/operations/showtimes"]')).toBeFocused();
  await page.setViewportSize({ width: 768, height: 800 });
  await expect(menu).toBeFocused();
  const input = page.getByLabel("Mã vé", { exact: true });
  await input.focus();
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(input).toBeFocused();
});

test("Admin selects an employee from the directory instead of typing an ID", async ({ page }) => {
  const employee = example("/admin/users", "get", 200).data.items[0];
  await respond(page, "**/api/v1/admin/users?*", "/admin/users", "get", 200, body => {
    body.data.items = [{ ...employee, role: "staff" }];
    return body;
  });
  await respond(page, "**/api/v1/admin/cinemas?*", "/admin/cinemas", "get", 200);
  await signIn(page, "admin");
  await page.getByRole("link", { name: "Reset nhân viên" }).click();
  await page.getByRole("link", { name: "Chọn nhân viên từ danh sách" }).click();
  await expect(page).toHaveURL(/\/admin\/users$/);
  await page.getByRole("button", { name: "Đặt mật khẩu", exact: true }).click();
  const panel = page.getByRole("region", { name: "Chỉnh sửa tài khoản" });
  await expect(panel).toContainText(employee.email);
  await expect(page.getByLabel("ID nhân viên")).toHaveCount(0);
  for (const width of [360, 768, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    await checkViewport(page, panel.getByLabel("Mật khẩu mới"));
  }
});

for (const width of [360, 768, 1280]) {
  test("decorative poster keeps an accessible movie link at " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    await respond(page, "**/api/v1/movies?*", "/movies", "get", 200, body => {
      body.data.items[0].posterUrl = "/n5-poster.svg";
      return body;
    });
    await page.route("**/n5-poster.svg", route => route.fulfill({
      contentType: "image/svg+xml",
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="160" height="230"/>',
    }));
    await page.goto("/");
    const image = page.locator('img[src="/n5-poster.svg"]');
    const card = page.getByRole("main").getByRole("listitem").filter({ has: image });
    const poster = card.locator("img");
    await expect(poster).toHaveAttribute("alt", "");
    const { id, title } = example("/movies", "get", 200).data.items[0];
    const link = card.getByRole("link", { name: title, exact: true });
    // Start from the search control below the carousel and quick booking form.
    const search = page.getByRole("button", { name: "Tìm phim", exact: true });
    await search.evaluate(button => button.scrollIntoView({ block: "start" }));
    await search.focus();
    await checkViewport(page, link);
    const initialScroll = await page.evaluate(() => window.scrollY);
    await page.keyboard.press("Tab");
    await expect(link).toBeFocused();
    await checkViewport(page, link);
    expect(await page.evaluate(() => window.scrollY)).toBe(initialScroll);
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL("/movies/" + id);
    await expect(page.getByRole("heading", { level: 1, name: title, exact: true })).toBeVisible();
  });
}
