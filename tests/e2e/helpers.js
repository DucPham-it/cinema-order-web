import { readFileSync } from "node:fs";

const core = JSON.parse(readFileSync(new URL("../../contracts/openapi.core.json", import.meta.url), "utf8"));

export function example(path, method, status) {
  const body = core.paths[path]?.[method]?.responses[status]?.content?.["application/json"]?.example;
  if (!body) throw new Error(`Missing contract example: ${method} ${path} ${status}`);
  return structuredClone(body);
}

// Request interception is explicitly mock evidence, never an API integration test.
export async function respond(page, url, path, method, status, edit = body => body) {
  const response = JSON.stringify(edit(example(path, method, status)));
  await page.route(url, route => route.fulfill({ status, contentType: "application/json", body: response }));
}

export async function signIn(page, role) {
  await respond(page, "**/api/v1/auth/login", "/auth/login", "post", 200, body => {
    body.data.user.role = role;
    body.data.user.cinemaId = role === "customer" ? null : "00000000-0000-4000-8000-000000000003";
    return body;
  });
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill(`${role}@example.test`);
  await page.getByLabel("Mật khẩu", { exact: true }).fill("demo-pass-123");
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await page.waitForURL(url => url.pathname !== "/login");
}

export async function openAccountMenu(page) {
  await page.getByRole("button", { name: "Menu tài khoản", exact: true }).click();
  return page.locator("#cinema-account-links");
}

export async function openAdminPasswordReset(page) {
  const mobileMenu = page.getByRole("button", { name: "Menu", exact: true });
  if (await mobileMenu.isVisible()) await mobileMenu.press("Enter");
  await page.getByRole("link", { name: "Người dùng", exact: true }).press("Enter");
  await page.getByRole("link", { name: "Đặt mật khẩu theo ID", exact: true }).press("Enter");
}

export async function openStaffCreation(page) {
  const mobileMenu = page.getByRole("button", { name: "Menu", exact: true });
  if (await mobileMenu.isVisible()) await mobileMenu.press("Space");
  await page.getByRole("link", { name: "Người dùng", exact: true }).press("Enter");
  await page.getByRole("link", { name: "Tạo nhân viên", exact: true }).press("Enter");
}
