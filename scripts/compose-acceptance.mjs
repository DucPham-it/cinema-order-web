// Run only on a fresh, disposable Compose project. Never record auth or ticket data.
import { chromium, expect } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";

const project = process.env.COMPOSE_ACCEPTANCE_PROJECT;
const origin = "http://localhost:4182";
const widths = [360, 768, 1280];
const endpoint = origin + "/api/v1/ticket-check-ins";
let stage = "project";
function compose(...args) {
  return docker("compose", "-f", "compose.yaml", "-p", project, ...args);
}

function docker(...args) {
  return execFileSync("docker", args,
    { encoding: "utf8", timeout: 30000, stdio: ["ignore", "pipe", "ignore"] }).trim();
}

// Resolve once before startup. Never let a later context switch redirect cleanup.
export function localEndpoint(env, invoke) {
  assert.ok(!(env.DOCKER_HOST && env.DOCKER_CONTEXT), "ambiguous Docker endpoint");
  const host = env.DOCKER_HOST || invoke("context", "inspect", "--format", "{{.Endpoints.docker.Host}}");
  assert.ok(/^unix:\/\/\/(?!\/)[\w./-]+$/.test(host) ||
    /^npipe:\/\/\/\/\.\/pipe\/[\w.-]+$/i.test(host), "local Docker endpoint required");
  return host;
}

function checkContainers(name, phase, services, docker) {
  const prefix = "com.docker.compose.";
  const ids = docker("ps", "-aq", "--no-trunc", "--filter", "label=" + prefix + "project=" + name);
  const managed = docker("compose", "-f", "compose.yaml", "-p", name, "ps", "-aq");
  if (phase === "--preflight") return assert.ok(!ids && !managed, "existing containers");
  assert.deepEqual(managed.split(/\r?\n/).sort(), ids.split(/\r?\n/).sort(), "container ID mismatch");
  const seen = new Set();
  for (const id of ids ? ids.split(/\r?\n/) : []) {
    assert.match(id, /^[a-f0-9]{64}$/);
    const [actual, container, labels, state, exit] = JSON.parse(docker("container", "inspect", "--format",
      "[{{json .Id}},{{json .Name}},{{json .Config.Labels}},{{json .State.Status}},{{json .State.ExitCode}}]", id));
    const service = labels?.[prefix + "service"];
    assert.ok(actual === id && labels?.[prefix + "project"] === name &&
      Object.hasOwn(services, service) && !seen.has(service) &&
      container === "/" + name + "-" + service + "-1", "unverified container ownership");
    seen.add(service);
    if (phase === "--check-live") {
      const setup = ["guard", "keys", "initialize"].includes(service);
      assert.ok(setup ? state === "exited" && exit === 0 : state === "running", "sandbox not ready");
    }
  }
  if (phase === "--check-live") assert.equal(seen.size, Object.keys(services).length, "incomplete sandbox");
}

// Read only. The caller enables cleanup only after a successful preflight.
export function checkResources(name, phase, docker) {
  assert.match(name, /^compose-accept-[0-9]+-[0-9]+$/);
  assert.ok(["--preflight", "--check-cleanup", "--check-live"].includes(phase));
  const fresh = phase === "--preflight";
  const dc = ["compose", "-f", "compose.yaml", "-p", name];
  const config = JSON.parse(docker(...dc, "config", "--format", "json"));
  assert.equal(config.name, name);
  assert.ok(config.services?.web && config.services.initialize && config.services.api);
  checkContainers(name, phase, config.services, docker);
  if (phase === "--check-live") {
    assert.equal(docker(...dc, "port", "web", "80"), "127.0.0.1:4182", "unexpected sandbox port");
  }
  for (const kind of ["volume", "network"]) {
    const entries = Object.entries(config[kind + "s"]);
    assert.ok(entries.length);
    const label = "com.docker.compose.project";
    if (fresh) {
      assert.ok(!docker(kind, "ls", "-q", "--filter", "label=" + label + "=" + name),
        "existing project " + kind);
    }
    // Manually created resources can share the generated name without a Compose label.
    const existing = docker(kind, "ls", "--format", "{{.Name}}").split(/\r?\n/);
    for (const [key, resource] of entries) {
      assert.ok(!resource.external && resource.name === name + "_" + key);
      if (!existing.includes(resource.name)) {
        assert.notEqual(phase, "--check-live", "missing sandbox resource");
        continue;
      }
      assert.ok(!fresh, "existing " + kind + " name");
      const labels = JSON.parse(docker(kind, "inspect", "--format", "{{json .Labels}}", resource.name));
      assert.ok(labels?.[label] === name && labels["com.docker.compose." + kind] === key,
        "unverified " + kind + " ownership");
    }
  }
}

export function failureSummary(error) {
  // Never copy error.message, request data, matcher values or stack traces into CI.
  const type = error?.name === "TimeoutError" ? "timeout"
    : error?.code === "ERR_ASSERTION" ? "assertion"
    : error?.matcherResult ? "browser assertion" : "operation";
  return "Compose acceptance failed at " + stage + " (" + type + ")";
}

export function expectStatus(actual, expected, step) {
  const status = Number.isInteger(actual) && actual >= 100 && actual <= 599 ? actual : "invalid";
  stage = step + " HTTP expected " + expected + ", received " + status;
  assert.equal(status, expected);
  stage = step;
}

async function audit(page, axe) {
  if (!await page.evaluate(() => !!window.axe)) await page.addScriptTag({ content: axe.source });
  const ids = await page.evaluate(async () => {
    const result = await window.axe.run({
      runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] },
    });
    return result.violations.map(rule => rule.id);
  });
  if (ids.length) console.error("Accessibility rules:", ids.join(", "));
  assert.equal(ids.length, 0);
}

export async function checkFieldError(control, message, timeout = 5000) {
  await expect(control).toHaveAttribute("aria-invalid", "true", { timeout });
  await expect(control).toHaveAttribute("aria-describedby", /\S/, { timeout });
  await expect(control).toHaveAccessibleDescription(message, { timeout });
  await expect(control.page().getByText(message, { exact: true })).toBeVisible({ timeout });
}

export async function checkSubmitFocus(page, button, { requireToggle = false } = {}) {
  const toggle = page.getByRole("button", { name: "Hiện mật khẩu", exact: true });
  if (button === "Đăng nhập" && (requireToggle || await toggle.count())) {
    await expect(toggle).toBeFocused();
    await expect(toggle).toBeInViewport({ ratio: 1 });
    const password = page.getByLabel("Mật khẩu", { exact: true });
    await expect(password).toHaveAttribute("type", "password");
    await page.keyboard.press("Space");
    await expect(page.getByRole("button", { name: "Ẩn mật khẩu", exact: true })).toBeFocused();
    await expect(password).toHaveAttribute("type", "text");
    await page.keyboard.press("Space");
    await expect(toggle).toBeFocused();
    await expect(password).toHaveAttribute("type", "password");
    await page.keyboard.press("Tab");
  }
  await expect(page.getByRole("button", { name: button, exact: true })).toBeFocused();
}

async function checkForm(page, fields, button, axe) {
  for (const width of widths) {
    stage = "keyboard " + width + "px " + button;
    await page.setViewportSize({ width, height: 850 });
    await page.reload();
    const keyboard = stage;
    const controls = fields.map(([name]) => page.getByLabel(name, { exact: true }));
    await expect(controls[0]).toBeVisible();
    const max = await page.locator("a[href], button, input, select, [tabindex]").count();
    for (let i = 0; i <= max; i++) {
      await page.keyboard.press("Tab");
      if (await page.locator("form :focus").count()) break;
    }
    for (const [index, control] of controls.entries()) {
      stage = keyboard + " focus field " + (index + 1);
      await expect(control).toBeFocused();
      await expect(control).toBeInViewport({ ratio: 1 });
      await page.keyboard.press("Tab");
    }
    stage = keyboard + " submit";
    await checkSubmitFocus(page, button, { requireToggle: button === "Đăng nhập" });
    await page.keyboard.press("Enter");
    await expect(controls[0]).toBeFocused();
    for (const [index, control] of controls.entries()) {
      stage = keyboard + " validation field " + (index + 1);
      await checkFieldError(control, fields[index][1]);
    }
    stage = keyboard + " overflow";
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    stage = keyboard + " axe";
    if (axe) await audit(page, axe);
  }
}

export function validRetryAfter(value) {
  return typeof value === "string" && /^[0-9]+$/.test(value) && Number(value) >= 1 && Number(value) <= 300;
}

export function handleCheckIn(route, raw, attempt) {
  const request = route.request();
  // Fail closed without printing the request or forwarding unexpected data.
  let body;
  try {
    body = JSON.parse(request.postData());
  } catch {
    return route.abort();
  }
  if (request.method() !== "POST" || !body || body.qrToken !== raw ||
      Object.keys(body).length !== 1 || attempt < 1 || attempt > 6) {
    return route.abort();
  }
  if (attempt === 6) return route.continue();
  return route.continue({ postData: JSON.stringify({ qrToken: "INVALID0" }) });
}

async function checkErrors(page) {
  const input = page.getByLabel("Mã vé", { exact: true });
  const submit = page.getByRole("button", { name: "Kiểm tra vé", exact: true });
  const alert = page.getByRole("alert");
  let attempts = 0;
  page.on("request", request => { if (request.url() === endpoint) attempts++; });
  stage = "client validation";
  await input.fill("INVALID0");
  await submit.click();
  await expect(page.getByText(/Mã vé gồm 8 ký tự hợp lệ/)).toBeVisible();
  assert.equal(attempts, 0);

  // Invalid input never leaves the form. Alter only the outbound body for five
  // requests. All responses come from Core. The sixth request is unmodified.
  const raw = " k7m9 - q3xa ";
  let routed = 0;
  await page.route(endpoint, route => handleCheckIn(route, raw, ++routed));
  await input.fill(raw);
  for (let i = 1; i <= 6; i++) {
    stage = "check-in response " + i;
    const [result] = await Promise.all([
      page.waitForResponse(r => r.url() === endpoint && r.request().method() === "POST"),
      submit.click(),
    ]);
    assert.equal(routed, i);
    const limited = i === 6;
    expectStatus(result.status(), limited ? 429 : 422, stage);
    assert.equal((await result.json()).error.code, limited ? "RATE_LIMITED" : "VALIDATION_ERROR");
    if (limited) assert.ok(validRetryAfter(result.headers()["retry-after"]));
    await expect(alert).toHaveText(limited ? "Bạn thao tác quá nhiều. Vui lòng thử lại sau."
      : "Dữ liệu không hợp lệ. Vui lòng kiểm tra các trường.");
    await expect(input).toHaveValue(raw);
    await expect(submit).toBeEnabled();
    await expect(page.getByText(/Soát vé thành công/)).toHaveCount(0);
    assert.equal(attempts, i);
  }
  await input.clear();
  await expect(alert).toHaveCount(0);
  assert.equal(attempts, 6);
}

export function axeStatus(enabled) {
  return enabled ? "Axe: PASSED" : "Axe: SKIPPED (COMPOSE_ACCEPTANCE_AXE=1 required)";
}

export async function loginStaff(page, password) {
  const login = origin + "/login";
  assert.equal(page.url(), login);
  await page.getByLabel("Email", { exact: true }).fill("staff@cinema.example");
  assert.equal(page.url(), login);
  await page.getByLabel("Mật khẩu", { exact: true }).fill(password);
  assert.equal(page.url(), login);
  await page.keyboard.press("Tab");
  await checkSubmitFocus(page, "Đăng nhập", { requireToggle: true });
  assert.equal(page.url(), login);
  await page.keyboard.press("Enter");
}

// The original header signs out directly to login. The account menu returns home.
async function prepareLogout(page) {
  const header = page.getByRole("banner");
  const menu = header.getByRole("button", { name: "Menu tài khoản", exact: true });
  const hasMenu = await menu.count() > 0;
  if (hasMenu) {
    if (await menu.getAttribute("aria-expanded") !== "true") await menu.click();
    await expect(menu).toHaveAttribute("aria-expanded", "true");
  }
  const scope = hasMenu ? header.locator("#cinema-account-links") : header;
  const button = scope.getByRole("button", { name: "Đăng xuất", exact: true });
  await expect(button).toBeVisible();
  return { button, destination: hasMenu ? origin + "/" : origin + "/login" };
}

export async function logoutStaff(page) {
  stage = "logout control";
  const { button, destination } = await prepareLogout(page);
  stage = "logout";
  const [logout] = await Promise.all([
    page.waitForResponse(r => r.url() === origin + "/api/v1/auth/logout" && r.request().method() === "POST"),
    button.click(),
  ]);
  expectStatus(logout.status(), 200, stage);
  assert.equal(await logout.finished(), null);
  stage = "logout redirect";
  await page.waitForURL(destination);
}

async function run() {
  assert.match(project, /^compose-accept-[0-9]+-[0-9]+$/);
  assert.ok(!process.env.DEBUG && !process.env.PWDEBUG, "Disable debug logging before using the sandbox");
  assert.equal(process.env.COMPOSE_PROJECT_NAME, project);
  const phase = process.argv[2];
  stage = "Docker endpoint";
  if (phase === "--endpoint") return console.log(localEndpoint(process.env, docker));
  assert.ok(process.env.DOCKER_HOST, "pin Docker endpoint before preflight");
  localEndpoint(process.env, docker);
  if (phase) {
    stage = ["--preflight", "--check-live", "--check-cleanup"].includes(phase) ? phase : "unknown phase";
    return checkResources(project, phase, docker);
  }
  stage = "live sandbox ownership";
  checkResources(project, "--check-live", docker);
  const axe = process.env.COMPOSE_ACCEPTANCE_AXE === "1" ? createRequire(import.meta.url)("axe-core") : null;
  const password = compose("run", "--rm", "--no-deps", "-T", "initialize", "node", "-e",
    "process.stdout.write(require('/sandbox/initialize/env.json').W3_SEED_PASSWORD)");
  assert.ok(password);
  stage = "browser";
  const browser = await chromium.launch({
    channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
    args: ["--host-resolver-rules=MAP localhost 127.0.0.1", "--no-proxy-server"],
  });
  try {
    if (process.env.COMPOSE_ACCEPTANCE_CATALOG === "1") {
      stage = "Catalog setup";
      const { checkCatalog } = await import("./catalog-ui-acceptance.mjs");
      await checkCatalog(browser, password, axe, label => { stage = "Catalog " + label; });
    }
    const page = await browser.newPage({ baseURL: origin, serviceWorkers: "block" });
    await page.context().route("**/*", route =>
      new URL(route.request().url()).origin === origin ? route.fallback() : route.abort());
    page.setDefaultTimeout(10000);
    await page.goto("/login");
    await checkForm(page, [
      ["Email", "Email không hợp lệ."],
      ["Mật khẩu", "Nhập mật khẩu."],
    ], "Đăng nhập", axe);
    stage = "Staff login";
    await loginStaff(page, password);
    await expect(page.getByRole("heading", { name: "Soát vé", exact: true })).toBeVisible();
    await checkForm(page, [["Mã vé", "Mã cần ít nhất 8 ký tự."]], "Kiểm tra vé", axe);
    await checkErrors(page);
    await logoutStaff(page);
    stage = "cookie removal";
    assert.ok(!(await page.context().cookies()).some(c => c.name === "refresh_token"));
    stage = "protected URL after logout";
    await page.goto("/operations/check-in");
    await page.waitForURL(origin + "/login");
    await expect(page.getByLabel("Email", { exact: true })).toBeVisible();
    console.log("PASS Compose: 6 keyboard cases, 5 Core 422, 1 Core 429, logout.", axeStatus(!!axe));
  } finally {
    await browser.close();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) run().catch(error => {
  console.error(failureSummary(error));
  process.exitCode = 1;
});
