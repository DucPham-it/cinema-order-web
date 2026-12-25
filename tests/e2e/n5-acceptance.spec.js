import { createRequire } from "node:module";
import { test, expect } from "@playwright/test";
import { example, signIn } from "./helpers.js";

// Optional local audit. An explicit request must fail if axe is missing.
const axe = process.env.N5_AXE === "1" ? createRequire(import.meta.url)("axe-core") : null;

const forms = [
  { fields: ["Email", "Mật khẩu"], submit: "Đăng nhập" },
  { role: "staff", fields: ["Mã vé"], submit: "Kiểm tra vé" },
  { role: "customer", link: "Đổi mật khẩu", fields: ["Mật khẩu hiện tại", "Mật khẩu mới"], submit: "Xác nhận" },
  { role: "admin", fields: ["Email", "Họ tên", "Vai trò", "Rạp", "Mật khẩu ban đầu"], submit: "Tạo tài khoản" },
  { role: "admin", link: "Reset nhân viên", fields: ["ID nhân viên", "Mật khẩu mới"], submit: "Xác nhận" },
  { role: "manager", link: "Đổi mật khẩu", fields: ["Mật khẩu hiện tại", "Mật khẩu mới"], submit: "Xác nhận" },
];

async function checkLayout(page) {
  if (axe) {
    if (!await page.evaluate(() => !!window.axe)) await page.addScriptTag({ content: axe.source });
    const violations = await page.evaluate(async () => {
      const result = await window.axe.run({
        runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] },
      });
      return result.violations.map(rule => ({ id: rule.id, targets: rule.nodes.map(node => node.target) }));
    });
    expect(violations).toEqual([]);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  for (const field of await page.locator("form input, form select, form button").all()) {
    await expect(field).toBeVisible();
    const box = await field.boundingBox();
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize().width);
  }
}

for (const width of [360, 768, 1280]) {
  for (const { role, link, fields, submit } of forms) {
    test(`mock keyboard and validation: ${role ?? "guest"} ${link ?? submit} at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 850 });
      if (role) {
        await signIn(page, role);
        await expect(page).not.toHaveURL(/\/login$/);
      } else {
        await page.goto("/login");
      }
      if (link) {
        if (width < 1024) await page.getByRole("button", { name: "Menu", exact: true }).press("Enter");
        await page.getByRole("link", { name: link, exact: true }).press("Enter");
      }
      const controls = fields.map(name => page.getByLabel(name, { exact: true }));
      const first = controls[0];
      await expect(first).toBeVisible();
      await checkLayout(page);
      // Enter the form through the real tab order, including any navigation before it.
      const stops = await page.locator("a[href], button, input, select, textarea, [tabindex]").count();
      for (let step = 0; step <= stops; step++) {
        await page.keyboard.press("Tab");
        if (await page.locator("form :focus").count()) break;
      }
      for (const control of controls) {
        await expect(control).toBeFocused();
        await expect(control).toBeInViewport();
        await page.keyboard.press("Tab");
      }
      await expect(page.getByRole("button", { name: submit, exact: true })).toBeFocused();
      for (const control of [...controls].reverse()) {
        await page.keyboard.press("Shift+Tab");
        await expect(control).toBeFocused();
      }
      for (let i = 0; i < controls.length; i++) await page.keyboard.press("Tab");
      await expect(page.getByRole("button", { name: submit, exact: true })).toBeFocused();
      await page.keyboard.press("Enter");
      await expect(first).toBeFocused();
      for (const [i, control] of controls.entries()) {
        if (fields[i] === "Vai trò") continue; // Staff is preselected.
        await expect(control).toHaveAttribute("aria-invalid", "true");
        await expect(control).toHaveAccessibleDescription(/\S/);
      }
      await checkLayout(page);
    });
  }
}

const errorCases = [
  { status: 422, message: "Dữ liệu không hợp lệ. Vui lòng kiểm tra các trường." },
  { status: 429, message: "Bạn thao tác quá nhiều. Vui lòng thử lại sau." },
];

for (const { status, message } of errorCases) {
  test(`mock check-in ${status} preserves input until explicit resubmission`, async ({ page }) => {
    await page.clock.install();
    const requests = [];
    await page.route("**/api/v1/ticket-check-ins", async route => {
      const request = route.request();
      requests.push({ method: request.method(), body: request.postDataJSON() });
      const code = requests.length === 1 ? status : 201;
      await route.fulfill({ status: code, json: example("/ticket-check-ins", "post", code) });
    });
    await signIn(page, "staff");
    const input = page.getByLabel("Mã vé", { exact: true });
    const submit = page.getByRole("button", { name: "Kiểm tra vé" });
    const raw = " k7m9 - q3xa ";
    await input.fill(raw);
    await submit.click();
    const alert = page.getByRole("alert");
    await expect(alert).toHaveText(message);
    // Advance timers on both sides of the manual retry to catch delayed replays.
    await page.clock.runFor(3000);
    await expect(alert).toHaveText(message);
    await expect(input).toHaveValue(raw);
    await expect(submit).toBeEnabled();
    await expect(page.getByText(/Soát vé thành công/)).toHaveCount(0);
    const retry = status === 422 ? "K7M9-Q3XB" : raw;
    if (status === 422) {
      await input.fill(retry);
      await expect(alert).toHaveCount(0);
    }
    expect(requests).toEqual([{ method: "POST", body: { qrToken: raw } }]);
    await submit.click();
    await expect(page.getByRole("status")).toContainText("Soát vé thành công");
    await expect(alert).toHaveCount(0);
    await page.clock.runFor(3000);
    await expect(page.getByRole("status")).toContainText("Soát vé thành công");
    await expect(alert).toHaveCount(0);
    expect(requests).toEqual([
      { method: "POST", body: { qrToken: raw } },
      { method: "POST", body: { qrToken: retry } },
    ]);
  });

  test(`mock check-in ${status} editing the code alone never resubmits`, async ({ page }) => {
    await page.clock.install();
    let attempts = 0;
    await page.route("**/api/v1/ticket-check-ins", async route => {
      attempts++;
      await route.fulfill({ status, json: example("/ticket-check-ins", "post", status) });
    });
    await signIn(page, "staff");
    const input = page.getByLabel("Mã vé", { exact: true });
    await input.fill("K7M9-Q3XA");
    await input.press("Enter");
    const alert = page.getByRole("alert");
    await expect(alert).toHaveText(message);
    await input.fill("K7M9-Q3XB");
    await expect(alert).toHaveCount(0);
    await page.clock.runFor(3000);
    await expect(input).toHaveValue("K7M9-Q3XB");
    await expect(alert).toHaveCount(0);
    expect(attempts).toBe(1);
  });
}
