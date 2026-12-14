import { test, expect } from "@playwright/test";
import { example, signIn } from "./helpers.js";

async function checkViewport(page, control) {
  await expect(control).toBeVisible();
  await expect(control).toBeInViewport({ ratio: 1 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
}

for (const width of [360, 768, 1280]) {
  test("N5 mock catalog, login and SeatMap at " + width + "px", async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    await page.goto("/");
    await checkViewport(page, page.getByRole("main").getByRole("link", { name: "Mặt Trời" }));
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
      const target = page.getByRole("link", { name: link, exact: true });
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

test("mock login text, error messages and input borders have sufficient contrast", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(page.locator(".field-error").first()).toBeVisible();
  const ratios = await page.evaluate(() => {
    function luminance(color) {
      const rgb = color.match(/[0-9.]+/g).slice(0, 3).map(Number).map(channel => {
        const n = channel / 255;
        return n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4;
      });
      return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
    }
    function contrast(selector, background, property = "color") {
      const fg = luminance(getComputedStyle(document.querySelector(selector))[property]);
      const bg = luminance(getComputedStyle(document.querySelector(background)).backgroundColor);
      return (Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05);
    }
    return {
      label: contrast("label", ".panel"), error: contrast(".field-error", ".panel"),
      button: contrast("main button", "main button"), link: contrast("header a", "header"),
      border: contrast("input", ".panel", "borderTopColor"),
    };
  });
  for (const [part, ratio] of Object.entries(ratios)) expect(ratio, part).toBeGreaterThanOrEqual(part === "border" ? 3 : 4.5);
});
