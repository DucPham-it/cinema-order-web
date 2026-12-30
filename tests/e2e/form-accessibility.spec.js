import { createRequire } from "node:module";
import { test, expect } from "@playwright/test";
import { example, openAccountMenu, openAdminPasswordReset, openStaffCreation, signIn } from "./helpers.js";

// Optional local audit. An explicit request must fail if axe is missing.
const axe = process.env.COMPOSE_ACCEPTANCE_AXE === "1" ? createRequire(import.meta.url)("axe-core") : null;

const forms = [
  { fields: ["Email", "Mật khẩu"], submit: "Đăng nhập" },
  { role: "staff", fields: ["Mã vé"], submit: "Kiểm tra vé" },
  { role: "customer", link: "Đổi mật khẩu", fields: ["Mật khẩu hiện tại", "Mật khẩu mới"], submit: "Xác nhận" },
  { role: "admin", link: "Tạo nhân viên", fields: ["Email", "Họ tên", "Vai trò", "Rạp", "Mật khẩu ban đầu"], submit: "Tạo tài khoản" },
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
        if (link === "Reset nhân viên") await openAdminPasswordReset(page);
        else if (link === "Tạo nhân viên") await openStaffCreation(page);
        else await (await openAccountMenu(page)).getByRole("link", { name: link, exact: true }).press("Enter");
      }
      const controls = fields.map(name => page.getByLabel(name, { exact: true }));
      const first = controls[0];
      await expect(first).toBeVisible();
      if (link === "Reset nhân viên") {
        const directory = page.getByRole("link", { name: "Chọn nhân viên từ danh sách" });
        // Check the resting state, without relying on hover or the optional axe scan.
        await page.mouse.move(0, 0);
        await expect(directory).toHaveCSS("text-decoration-line", "underline");
        await expect(directory).toHaveAttribute("href", "/admin/users");
      }
      await checkLayout(page);
      // Enter the form through the real tab order, including any navigation before it.
      const stops = await page.locator("a[href], button, input, select, textarea, [tabindex]").count();
      for (let step = 0; step <= stops; step++) {
        await page.keyboard.press("Tab");
        if (await page.locator("form :focus").count()) break;
      }
      const tabOrder = role ? controls : [...controls, page.getByRole("button", { name: "Hiện mật khẩu", exact: true })];
      for (const control of tabOrder) {
        await expect(control).toBeFocused();
        await expect(control).toBeInViewport();
        await page.keyboard.press("Tab");
      }
      await expect(page.getByRole("button", { name: submit, exact: true })).toBeFocused();
      for (const control of [...tabOrder].reverse()) {
        await page.keyboard.press("Shift+Tab");
        await expect(control).toBeFocused();
      }
      for (const control of tabOrder) {
        await expect(control).toBeFocused();
        await page.keyboard.press("Tab");
      }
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

test("login remains usable without external Google Fonts", async ({ page }, testInfo) => {
  // No route interception here: verify the shared launch policy, including on reload.
  const rules = testInfo.project.use.launchOptions?.args?.find(arg => arg.startsWith("--host-resolver-rules="));
  for (const host of ["fonts.googleapis.com", "fonts.gstatic.com"]) {
    expect(rules).toContain("MAP " + host + " ~NOTFOUND");
  }
  const loaded = [];
  page.on("response", response => {
    if (["fonts.googleapis.com", "fonts.gstatic.com"].includes(new URL(response.url()).hostname)) {
      loaded.push(response.status());
    }
  });
  await page.goto("/login");
  await page.reload();
  await expect(page.getByLabel("Email", { exact: true })).toBeEditable();
  await expect(page.getByRole("button", { name: "Đăng nhập", exact: true })).toBeEnabled();
  expect(loaded).toEqual([]);
});

const errorCases = [
  { status: 404, message: "Không tìm thấy dữ liệu hoặc vé không hợp lệ." },
  { status: 409, code: "TICKET_ALREADY_USED", message: "Vé đã được soát. Không thể soát lại." },
  { status: 409, code: "TICKET_NOT_VALID", message: "Vé không hợp lệ để soát." },
  { status: 409, code: "CHECK_IN_WINDOW_CLOSED", message: "Ngoài thời gian soát vé." },
  { status: 422, message: "Dữ liệu không hợp lệ. Vui lòng kiểm tra các trường." },
  { status: 429, message: "Bạn thao tác quá nhiều. Vui lòng thử lại sau." },
];

for (const { status, code, message } of errorCases) {
  const label = code ? status + " " + code : status;
  function rejection() {
    const body = example("/ticket-check-ins", "post", status);
    if (code) body.error.code = code;
    return { status, json: body };
  }
  test(`mock check-in ${label} preserves input until explicit resubmission`, async ({ page }) => {
    await page.clock.install();
    const requests = [];
    await page.route("**/api/v1/ticket-check-ins", async route => {
      const request = route.request();
      requests.push({ method: request.method(), body: request.postDataJSON() });
      await route.fulfill(requests.length === 1
        ? rejection()
        : { status: 201, json: example("/ticket-check-ins", "post", 201) });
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
    const retry = status === 429 ? raw : "K7M9-Q3XB";
    if (retry !== raw) {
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

  test(`mock check-in ${label} editing the code alone never resubmits`, async ({ page }) => {
    await page.clock.install();
    let attempts = 0;
    await page.route("**/api/v1/ticket-check-ins", async route => {
      attempts++;
      await route.fulfill(rejection());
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
