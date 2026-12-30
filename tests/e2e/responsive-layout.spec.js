import { test, expect } from "@playwright/test";
import { example, openAccountMenu, openAdminPasswordReset, respond, signIn } from "./helpers.js";

const brandName = "STARLIGHT MOVIES UNDER THE STARS";

async function checkViewport(page, control) {
  await expect(control).toBeVisible();
  await expect(control).toBeInViewport({ ratio: 1 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
}

// Check each line of a link after pointer or keyboard navigation brings it into view.
async function checkReachableLink(page, link) {
  await checkViewport(page, link);
  expect(await link.evaluate(el => Array.from(el.getClientRects()).every(rect =>
    el.contains(document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2))
  ))).toBe(true);
}

for (const width of [360, 768, 1280]) {
  test(`English dictionary failure keeps the header usable and can be retried at ${width}px`, async ({ page }) => {
    const dictionary = /\/i18n-en(?:-[^/]+)?\.js(?:\?.*)?$/;
    await page.route(dictionary, route => route.abort(), { times: 1 });
    await page.setViewportSize({ width, height: 850 });
    await page.goto("/login");

    const header = page.getByRole("banner");
    const language = header.getByRole("combobox", { name: "Ngôn ngữ" });
    const theme = header.getByRole("button", { name: "Giao diện tối" });
    const alert = page.getByRole("alert").filter({ hasText: "Chưa tải được tiếng Anh. Vui lòng thử lại." });
    await expect(page.getByRole("button", { name: "Đăng nhập", exact: true })).toBeEnabled();
    const initialHeader = await header.boundingBox();

    await language.selectOption("en");
    await expect(alert).toBeVisible();
    await expect(header.getByRole("alert")).toHaveCount(0);
    await expect(language).toHaveValue("vi");
    await expect(page.locator("html")).toHaveAttribute("lang", "vi");
    expect(await header.boundingBox()).toEqual(initialHeader);
    for (const control of [language, theme, alert]) await checkViewport(page, control);

    await language.selectOption("en");
    await expect(header.getByRole("combobox", { name: "Language" })).toHaveValue("en");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(alert).toHaveCount(0);
  });

  test("mock catalog, login and SeatMap at " + width + "px", async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    await page.goto("/");
    const brand = page.getByRole("banner").locator(".cinema-brand");
    await expect(brand).toHaveAccessibleName(brandName);
    await expect(brand.getByText("✦", { exact: true })).toHaveAttribute("aria-hidden", "true");
    const movie = page.getByRole("region", { name: "Kết quả tìm phim" }).getByRole("link", { name: "Mặt Trời", exact: true });
    await expect(movie).toHaveAccessibleName("Mặt Trời");
    await movie.scrollIntoViewIfNeeded();
    await checkReachableLink(page, movie);
    await page.goto("/login");
    await checkViewport(page, page.getByLabel("Email", { exact: true }));
    await checkViewport(page, page.getByRole("button", { name: "Đăng nhập", exact: true }));
    const show = example("/showtimes", "get", 200).data.items[0];
    await page.goto("/showtimes/" + show.id + "/seats");
    const seat = page.getByRole("button", { name: "A2", exact: true });
    await checkViewport(page, seat);
    await seat.click();
    await expect(seat).toHaveAttribute("aria-pressed", "true");
    const hold = page.getByRole("button", { name: "Tiếp tục →", exact: true });
    await hold.scrollIntoViewIfNeeded();
    await expect(hold).toBeEnabled();
    await checkViewport(page, hold);
  });

  test("mock account and operations navigation at " + width + "px", async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    await signIn(page, "admin");
    await checkViewport(page, page.getByLabel("Ngày chiếu", { exact: true }));
    for (const [link, label] of [
      ["Hồ sơ", "Họ và tên"],
      ["Đổi mật khẩu", "Mật khẩu hiện tại"],
      ["Soát vé", "Mã vé"],
    ]) {
      const operational = link === "Soát vé";
      if (operational && width < 1024) await page.getByRole("button", { name: "Menu", exact: true }).press("Enter");
      if (operational && width >= 1024) await page.getByRole("link", { name: brandName, exact: true }).click();
      const scope = operational ? page : await openAccountMenu(page);
      const target = scope.getByRole("link", { name: link, exact: true });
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
  await expect(email).toBeEnabled();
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
  await respond(page, "**/api/v1/auth/refresh", "/auth/refresh", "post", 401);
  await page.goto("/login");
  await checkCompactHeader(page);
});

test("compact header fits wide fallback fonts without condensed system fonts", async ({ page }) => {
  await respond(page, "**/api/v1/auth/refresh", "/auth/refresh", "post", 200);
  await respond(page, "**/api/v1/me", "/me", "get", 200);
  await page.goto("/login");
  await expect(page.getByRole("button", { name: "Menu tài khoản" })).toBeVisible();
  await page.addStyleTag({ content: ".cinema-brand :is(.logo-wordmark, .logo-sub) { font-family: Arial, sans-serif; }" });
  await checkCompactHeader(page);
});

async function checkCompactHeader(page) {
  await expect(page.getByRole("button", { name: "Đăng nhập", exact: true })).toBeEnabled();
  const menu = page.getByRole("button", { name: "Menu", exact: true });
  const language = page.getByRole("combobox", { name: "Ngôn ngữ" });
  const theme = page.getByRole("button", { name: "Giao diện tối" });
  const brand = page.locator(".cinema-brand");
  for (const width of [320, 360, 390, 768]) {
    await page.setViewportSize({ width, height: 640 });
    const bounds = [];
    const avatar = page.getByRole("button", { name: "Menu tài khoản" });
    const controls = [brand, language, theme, ...(await avatar.isVisible() ? [avatar] : []), menu];
    for (const control of controls) {
      await checkViewport(page, control);
      bounds.push(await control.boundingBox());
    }
    for (const [index, current] of bounds.slice(1).entries()) {
      const previous = bounds[index];
      expect(previous.x + previous.width).toBeLessThanOrEqual(current.x);
      expect(Math.abs(previous.y + previous.height / 2 - current.y - current.height / 2)).toBeLessThan(2);
    }
    expect(bounds.at(-1).height).toBeGreaterThanOrEqual(44);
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
  const submit = page.getByRole("button", { name: "Đăng nhập", exact: true });
  const password = page.getByLabel("Mật khẩu", { exact: true });
  const passwordToggle = page.getByRole("button", { name: "Hiện mật khẩu", exact: true });
  await submit.click();
  await expect(page.locator(".field-error").first()).toBeVisible();
  const ratios = {
    label: await contrast(page.locator("label").first(), page.locator(".panel").first()),
    error: await contrast(page.locator(".field-error").first(), page.locator(".panel").first()),
    button: await contrast(submit),
    passwordToggle: await contrast(passwordToggle, password),
    link: await contrast(page.locator("header a").first(), page.locator("header")),
    border: await contrast(page.locator("input").first(), page.locator(".panel").first(), "borderTopColor"),
  };
  for (const [part, ratio] of Object.entries(ratios)) {
    expect(ratio, part).toBeGreaterThanOrEqual(part === "border" || part === "passwordToggle" ? 3 : 4.5);
  }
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
    if (["staff", "manager", "admin"].includes(role)) {
      const expected = ["Suất chiếu", "Soát vé"];
      if (role !== "staff") expected.push("Đơn đặt vé", "Báo cáo");
      if (role === "admin") expected.push("Danh mục", "Bình luận", "Người dùng");
      await expect(nav.getByRole("link")).toHaveText(expected);
    }
    const auth = page.locator("#cinema-auth-links");
    if (role === "guest") {
      await expect(nav.getByRole("link")).toHaveText(["Trang chủ", "Lịch chiếu", "Rạp chiếu", "Đặt vé", "Tra cứu vé"]);
      await expect(auth.getByRole("link")).toHaveText(["Đăng nhập", "Đăng ký"]);
      const navBoxes = await Promise.all((await nav.getByRole("link").all()).map(link => link.boundingBox()));
      const [login, register] = await Promise.all((await auth.getByRole("link").all()).map(link => link.boundingBox()));
      for (const [index, current] of navBoxes.slice(1).entries()) {
        expect(current.x).toBe(navBoxes[0].x);
        expect(navBoxes[index].y + navBoxes[index].height).toBeLessThanOrEqual(current.y);
      }
      expect(navBoxes.at(-1).y + navBoxes.at(-1).height).toBeLessThan(login.y);
      expect(login.y).toBe(register.y);
      expect(login.x + login.width).toBeLessThan(register.x);
    }
    for (const [label, allowed] of [
      ["Người dùng", role === "admin"], ["Danh mục", role === "admin"], ["Bình luận", role === "admin"], ["Đơn đặt vé", ["admin", "manager"].includes(role)],
      ["Soát vé", ["admin", "manager", "staff"].includes(role)], ["Vé của tôi", false],
    ]) await expect(nav.getByRole("link", { name: label, exact: true })).toHaveCount(allowed ? 1 : 0);
    await page.keyboard.press("Tab");
    await expect(nav.getByRole("link").first()).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(menu).toBeFocused();
    await expect(nav).toBeHidden();
    await menu.press("Space");
    const target = role === "guest" ? auth.getByRole("link", { name: "Đăng ký", exact: true })
      : (await openAccountMenu(page)).getByRole("link", { name: "Hồ sơ", exact: true });
    await target.press("Enter");
    await expect(page).toHaveURL(role === "guest" ? /\/register$/ : /\/profile$/);
    await expect(menu).toHaveAttribute("aria-expanded", "false");
  });
}

test("mobile avatar opens the account menu independently of navigation", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await respond(page, "**/api/v1/me", "/me", "get", 200);
  await signIn(page, "customer");
  const avatar = page.getByRole("button", { name: "Menu tài khoản", exact: true });
  const menu = page.getByRole("button", { name: "Menu", exact: true });
  const accountLinks = page.locator("#cinema-account-links");
  await checkViewport(page, avatar);
  await expect(avatar.locator(".cinema-avatar")).toBeVisible();
  const theme = await page.getByRole("button", { name: "Giao diện tối" }).boundingBox();
  const avatarBox = await avatar.boundingBox();
  const menuBox = await menu.boundingBox();
  expect(theme.x + theme.width).toBeLessThanOrEqual(avatarBox.x);
  expect(avatarBox.x + avatarBox.width).toBeLessThanOrEqual(menuBox.x);
  expect(avatarBox.y).toBe(menuBox.y);
  await menu.press("Enter");
  const navigation = page.getByRole("navigation", { name: "Điều hướng chính" });
  await expect(navigation.getByRole("link", { name: /^(Hồ sơ|Đổi mật khẩu|Vé của tôi)$/ })).toHaveCount(0);
  await expect(navigation.getByRole("button", { name: "Đăng xuất", exact: true })).toHaveCount(0);
  await avatar.press("Enter");
  await expect(menu).toHaveAttribute("aria-expanded", "false");
  await expect(avatar).toHaveAttribute("aria-expanded", "true");
  await expect(accountLinks.getByRole("link")).toHaveText(["Hồ sơ", "Vé của tôi", "Đổi mật khẩu"]);
  await expect(accountLinks.getByRole("button", { name: "Đăng xuất", exact: true })).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(accountLinks.getByRole("link", { name: "Hồ sơ" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(avatar).toBeFocused();
  await expect(accountLinks).toBeHidden();
  await avatar.press("Enter");
  await accountLinks.getByRole("link", { name: "Vé của tôi" }).click();
  await page.waitForURL("**/me/bookings");
  await expect(page.getByRole("heading", { name: "Vé của tôi", exact: true })).toBeVisible();
  await expect(accountLinks).toBeHidden();
});

test("desktop My tickets is in the avatar menu and filters booking status", async ({ page }) => {
  await page.setViewportSize({ width: 1536, height: 850 });
  await respond(page, "**/api/v1/me", "/me", "get", 200);
  await respond(page, "**/api/v1/auth/refresh", "/auth/refresh", "post", 200);
  await signIn(page, "customer");

  const nav = page.getByRole("navigation", { name: "Điều hướng chính" });
  await expect(nav.getByRole("link", { name: "Vé của tôi", exact: true })).toHaveCount(0);
  const menu = await openAccountMenu(page);
  await menu.getByRole("link", { name: "Vé của tôi", exact: true }).click();
  await expect(menu).toBeHidden();

  const item = example("/me/bookings", "get", 200).data.items[0];
  const row = page.getByRole("listitem").filter({ has: page.getByRole("heading", { name: item.movieTitle }) });
  await expect(row).toContainText(item.cinemaName);
  await expect(row).toContainText(item.seatLabels[0]);
  await expect(row).toContainText("Đã xác nhận");

  const status = page.getByRole("combobox", { name: "Trạng thái đơn", exact: true });
  await status.selectOption("pending_payment");
  await expect(row).toBeVisible();
  await page.getByRole("button", { name: "Lọc đơn" }).click();
  await expect(page).toHaveURL(/status=pending_payment/);
  await expect(page.getByText("Không có đơn phù hợp.")).toBeVisible();
  await page.reload();
  await expect(status).toHaveValue("pending_payment");
  await expect(page.getByText("Không có đơn phù hợp.")).toBeVisible();

  await status.selectOption("confirmed");
  await page.getByRole("button", { name: "Lọc đơn" }).click();
  await row.getByRole("link", { name: "Xem chi tiết" }).click();
  await expect(page).toHaveURL(new RegExp("/me/bookings/" + item.id + "$"));
});

for (const signedIn of [false, true]) {
  test("desktop header reflows at large text for " + (signedIn ? "customers" : "guests"), async ({ page }) => {
    await respond(page, "**/api/v1/auth/refresh", "/auth/refresh", "post", signedIn ? 200 : 401);
    if (signedIn) await respond(page, "**/api/v1/me", "/me", "get", 200);
    await page.goto("/login");
    const header = page.getByRole("banner");
    const avatar = header.locator(".cinema-account-toggle");
    const register = header.getByRole("link", { name: "Đăng ký", exact: true });
    await expect(signedIn ? avatar : register).toBeVisible();
    const language = header.getByRole("combobox");
    const nav = header.getByRole("navigation");
    for (const lang of ["vi", "en"]) {
      await language.selectOption(lang);
      await expect(page.locator("html")).toHaveAttribute("lang", lang);
      for (const width of [1024, 1280, 1536]) {
        await page.setViewportSize({ width, height: 850 });
        for (const percent of [125, 150, 200]) {
          await page.evaluate(size => { document.documentElement.style.fontSize = size + "%"; }, percent);
          await expect(nav.getByRole("link")).toHaveCount(5);
          const controls = header.locator("a:visible, button:visible, select:visible");
          const bounds = await controls.evaluateAll(elements => elements.map(el => {
            const { left, right, top, bottom } = el.getBoundingClientRect();
            return { left, right, top, bottom, label: el.getAttribute("aria-label") || el.textContent };
          }));
          for (const [index, box] of bounds.entries()) {
            expect(box.left, box.label).toBeGreaterThanOrEqual(0);
            expect(box.right, box.label).toBeLessThanOrEqual(width);
            expect(box.bottom, box.label).toBeLessThanOrEqual(850);
            for (const other of bounds.slice(index + 1)) {
              expect(box.right <= other.left || other.right <= box.left ||
                box.bottom <= other.top || other.bottom <= box.top, box.label + " / " + other.label).toBe(true);
            }
          }
          expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        }
      }
    }
    await page.setViewportSize({ width: 1280, height: 850 });
    await language.focus();
    await page.keyboard.press("Tab");
    await expect(header.locator(".theme-toggle-btn")).toBeFocused();
    await page.keyboard.press("Tab");
    if (signedIn) {
      await expect(avatar).toBeFocused();
      await page.keyboard.press("Enter");
      await checkViewport(page, header.locator("#cinema-account-links"));
      await page.keyboard.press("Escape");
      await expect(avatar).toBeFocused();
    } else {
      await expect(nav.getByRole("link").first()).toBeFocused();
      await nav.getByRole("link").last().focus();
      await page.keyboard.press("Tab");
      await expect(header.locator('a[href="/login"]')).toBeFocused();
      await page.keyboard.press("Tab");
      await expect(header.locator('a[href="/register"]')).toBeFocused();
    }
    expect(await page.evaluate(() => scrollX)).toBe(0);
  });
}

test("desktop guest header separates centered navigation and right-aligned actions", async ({ page }) => {
  await page.setViewportSize({ width: 1536, height: 850 });
  await respond(page, "**/api/v1/auth/refresh", "/auth/refresh", "post", 401);
  await page.goto("/");
  const header = page.getByRole("banner");
  const nav = header.getByRole("navigation", { name: "Điều hướng chính" });
  await expect(nav.getByRole("link")).toHaveText(["Trang chủ", "Lịch chiếu", "Rạp chiếu", "Đặt vé", "Tra cứu vé"]);
  const controls = [
    header.getByRole("link", { name: brandName, exact: true }),
    nav.getByRole("link", { name: "Trang chủ", exact: true }),
    nav.getByRole("link", { name: "Tra cứu vé", exact: true }),
    header.getByRole("combobox", { name: "Ngôn ngữ" }),
    header.getByRole("button", { name: "Giao diện tối" }),
    header.getByRole("link", { name: "Đăng nhập", exact: true }),
    header.getByRole("link", { name: "Đăng ký", exact: true }),
  ];
  await expect(controls.at(-1)).toBeVisible();
  for (const width of [1536, 1280, 1024]) {
    await page.setViewportSize({ width, height: 850 });
    const boxes = await Promise.all(controls.map(control => control.boundingBox()));
    for (const [index, next] of boxes.slice(1).entries()) {
      const previous = boxes[index];
      expect(previous.x + previous.width).toBeLessThanOrEqual(next.x);
      expect(Math.abs(previous.y + previous.height / 2 - next.y - next.height / 2)).toBeLessThan(2);
    }
  }
});

for (const role of ["customer", "admin", "manager", "staff"]) {
  test(`profile follows the account layout for ${role}`, async ({ page }) => {
    await respond(page, "**/api/v1/me", "/me", "get", 200, body => {
      body.data.role = role;
      return body;
    });
    await signIn(page, role);
    await expect(page).not.toHaveURL(/\/login$/);
    await (await openAccountMenu(page)).getByRole("link", { name: "Hồ sơ", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Hồ sơ cá nhân" })).toBeVisible();
    const email = page.getByLabel("Email", { exact: true });
    await expect(email).not.toHaveValue("");
    await expect(email).toHaveJSProperty("readOnly", true);
    for (const width of [360, 768, 1280]) {
      await page.setViewportSize({ width, height: 950 });
      await checkViewport(page, page.getByRole("button", { name: "Chọn ảnh" }));
      await checkViewport(page, page.getByRole("button", { name: "Lưu thay đổi" }));
    }
    if (role === "admin") {
      await expect(page.getByText(/Ảnh tạm thời sẽ mất khi tải lại trang/)).toBeVisible();
      await respond(page, "**/api/v1/me", "/me", "put", 200, body => {
        body.data.role = role;
        return body;
      });
      const image = {
        name: "avatar.png",
        mimeType: "image/png",
        buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jv7kAAAAASUVORK5CYII=", "base64"),
      };
      const input = page.locator('input[type="file"]');
      await input.setInputFiles(image);
      await expect(page.locator(".profile-avatar-pane .has-avatar")).toBeVisible();
      const save = page.waitForRequest(request => request.url().endsWith("/api/v1/me") && request.method() === "PUT");
      await page.getByRole("button", { name: "Lưu thay đổi" }).click();
      expect(Object.keys((await save).postDataJSON()).sort()).toEqual(["fullName", "phone"]);
      await expect(page.getByRole("status")).toHaveText("Đã lưu hồ sơ.");
      await expect(page.locator(".cinema-account .has-avatar")).toBeVisible();
      await page.getByRole("button", { name: "Xóa ảnh" }).click();
      await page.getByRole("button", { name: "Lưu thay đổi" }).click();
      await expect(page.locator(".cinema-account .has-avatar")).toHaveCount(0);
      await input.setInputFiles(image);
      await expect(page.locator(".profile-avatar-pane .has-avatar")).toBeVisible();
      await page.getByRole("button", { name: "Lưu thay đổi" }).click();
      await expect(page.locator(".cinema-account .has-avatar")).toBeVisible();
      await respond(page, "**/api/v1/auth/refresh", "/auth/refresh", "post", 200);
      await page.reload();
      await expect(page.getByRole("heading", { name: "Hồ sơ cá nhân" })).toBeVisible();
      await expect(page.locator(".cinema-account .has-avatar")).toHaveCount(0);
    }
  });
}

test("desktop Admin lands on the showtimes list and can open the account menu", async ({ page }) => {
  await page.setViewportSize({ width: 1536, height: 850 });
  await signIn(page, "admin");
  await expect(page).toHaveURL(/\/operations\/showtimes$/);
  await expect(page.getByRole("heading", { name: "Suất chiếu", exact: true })).toBeVisible();
  await expect(page.getByRole("table")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Tạo suất nháp", exact: true })).toHaveCount(0);
  await respond(page, "**/api/v1/auth/refresh", "/auth/refresh", "post", 200);
  await respond(page, "**/api/v1/me", "/me", "get", 200, body => {
    body.data.role = "admin";
    body.data.fullName = "Quản trị viên Starlight";
    return body;
  });
  await page.goto("/");

  const avatar = page.getByRole("button", { name: "Menu tài khoản", exact: true });
  await expect(avatar).toContainText("Quản trị viên Starlight");
  await expect(avatar.locator(".cinema-account-name")).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Điều hướng chính" })
    .getByRole("button", { name: "Đăng xuất" })).toHaveCount(0);
  for (const width of [1536, 1280, 1024]) {
    await page.setViewportSize({ width, height: 850 });
    await checkViewport(page, avatar.locator(".cinema-avatar"));
  }
  await avatar.press("Enter");
  const menu = page.locator("#cinema-account-links");
  await expect(menu.getByRole("link")).toHaveText(["Hồ sơ", "Đổi mật khẩu"]);
  await expect(menu.getByRole("button", { name: "Đăng xuất" })).toBeVisible();
  await avatar.press("Escape");
  await expect(avatar).toBeFocused();
  await expect(menu).toBeHidden();
});

for (const role of ["guest", "customer", "staff", "manager", "admin"]) {
  test(`${role} navigation and landing page fit mobile, tablet and desktop`, async ({ page }) => {
    if (role === "guest") {
      await respond(page, "**/api/v1/auth/refresh", "/auth/refresh", "post", 401);
      await page.goto("/login");
    } else await signIn(page, role);
    const header = page.getByRole("banner");
    const menu = header.getByRole("button", { name: "Menu", exact: true });
    const nav = header.getByRole("navigation", { name: "Điều hướng chính" });
    const landingControl = role === "guest" ? page.getByLabel("Email", { exact: true })
      : role === "customer" ? page.getByRole("heading", { name: "Phim tại rạp" })
      : role === "admin" ? page.getByLabel("Ngày chiếu", { exact: true })
      : page.getByLabel("Mã vé", { exact: true });
    for (const width of [360, 768, 1280]) {
      await page.setViewportSize({ width, height: 950 });
      await landingControl.scrollIntoViewIfNeeded();
      await checkViewport(page, landingControl);
      await checkViewport(page, header.getByRole("combobox", { name: "Ngôn ngữ" }));
      if (width < 1024) {
        await checkViewport(page, menu);
        await menu.press("Enter");
        await expect(nav).toBeVisible();
        await page.keyboard.press("Escape");
        await expect(menu).toBeFocused();
      } else if (role === "admin") {
        await expect(page.getByRole("navigation", { name: "Nghiệp vụ rạp" })).toBeVisible();
      } else {
        await expect(nav.getByRole("link").first()).toBeVisible();
      }
    }
  });
}

for (const role of ["staff", "manager", "admin", "customer"]) {
  test(`desktop header exposes the operations entry for ${role} only when authorized`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 850 });
    await signIn(page, role);
    await expect(page).not.toHaveURL(/\/login$/);
    const header = page.getByRole("banner");
    const operations = header.getByRole("link", { name: "Vận hành", exact: true });
    if (role === "customer") {
      await expect(operations).toHaveCount(0);
      return;
    }
    if (role === "admin") {
      await expect(page).toHaveURL(/\/operations\/showtimes$/);
      await expect(operations).toBeHidden();
      await expect(page.locator('.work-rail [aria-current="page"]')).toHaveText("Suất chiếu");
      return;
    }
    await checkViewport(page, operations);
    await expect(operations).toHaveCSS("border-top-width", "0px");
    const controls = [
      operations,
      header.getByRole("combobox", { name: "Ngôn ngữ" }),
      header.getByRole("button", { name: "Giao diện tối" }),
      header.getByRole("button", { name: "Menu tài khoản" }),
    ];
    const bounds = await Promise.all(controls.map(control => control.boundingBox()));
    for (const [index, next] of bounds.slice(1).entries()) {
      expect(bounds[index].x + bounds[index].width).toBeLessThanOrEqual(next.x);
    }
    await operations.hover();
    await expect(operations).toHaveCSS("background-color", "rgba(255, 255, 255, 0.08)");
    await operations.click();
    await expect(page).toHaveURL(/\/operations\/showtimes$/);
    await page.mouse.move(0, 0);
    await expect(operations).toHaveAttribute("aria-current", "page");
    await expect(operations).toHaveCSS("box-shadow", /inset/);
    await expect(page.getByRole("navigation", { name: "Nghiệp vụ rạp" })).toBeVisible();
  });
}

test("workspace keeps one active route and closes the menu when resizing", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await signIn(page, "admin");
  const rail = page.getByRole("navigation", { name: "Nghiệp vụ rạp" });
  await expect(rail.locator('[aria-current="page"]')).toHaveText("Suất chiếu");
  await rail.getByRole("link", { name: "Soát vé" }).press("Enter");
  await expect(rail.locator('[aria-current="page"]')).toHaveText("Soát vé");
  const menu = page.getByRole("button", { name: "Menu", exact: true });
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
  await expect(page.getByRole("heading", { name: "Soát vé", exact: true })).toBeVisible();
}

for (const width of [360, 768]) {
  test("menu preserves the first outside submit at " + width, async ({ page }) => {
    await openStaff(page, undefined, width);
    const menu = page.getByRole("button", { name: "Menu", exact: true });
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
  await page.getByRole("button", { name: "Menu", exact: true }).press("Enter");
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
  const menu = page.getByRole("button", { name: "Menu", exact: true });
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
  await expect(page).toHaveURL(/\/operations\/showtimes$/);
  await openAdminPasswordReset(page);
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

const longTitle = "Harry Potter và Hòn Đá Phù Thủy";

async function openCatalogWithLongTitle(page) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await respond(page, "**/api/v1/movies?*", "/movies", "get", 200, body => {
    const first = body.data.items[0];
    body.data.items = [
      { ...first, title: longTitle, ageRating: "T13", durationMinutes: 120 },
      { ...first, id: "00000000-0000-4000-8000-000000000015", title: "Titanic" },
    ];
    body.data.pagination.total = 2;
    return body;
  });
  await page.goto("/");
  const hero = page.getByRole("region", { name: "Phim nổi bật đang chiếu" });
  await expect(hero.getByRole("heading", { name: longTitle })).toBeVisible();
  return hero;
}

for (const { width, shortHeight, minHeight, titleSize } of [
  { width: 1280, shortHeight: 500, minHeight: 520, titleSize: 74.24 },
  { width: 768, shortHeight: 400, minHeight: 440, titleSize: 44.544 },
  { width: 360, shortHeight: 320, minHeight: 350, titleSize: 30.6 },
]) {
  test(`NOW SHOWING keeps its minimum height and title size at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    const hero = await openCatalogWithLongTitle(page);
    const title = hero.getByRole("heading", { name: longTitle });
    for (const height of [850, shortHeight]) {
      await test.step(`${width}×${height}`, async () => {
        await page.setViewportSize({ width, height });
        await expect(hero).toHaveCSS("min-height", `${minHeight}px`);
        expect((await hero.boundingBox()).height).toBeGreaterThanOrEqual(minHeight);
        expect(await title.evaluate(el => parseFloat(getComputedStyle(el).fontSize))).toBeCloseTo(titleSize, 1);
        const action = hero.getByRole("link", { name: "Chi tiết phim", exact: true });
        await action.scrollIntoViewIfNeeded();
        await checkReachableLink(page, action);
      });
    }
  });
}

for (const width of [360, 560, 561, 699, 700, 768, 1280]) {
  test("catalog keeps banner actions and first result in reach at " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    const hero = await openCatalogWithLongTitle(page);
    for (const name of ["Đặt vé ngay →", "Chi tiết phim"]) {
      const action = hero.getByRole("link", { name, exact: true });
      await action.scrollIntoViewIfNeeded();
      await checkReachableLink(page, action);
      expect((await action.boundingBox()).height).toBeGreaterThanOrEqual(44);
    }
    const results = page.getByRole("region", { name: "Kết quả tìm phim" });
    const link = results.getByRole("link", { name: longTitle, exact: true });
    const genre = page.getByRole("combobox", { name: "Thể loại phim" });
    await expect(genre).toBeEnabled();
    for (const height of [850, 960, 961]) {
      await page.setViewportSize({ width, height });
      await link.scrollIntoViewIfNeeded();
      await checkReachableLink(page, link);
      await genre.focus();
      await page.keyboard.press("Tab");
      await expect(link).toBeFocused();
      await expect(link).toHaveCSS("outline-style", "solid");
      await checkReachableLink(page, link);
    }
  });
}

test("enlarged mobile text fits inside each slide without shifting the catalog", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 850 });
  const hero = await openCatalogWithLongTitle(page);
  const initialHeight = (await hero.boundingBox()).height;
  const heading = hero.getByRole("heading", { name: longTitle });
  const catalog = page.getByRole("heading", { name: "Phim tại rạp" });
  for (const percent of [125, 150, 200]) {
    await page.evaluate(size => { document.documentElement.style.fontSize = size + "%"; }, percent);
    await expect(heading).toBeVisible();
    if (percent === 200) expect((await hero.boundingBox()).height).toBeGreaterThan(initialHeight);
    expect(await heading.evaluate(el => el.clientHeight > parseFloat(getComputedStyle(el).lineHeight))).toBe(true);
    const slide = hero.getByRole("article");
    for (const control of [slide.getByText("T13"), slide.getByText("120 phút"), heading,
      slide.getByRole("link", { name: "Đặt vé ngay →" }), slide.getByRole("link", { name: "Chi tiết phim" })]) {
      await expect(control).toBeVisible();
      expect(await control.evaluate(el => {
        const frame = el.closest("article").getBoundingClientRect();
        const box = el.getBoundingClientRect();
        return box.top >= frame.top && box.bottom <= frame.bottom &&
          box.left >= frame.left && box.right <= frame.right &&
          el.scrollHeight <= el.clientHeight + 1 && el.scrollWidth <= el.clientWidth + 1;
      })).toBe(true);
    }
    const top = () => catalog.evaluate(el => el.getBoundingClientRect().top + scrollY);
    const before = await top();
    await hero.getByRole("button", { name: "Phim tiếp theo" }).click();
    await expect(hero.getByRole("heading", { name: "Titanic" })).toBeVisible();
    expect(await top()).toBeCloseTo(before, 0);
    await hero.getByRole("button", { name: "Phim trước" }).click();
  }
});

for (const [width, percent] of [[360, 125], [360, 150], [360, 200], [640, 200]]) {
  test(`mobile carousel keeps its layout across poster states at ${width}px and ${percent}% text`, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    const failedPoster = "/carousel-failed.svg";
    const validPoster = "/carousel-valid.svg";
    const finishFailed = Promise.withResolvers();
    const finishValid = Promise.withResolvers();
    await page.route("**" + failedPoster, async route => {
      await finishFailed.promise;
      await route.fulfill({ status: 404 });
    });
    await page.route("**" + validPoster, async route => {
      await finishValid.promise;
      await route.fulfill({
        contentType: "image/svg+xml",
        body: '<svg xmlns="http://www.w3.org/2000/svg" width="160" height="230"/>',
      });
    });
    await respond(page, "**/api/v1/movies?*", "/movies", "get", 200, body => {
      const first = body.data.items[0];
      body.data.items = [
        { ...first, title: longTitle, posterUrl: failedPoster },
        { ...first, id: "00000000-0000-4000-8000-000000000015", title: "Titanic", posterUrl: validPoster },
        { ...first, id: "00000000-0000-4000-8000-000000000016", title: "Không có poster", posterUrl: null },
      ];
      body.data.pagination.total = 3;
      return body;
    });

    try {
      await page.goto("/", { waitUntil: "domcontentloaded" });
      const hero = page.getByRole("region", { name: "Phim nổi bật đang chiếu" });
      const activeSlide = hero.getByRole("article");
      const activePoster = activeSlide.locator("img.banner-poster-img");
      const fallback = activeSlide.locator(".banner-art-fallback");
      await expect(hero.getByRole("heading", { name: longTitle })).toBeVisible();
      await page.evaluate(size => { document.documentElement.style.fontSize = size + "%"; }, percent);
      const layout = () => hero.evaluate(el => ({
        heroHeight: el.getBoundingClientRect().height,
        catalogTop: document.getElementById("movies").getBoundingClientRect().top + scrollY,
      }));

      await expect(activePoster).toHaveJSProperty("complete", false);
      await expect(hero.locator("img.banner-poster-img")).toHaveCount(1);
      const before = await layout();
      finishFailed.resolve();
      await expect(fallback).toBeVisible();
      expect(await layout(), "after the visible poster fails").toEqual(before);

      const next = hero.getByRole("button", { name: "Phim tiếp theo" });
      await next.click();
      await expect(activeSlide.getByRole("heading", { name: "Titanic" })).toBeVisible();
      await expect(activePoster).toHaveJSProperty("complete", false);
      expect(await layout(), "while the next poster is loading").toEqual(before);
      finishValid.resolve();
      await expect(activePoster).toHaveJSProperty("naturalWidth", 160);
      expect(await layout(), "after the next poster decodes").toEqual(before);

      await next.click();
      await expect(activeSlide.getByRole("heading", { name: "Không có poster" })).toBeVisible();
      await expect(fallback).toBeVisible();
      await expect(activePoster).toHaveCount(0);
      expect(await layout(), "on the slide without a poster URL").toEqual(before);
    } finally {
      finishFailed.resolve();
      finishValid.resolve();
    }
  });
}

for (const width of [360, 768, 1280]) {
  test("decorative poster keeps an accessible movie link at " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    await respond(page, "**/api/v1/movies?*", "/movies", "get", 200, body => {
      body.data.items[0].posterUrl = "/test-poster.svg";
      return body;
    });
    await page.route("**/test-poster.svg", route => route.fulfill({
      contentType: "image/svg+xml",
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="160" height="230"/>',
    }));
    await page.goto("/");
    const image = page.locator('img[src="/test-poster.svg"]');
    const card = page.getByRole("main").getByRole("listitem").filter({ has: image });
    const poster = card.locator("img");
    await expect(poster).toHaveAttribute("alt", "");
    const { id, title } = example("/movies", "get", 200).data.items[0];
    const link = card.getByRole("link", { name: title, exact: true });
    await expect(link).toHaveAccessibleName(title);
    await expect(card.getByRole("img")).toHaveCount(0);
    await link.scrollIntoViewIfNeeded();
    await checkReachableLink(page, link);
    // The title is the first keyboard stop after the catalog filters.
    const genre = page.getByRole("combobox", { name: "Thể loại phim" });
    await expect(genre).toBeEnabled();
    await genre.focus();
    await page.keyboard.press("Tab");
    await expect(link).toBeFocused();
    await expect(page.locator(":focus-visible")).toContainText(title);
    await checkReachableLink(page, link);
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL("/movies/" + id);
    await expect(page.getByRole("heading", { level: 1, name: title, exact: true })).toBeVisible();
  });
}
