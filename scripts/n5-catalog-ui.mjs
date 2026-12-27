// Optional N5 integration checks. Called only after the Compose ownership guard.
import assert from "node:assert/strict";
import { expect } from "@playwright/test";

const origin = "http://localhost:4182";
const sales = "/operations/reports/sales";
const money = new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" });
const percent = new Intl.NumberFormat("vi-VN", { style: "percent", maximumFractionDigits: 1 });

export function matchesRead(response, api, group) {
  const url = new URL(response.url());
  if (url.origin !== origin || url.pathname !== "/api/v1" + api || response.request().method() !== "GET") return false;
  if (api !== sales) return true;
  // Manager also loads movie choices from this endpoint, with pageSize=100.
  return ["day", "cinema", "movie"].includes(group) &&
    Object.entries({ groupBy: group, pageSize: "12", page: "1" }).every(([key, value]) =>
      url.searchParams.getAll(key).length === 1 && url.searchParams.get(key) === value);
}

async function read(page, api, action, group) {
  const [response] = await Promise.all([page.waitForResponse(r => matchesRead(r, api, group)), action()]);
  assert.equal(response.status(), 200);
  return (await response.json()).data;
}

export async function focusIndicator(page) {
  await page.keyboard.press("Tab");
  const focus = page.locator(":focus");
  await expect(focus).toBeVisible();
  await expect(focus).toBeInViewport();
  const outlined = await focus.evaluate(el => {
    const style = getComputedStyle(el);
    return el.matches(":focus-visible") && !["none", "hidden"].includes(style.outlineStyle) &&
      parseFloat(style.outlineWidth) > 0 && el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) &&
      !/^(transparent|rgba\(.*?, 0\))$/.test(style.outlineColor);
  });
  assert.ok(outlined, "First Tab needs a visible CSS outline");
}

export async function visibleChart(page, items, timeout = 5000) {
  const chart = page.locator(".report-chart svg.recharts-surface").first();
  await expect(chart).toBeVisible({ timeout });
  await chart.scrollIntoViewIfNeeded({ timeout });
  await expect(chart).toBeInViewport({ ratio: 0.5, timeout });
  assert.ok(await chart.evaluate(el => el.checkVisibility({ opacityProperty: true, visibilityProperty: true })));
  // Recharts omits both the bar and its LabelList entry at zero. Verify the category axis instead.
  const categories = items.map(({ label }) => /^\d{4}-\d{2}-\d{2}$/.test(label)
    ? label.slice(8) + "/" + label.slice(5, 7)
    : label.length > 14 ? label.slice(0, 13) + "…" : label);
  const expected = items.filter(row => row.netRevenueVnd !== 0).length;
  await expect.poll(() => chart.evaluate(svg => {
    const painted = el => {
      const style = getComputedStyle(el);
      const box = el.getBoundingClientRect();
      return box.width > 0 && box.height > 0 && style.fill !== "none" && style.fillOpacity !== "0" &&
        !/^(transparent|rgba\(.*?, 0\))$/.test(style.fill) &&
        el.checkVisibility({ opacityProperty: true, visibilityProperty: true });
    };
    const bars = svg.querySelectorAll(".recharts-bar-rectangle :is(path, rect)");
    const ticks = svg.querySelectorAll(".recharts-xAxis-tick-labels .recharts-cartesian-axis-tick-value");
    return { bars: [...bars].filter(painted).length,
      categories: [...ticks].filter(painted).map(el => el.textContent.trim()) };
  }), { timeout, message: "Expected rendered sales data" }).toMatchObject(
    expected ? { bars: expected } : { bars: 0, categories });
}

export async function reportRows(page, data, timeout = 5000) {
  const t = data.totals;
  await expect(page.locator("p.report-period")).toHaveText(
    "Vé đã hủy " + t.cancelledTicketCount + " · Ghế đã bán / sức chứa " + t.soldSeatCount + " / " + t.capacity,
    { timeout });
  const rows = page.locator("#report-table tbody tr");
  await expect(rows).toHaveCount(data.items.length, { timeout });
  for (const [index, item] of data.items.entries()) {
    await expect(rows.nth(index).locator("td")).toHaveText([
      item.label, money.format(item.netRevenueVnd), String(item.activeTicketCount), percent.format(item.occupancyRate),
    ], { timeout });
  }
}

export async function sharePage(page, response, path, title) {
  assert.equal(response.status(), 200);
  assert.equal(response.url(), origin + "/share" + path);
  assert.match(response.headers()["content-type"] ?? "", /^text\/html(?:;|$)/i);
  // Parse the original response before hydration, decoding HTML entities exactly once.
  const fields = await page.evaluate(html => {
    const doc = new DOMParser().parseFromString(html, "text/html");
    return ["title", "main h1", 'meta[property="og:title"]'].map(selector =>
      [...doc.querySelectorAll(selector)].map(el => el.tagName === "META" ? el.content : el.textContent));
  }, await response.text());
  assert.deepEqual(fields, [[title], [title], [title]]);
}

async function report(page, data) {
  assert.ok(data.items.length, "Expected seeded report rows");
  const t = data.totals;
  await expect(page.locator(".report-metrics strong")).toHaveText([
    money.format(t.netRevenueVnd), String(t.issuedTicketCount),
    String(t.activeTicketCount ?? t.issuedTicketCount - t.cancelledTicketCount), percent.format(t.occupancyRate),
  ]);
  await expect(page.locator(".report-breakdown dd")).toHaveText([
    money.format(t.ticketRevenueVnd), money.format(t.comboRevenueVnd),
  ]);
  await reportRows(page, data);
  await visibleChart(page, data.items);
}

async function sample(page, path, api, axe) {
  const group = api === sales ? "day" : undefined;
  await read(page, api, () => page.goto(path), group);
  await expect(page).toHaveURL(origin + path);
  await page.waitForLoadState("networkidle");
  const data = await read(page, api, () => page.reload(), group);
  await page.waitForLoadState("networkidle");
  await expect(page).toHaveURL(origin + path);
  await expect(page.locator("main")).toBeVisible();
  await focusIndicator(page);
  if (api === sales) await report(page, data);
  assert.equal(await page.evaluate(() => performance.getEntriesByType("resource")
    .some(entry => new URL(entry.name).pathname.includes("/sales-chart-"))), api === sales);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.addScriptTag({ content: axe.source });
  const count = await page.evaluate(async () => (await window.axe.run({
    runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] },
  })).violations.length);
  assert.equal(count, 0);
  return data;
}

async function staffForm(page, data) {
  const cinemas = page.locator("select[name=cinemaId]");
  const options = await cinemas.locator("option").evaluateAll(nodes => nodes.map(o => [o.value, o.textContent]));
  assert.ok(data.items.length);
  for (const item of data.items) assert.ok(options.some(([id, title]) => id === item.id && title === item.name));
  const role = page.locator("select[name=role]");
  for (const value of ["staff", "manager"]) {
    await role.selectOption(value);
    await cinemas.selectOption(data.items[0].id);
    await expect(role).toHaveValue(value);
    await expect(cinemas).toHaveValue(data.items[0].id);
  }
}

export async function checkCatalog(browser, password, axe, setStage) {
  assert.ok(axe?.source);
  let samples = 0, reports = 0, shares = 0;
  for (const role of ["guest", "admin", "manager"]) {
    const page = await browser.newPage({ baseURL: origin, serviceWorkers: "block" });
    try {
      page.setDefaultTimeout(10000);
      await page.route("**/*", route => {
        const request = route.request();
        const url = new URL(request.url());
        const allowed = request.method() === "GET" || (request.method() === "POST" &&
          ["/api/v1/auth/login", "/api/v1/auth/refresh"].includes(url.pathname));
        return url.origin === origin && allowed ? route.continue() : route.abort();
      });
      if (role !== "guest") {
        setStage(role + " login");
        await page.goto("/login");
        assert.equal(page.url(), origin + "/login");
        await page.getByLabel("Email", { exact: true }).fill(role + "@cinema.example");
        assert.equal(page.url(), origin + "/login");
        await page.getByLabel("Mật khẩu", { exact: true }).fill(password);
        assert.equal(page.url(), origin + "/login");
        await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
        await page.waitForURL(url => url.origin === origin && url.pathname !== "/login");
      }
      for (const width of [360, 768, 1280]) {
        await page.setViewportSize({ width, height: 850 });
        const stage = label => setStage(role + " " + width + " " + label);
        async function visit(label, path, api = path) {
          stage(label);
          const data = await sample(page, path, api, axe);
          samples++;
          return data;
        }
        if (role === "guest") {
          const [movie] = (await visit("home", "/", "/movies")).items;
          const path = "/movies/" + encodeURIComponent(movie.id);
          await visit("movie", path);
          stage("SSR");
          for (const action of [() => page.goto("/share" + path), () => page.reload()]) {
            await sharePage(page, await action(), path, movie.title);
          }
          shares++;
          continue;
        }
        if (role === "admin") {
          await visit("catalog", "/admin/catalog", "/admin/cinemas");
          await visit("users", "/admin/users");
          await staffForm(page, await visit("staff form", "/admin/users/new", "/cinemas"));
        }
        await visit("showtimes", "/operations/showtimes");
        await visit("day", "/operations/reports", sales);
        reports++;
        for (const group of ["cinema", "movie"]) {
          stage(group);
          await page.locator("select[name=groupBy]").selectOption(group);
          const data = await read(page, sales, () =>
            page.getByRole("button", { name: "Xem báo cáo", exact: true }).click(), group);
          await report(page, data);
          reports++;
        }
      }
    } finally {
      await page.close();
    }
  }
  assert.deepEqual([samples, reports, shares], [27, 18, 3]);
  console.log("PASS Catalog: %d reload/axe/focus, %d reports, %d SSR.", samples, reports, shares);
}
