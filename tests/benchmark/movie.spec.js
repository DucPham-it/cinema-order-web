import { expect, test } from "@playwright/test";
import { absentId, emptyId, failureId, movie, poster } from "./catalog-fixture.js";

const route = (kind, id = movie.id) => `/benchmark/${kind}/movies/${id}`;
const cssPath = "/benchmark-assets/movie.css";
const pixel = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/n10AAAAASUVORK5CYII=", "base64");

test("production preview returns HTTP 404 for the retired movie URL", async ({ request }) => {
  for (const path of [`/share/movies/${movie.id}`, `/Share/movies/${movie.id}/?lang=en`]) {
    const response = await request.get(path, { maxRedirects: 0 });
    expect(response.status()).toBe(404);
    expect(response.headers().location).toBeUndefined();
    expect(await response.text()).not.toContain('id="root"');
  }
  const movieShell = await request.get(`/movies/${movie.id}`);
  expect(movieShell.status()).toBe(200);
  expect(await movieShell.text()).toContain('id="root"');
});

test("production-build source separates CSR and SSR with the required cache and security headers", async ({ request }) => {
  const [csr, ssr, css] = await Promise.all([request.get(route("csr")), request.get(route("ssr")), request.get(cssPath)]);
  expect(csr.status()).toBe(200);
  expect(ssr.status()).toBe(200);
  expect(css.status()).toBe(200);
  expect(css.headers()["content-type"]).toMatch(/^text\/css/);
  for (const response of [csr, ssr]) expect(response.headers()["cache-control"]).toBe("no-store");
  expect(ssr.headers()["content-security-policy"]).toContain("script-src 'self'");
  expect(ssr.headers()["content-security-policy"]).toContain("img-src 'self' https://poster.example.test");
  const client = await csr.text();
  const server = await ssr.text();
  expect(client).toContain('<div id="benchmark-root"></div>');
  expect(client).toMatch(/src="\/assets\/benchmark-csr-.*\.js"/);
  expect(client).not.toContain(movie.id);
  expect(client).not.toContain(movie.synopsis);
  expect(server).toContain('data-benchmark-movie="' + movie.id + '"');
  expect(server).toContain("&lt;b&gt;");
  expect(server).toContain("&quot;Phim&quot;");
  expect(server).toContain("&amp;format=png");
  expect(server).not.toContain("<script");
  expect(server).not.toContain("<b>");
  for (const html of [client, server]) expect(html).toContain(`href="${cssPath}"`);
});

for (const width of [360, 1365]) {
  test(`CSR and SSR match and refresh at width ${width}`, async ({ browser, baseURL }) => {
    const views = [];
    for (const kind of ["csr", "ssr"]) {
      const context = await browser.newContext({
        baseURL, javaScriptEnabled: kind === "csr", viewport: { width, height: 768 },
      });
      try {
        await context.route("https://fonts.googleapis.com/**", (r) => r.fulfill({ contentType: "text/css", body: "" }));
        await context.route(poster, (r) => r.fulfill({ contentType: "image/png", body: pixel }));
        const page = await context.newPage();
        const paths = [];
        page.on("request", (request) => paths.push(new URL(request.url()).pathname));
        const css = page.waitForResponse((response) => new URL(response.url()).pathname === cssPath);
        await page.goto(route(kind));
        expect((await css).ok()).toBe(true);
        const detail = page.locator("[data-benchmark-movie]");
        await expect(detail.getByRole("heading", { level: 1 })).toHaveText(movie.title);
        await expect(detail.locator("[data-benchmark-synopsis]")).toHaveText(movie.synopsis);
        await expect(detail.locator("dd")).toHaveText([
          "Phiêu lưu, Gia đình", "Chưa có thông tin", "Chưa có thông tin",
          "29/12/2026", "Chưa có thông tin", "Đang chiếu",
        ]);
        await expect(detail.locator(".film-tags span")).toHaveText(["T13", "105 phút"]);
        const image = detail.getByRole("img");
        const attributes = { src: poster, width: "336", height: "504", loading: "lazy", decoding: "async" };
        for (const [name, value] of Object.entries(attributes)) await expect(image).toHaveAttribute(name, value);
        await expect.poll(() => image.evaluate((element) => element.naturalWidth)).toBe(1);
        const layout = await detail.evaluate((element) => ({
          direction: getComputedStyle(element).flexDirection,
          viewport: document.documentElement.clientWidth,
          scrollWidth: document.documentElement.scrollWidth,
          font: getComputedStyle(element).fontFamily,
          size: element.getBoundingClientRect().toJSON(),
          image: element.querySelector("img").getBoundingClientRect().toJSON(),
        }));
        expect(layout.direction).toBe(width < 640 ? "column" : "row");
        expect(layout.scrollWidth).toBe(layout.viewport);
        views.push(layout);
        const catalog = paths.filter((path) => path.startsWith("/api/v1/"));
        expect(catalog).toEqual(kind === "csr" ? [`/api/v1/movies/${movie.id}`, "/api/v1/genres", "/api/v1/genres"] : []);
        expect(paths.some((path) => path.endsWith(".js"))).toBe(kind === "csr");
        await page.reload();
        await expect(detail.getByRole("heading", { level: 1 })).toHaveText(movie.title);
      } finally {
        await context.close();
      }
    }
    expect(views[0]).toEqual(views[1]);
  });
}

for (const kind of ["csr", "ssr"]) {
  test(`${kind} handles invalid ID, missing or failed catalog and absent metadata`, async ({ page }) => {
    await page.route("https://fonts.googleapis.com/**", (r) => r.fulfill({ contentType: "text/css", body: "" }));
    for (const [id, status, message] of [
      ["invalid", 422, "Mã phim không hợp lệ"],
      [absentId, 404, "Không tìm thấy phim"],
      [failureId, 500, "Chưa tải được thông tin phim"],
    ]) {
      const response = await page.goto(route(kind, id));
      expect(response.status()).toBe(kind === "csr" ? 200 : status);
      await expect(page.getByRole("alert")).toHaveText(message);
      await expect(page.locator("[data-benchmark-movie]")).toHaveCount(0);
    }
    await page.goto(route(kind, emptyId));
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Phim thiếu chi tiết");
    await expect(page.locator("img")).toHaveCount(0);
    await expect(page.getByText("Chưa có poster")).toBeVisible();
    await expect(page.locator("[data-benchmark-synopsis]")).toHaveText("Chưa có thông tin");
  });
}

test("CSR reports loading while the browser waits for the movie API", async ({ page }) => {
  await page.route("https://fonts.googleapis.com/**", (r) => r.fulfill({ contentType: "text/css", body: "" }));
  await page.route(`**/api/v1/movies/${emptyId}`, async (route) => {
    await expect(page.getByRole("status")).toHaveText("Đang tải thông tin phim…");
    await route.continue();
  });
  await page.goto(route("csr", emptyId));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Phim thiếu chi tiết");
});
