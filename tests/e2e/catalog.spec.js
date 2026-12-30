import { test, expect } from "@playwright/test";
import { example } from "./helpers.js";

const movie = example("/movies", "get", 200).data.items[0];
const cinema = example("/cinemas", "get", 200).data.items[0];
const path = "/movies/" + movie.id;

test("home requests and preloads the hero while its route component is still downloading", async ({ page }) => {
  const homeChunk = Promise.withResolvers();
  const posterPath = "/catalog-test-hero.svg";
  // Vite serves the source module in dev and a hashed route chunk in preview.
  await page.route(url => /\/(?:src\/features\/catalog\/pages\.jsx|assets\/pages-[\w-]+\.js)$/.test(url.pathname), async route => {
    await homeChunk.promise;
    await route.continue();
  });
  await page.route("**/api/v1/movies?*", route => {
    const body = example("/movies", "get", 200);
    body.data.items = [{ ...movie, posterUrl: posterPath }];
    body.data.pagination.total = 1;
    return route.fulfill({ json: body });
  });
  await page.route("**" + posterPath, route => route.fulfill({
    contentType: "image/svg+xml",
    body: '<svg xmlns="http://www.w3.org/2000/svg" width="160" height="230"/>',
  }));

  try {
    const requested = page.waitForRequest("**" + posterPath, { timeout: 10_000 });
    await page.goto("/", { waitUntil: "commit" });
    await requested;
    await expect(page.locator(`link[rel="preload"][href="${posterPath}"]`)).toHaveAttribute("fetchpriority", "high");
    await expect(page.locator(".film-frame")).toHaveCount(0);
  } finally {
    homeChunk.resolve();
  }
  await expect(page.locator(".film-frame.active .banner-poster-img")).toHaveAttribute("src", posterPath);
});

test("movie detail resolves paged genres in movie order and picks up changes on reload", async ({ page }) => {
  const first = example("/genres", "get", 200).data.items[0];
  const second = { id: "00000000-0000-4000-8000-000000000015", name: "Secondary Drama" };
  let genreIds = [second.id, first.id];
  await page.route("**/api/v1" + path, route => route.fulfill({ json: { data: { ...movie, genreIds } } }));
  await page.route("**/api/v1/genres?*", route => {
    const number = Number(new URL(route.request().url()).searchParams.get("page"));
    const items = [first, second].slice(number - 1, number);
    return route.fulfill({ json: { data: { items, pagination: { page: number, pageSize: 1, total: 2 } } } });
  });
  await page.goto(path);
  const value = page.locator(".film-detail dt").filter({ hasText: "Thể loại" }).locator("+ dd");
  await expect(value).toHaveText(second.name + ", " + first.name);
  genreIds = [first.id];
  await page.reload();
  await expect(value).toHaveText(first.name);
  await page.getByRole("combobox", { name: "Ngôn ngữ" }).selectOption("en");
  await expect(page.locator(".film-detail dt").filter({ hasText: "Genre" }).locator("+ dd")).toHaveText("Adventure");
});

test("opening detail refreshes cached genre names and skips unresolved IDs", async ({ page }) => {
  const genre = example("/genres", "get", 200).data.items[0];
  await page.route("**/api/v1/genres?*", route => {
    const body = example("/genres", "get", 200);
    body.data.items = [genre];
    body.data.pagination.total = 1;
    return route.fulfill({ json: body });
  });
  await page.route("**/api/v1" + path, route => route.fulfill({
    json: { data: { ...movie, genreIds: [genre.id, "00000000-0000-4000-8000-000000000099"] } },
  }));
  await page.goto("/");
  await expect(page.getByRole("combobox", { name: "Thể loại phim" })).toContainText(genre.name);
  genre.name = "Updated Genre";
  await page.getByRole("region", { name: "Kết quả tìm phim" }).getByRole("link", { name: movie.title }).click();
  await expect(page.locator(".film-detail dt").filter({ hasText: "Thể loại" }).locator("+ dd")).toHaveText(genre.name);
});

test("a failed refresh does not present the previous genre name as current", async ({ page }) => {
  const genre = example("/genres", "get", 200).data.items[0];
  await page.route("**/api/v1" + path, route => route.fulfill({ json: { data: { ...movie, genreIds: [genre.id] } } }));
  await page.goto("/");
  await expect(page.getByRole("combobox", { name: "Thể loại phim" })).toContainText(genre.name);
  await page.route("**/api/v1/genres?*", route => route.fulfill({ status: 503, json: {} }));
  await page.getByRole("region", { name: "Kết quả tìm phim" }).getByRole("link", { name: movie.title }).click();
  await expect(page.locator(".film-detail dt").filter({ hasText: "Thể loại" }).locator("+ dd")).toHaveText("Chưa tải được thể loại");
});

test("changing status refreshes a renamed genre without losing the filter", async ({ page }) => {
  const body = example("/genres", "get", 200);
  const genre = body.data.items[0];
  await page.route("**/api/v1/genres?*", route => route.fulfill({ json: body }));
  await page.goto("/?genreId=" + genre.id);
  const filter = page.getByRole("combobox", { name: "Thể loại phim" });
  await expect(filter).toContainText(genre.name);
  genre.name = "Tên mới";
  await page.getByRole("link", { name: "Phim sắp chiếu", exact: true }).click();
  await expect(filter).toContainText(genre.name);
  await expect(filter).toHaveValue(genre.id);
});

test("search keeps the selected genre when returning to a failed refresh", async ({ page }) => {
  const genre = example("/genres", "get", 200).data.items[0];
  await page.goto("/?genreId=" + genre.id);
  const filter = page.getByRole("combobox", { name: "Thể loại phim" });
  await expect(filter).toContainText(genre.name);
  await page.getByRole("region", { name: "Kết quả tìm phim" }).getByRole("link", { name: movie.title }).click();
  await expect(page.locator(".film-detail")).toBeVisible();
  await page.route("**/api/v1/genres?*", route => route.fulfill({ status: 503, json: {} }));
  await page.goBack();
  await expect(filter).toBeDisabled();
  await expect(filter.locator("option:checked")).toHaveText("Chưa tải được thể loại");
  await expect(filter).not.toContainText(genre.name);
  const search = page.getByRole("searchbox", { name: "Tên phim" });
  await search.fill("abc");
  await search.press("Enter");
  await expect(page).toHaveURL(url => url.searchParams.get("q") === "abc" && url.searchParams.get("genreId") === genre.id);
});

test("a malformed genre list does not break the detail page or restore static genres", async ({ page }) => {
  const id = "2d0ff8dc-7b2a-4b36-90f0-4c18bed87d99";
  await page.route("**/api/v1/movies/" + id, route => route.fulfill({ json: { data: { ...movie, id, genreIds: "invalid" } } }));
  await page.goto("/movies/" + id);
  const detail = page.locator(".film-detail");
  await expect(detail).toContainText("Anthony Russo");
  await expect(detail.locator("dt").filter({ hasText: "Thể loại" }).locator("+ dd")).toHaveText("Chưa có thông tin");
});

test("movie detail respects cleared genres and keeps static credits if genre lookup fails", async ({ page }) => {
  const id = "2d0ff8dc-7b2a-4b36-90f0-4c18bed87d99";
  let genreIds;
  await page.route("**/api/v1/movies/" + id, route => route.fulfill({ json: { data: { ...movie, id, genreIds } } }));
  await page.route("**/api/v1/genres?*", route => route.fulfill({ status: 503, json: {} }));
  await page.goto("/movies/" + id);
  const detail = page.locator(".film-detail");
  await expect(detail).toContainText(/Siêu anh hùng/i);
  await page.getByRole("combobox", { name: "Ngôn ngữ" }).selectOption("en");
  await expect(detail.locator("dt").filter({ hasText: "Genre" }).locator("+ dd"))
    .toHaveText("Superhero, Action, Science fiction");
  await page.getByRole("combobox", { name: "Language" }).selectOption("vi");
  await expect(detail).toContainText(/Siêu anh hùng/i);
  genreIds = [];
  await page.reload();
  await expect(detail).toContainText("Anthony Russo");
  await expect(detail.locator("dt").filter({ hasText: "Thể loại" }).locator("+ dd")).toHaveText("Chưa có thông tin");
  genreIds = [example("/genres", "get", 200).data.items[0].id];
  const failed = page.waitForResponse(response => response.url().includes("/genres?") && response.status() === 503);
  await page.reload();
  await failed;
  await expect(detail).toContainText("Anthony Russo");
  await expect(detail).toContainText("Chưa tải được thể loại");
  await expect(detail).not.toContainText(/Siêu anh hùng/i);
});

test("movie detail decodes a valid poster and keeps the detail layout when the image fails", async ({ page }, testInfo) => {
  const body = example("/movies/{movieId}", "get", 200);
  const posterUrl = "https://example.test/ui-regression-poster.png";
  body.data.posterUrl = posterUrl;
  await page.route(`**/api/v1${path}`, route => route.fulfill({ json: body }));
  await page.route(posterUrl, route => route.fulfill({ path: "apps/web/src/features/catalog/popcorn.png" }));
  const response = page.waitForResponse(res => new URL(res.url()).pathname === `/api/v1${path}` && res.ok());
  await page.goto(path);
  expect((await (await response).json()).data.posterUrl).toBe(posterUrl);
  const poster = page.locator("img.film-cover");
  await expect.poll(() => poster.evaluate(img => img.complete && img.naturalWidth > 0)).toBe(true);
  await page.unroute(posterUrl);
  await page.route(posterUrl, route => route.abort());
  await page.reload();
  const fallback = page.locator(".film-cover-placeholder");
  await expect(fallback).toHaveText("Chưa có poster");
  await expect(poster).toHaveCount(0);
  await expect(page.getByRole("link", { name: /Cinema Quận 1.*19:30.*Chọn ghế/ })).toBeVisible();

  for (const width of [360, 768, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    for (const language of ["vi", "en"]) {
      await page.locator(".language-select").selectOption(language);
      for (const theme of ["light", "dark"]) {
        const toggle = page.locator(".theme-toggle-btn");
        const dark = String(theme === "dark");
        if (await toggle.getAttribute("aria-pressed") !== dark) await toggle.click();
        await expect(toggle).toHaveAttribute("aria-pressed", dark);
        await expect(fallback).toHaveText(language === "vi" ? "Chưa có poster" : "Poster unavailable");
        expect(await fallback.evaluate(el => {
          const bounds = el.getBoundingClientRect();
          return bounds.width > 0 && bounds.height > bounds.width && document.documentElement.scrollWidth <= innerWidth;
        })).toBe(true);
        if ((language === "vi") === (theme === "light")) {
          const name = `movie-${width}-${language}-${theme}`;
          await page.locator(".film-detail").screenshot({ path: testInfo.outputPath(`${name}.png`) });
        }
      }
    }
  }
});

test("Now Showing pauses for keyboard focus, resumes on exit and books the visible movie", async ({ page }) => {
  const second = { ...movie, id: "00000000-0000-4000-8000-000000000015", title: "Phim chiếu tiếp theo" };
  await page.route("**/api/v1/movies?*", route => {
    const body = example("/movies", "get", 200);
    body.data.items = [movie, second];
    body.data.pagination.total = 2;
    return route.fulfill({ json: body });
  });
  await page.clock.install();
  await page.goto("/");
  const heading = page.getByRole("heading", { name: "PHIM ĐANG CHIẾU", exact: true });
  await expect(heading).toBeVisible();
  await expect(heading).toHaveText("PHIM ĐANG CHIẾU");
  const carousel = page.getByRole("region", { name: "Phim nổi bật đang chiếu" });
  await expect(carousel.getByRole("button", { name: movie.title, exact: true })).toHaveAttribute("aria-pressed", "true");
  const book = carousel.locator(".film-frame.active a").first();
  await book.focus();
  await page.clock.runFor(5500);
  await expect(book).toBeFocused();
  await expect(book).toHaveAttribute("href", "/book/" + movie.id);
  await page.keyboard.press("Tab");
  await page.clock.runFor(5500);
  await expect(carousel.locator(".film-frame.active a").last()).toBeFocused();
  await page.locator(".language-select").focus();
  await page.clock.runFor(5500);
  await expect(carousel.getByRole("button", { name: second.title, exact: true })).toHaveAttribute("aria-pressed", "true");
  await carousel.getByRole("button", { name: "Phim trước" }).click();
  await expect(carousel.getByRole("button", { name: movie.title, exact: true })).toHaveAttribute("aria-pressed", "true");
  await book.focus();
  await page.clock.runFor(5500);
  await expect(book).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(new RegExp("/book/" + movie.id + "$"));
});

test("homepage filters movie status and genre and restores the selection on reload", async ({ page }) => {
  const genre = example("/genres", "get", 200).data.items[0];
  await page.goto("/");
  const tabs = page.getByRole("navigation", { name: "Trạng thái phim" });
  const now = tabs.getByRole("link", { name: "Phim đang chiếu" });
  const soon = tabs.getByRole("link", { name: "Phim sắp chiếu" });
  const genres = page.getByRole("combobox", { name: "Thể loại phim" });
  const results = page.getByRole("region", { name: "Kết quả tìm phim" });
  await expect(now).toHaveAttribute("aria-current", "true");
  await genres.selectOption(genre.id);
  await expect(page).toHaveURL(new RegExp("genreId=" + genre.id));
  await expect(results.getByRole("link", { name: movie.title })).toBeVisible();
  await soon.click();
  await expect(soon).toHaveAttribute("aria-current", "true");
  await expect(results).toHaveText("Không có phim phù hợp.");
  await page.reload();
  await expect(soon).toHaveAttribute("aria-current", "true");
  await expect(genres).toHaveValue(genre.id);
  await now.click();
  await expect(results.getByRole("link", { name: movie.title })).toBeVisible();
});

test("suggestions support keyboard selection, dismissal and empty results", async ({ page }) => {
  await page.goto("/");
  const search = page.getByRole("searchbox");
  await search.fill("zzzz");
  await expect(page.getByText("Không có gợi ý.")).toBeVisible();
  await search.fill("Mặt");
  await expect(page.getByText("Gợi ý phim")).toBeVisible();
  await search.press("Escape");
  await expect(page.getByText("Gợi ý phim")).toBeHidden();
  await search.fill("Mặt Tr");
  await expect(page.getByText("Gợi ý phim")).toBeVisible();
  await search.press("Tab");
  await page.keyboard.press("Tab");
  await expect(page.locator(".suggestions a")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(new RegExp(path + "$"));
});

for (const width of [360, 768, 1280]) test("mock filters, local time and empty result at " + width, async ({ page }) => {
  await page.setViewportSize({ width, height: 850 });
  await page.goto(path);
  const show = page.getByRole("link", { name: /Cinema Quận 1.*19:30.*Chọn ghế/ });
  await expect(show).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole("searchbox", { name: "Tìm rạp" }).fill("quan 1");
  await expect(show).toBeVisible();
  await page.getByLabel("Tìm rạp").fill("khong co");
  await expect(show).toBeHidden();
  await page.getByLabel("Tìm rạp").clear();
  await page.getByText(/Bộ lọc giờ/).click();
  await page.getByLabel("Từ giờ").fill("19:00");
  await expect.poll(() => new URL(page.url()).searchParams.get("fromTime")).toBe("19:00");
  await page.getByLabel("Đến giờ").fill("18:00");
  await expect(page.getByText("Giờ kết thúc phải sau giờ bắt đầu.")).toBeVisible();
  await page.getByLabel("Đến giờ").fill("20:00");
  await page.getByLabel("Định dạng").selectOption("2D");
  await expect(page).toHaveURL(/format=2D/);
  await expect(show).toBeVisible();
  await page.getByLabel("Định dạng").selectOption("IMAX");
  await expect(page.getByText("Chưa có suất chiếu mở bán.")).toBeVisible();
  await page.getByRole("button", { name: "Xóa bộ lọc" }).click();
  await expect(show).toBeVisible();
});

test("groups every page and keeps the selected date on reload", async ({ page }) => {
  await page.route("**/api/v1/showtimes?*", route => {
    const body = structuredClone(example("/showtimes", "get", 200));
    const query = new URL(route.request().url()).searchParams;
    expect(query.get("movieId")).toBe(movie.id);
    const number = Number(query.get("page"));
    body.data.pagination = { page: number, pageSize: 1, total: 2 };
    body.data.items = [{ ...body.data.items[0], startsAt: '2026-12-2' + number + 'T12:30:00Z' }];
    return route.fulfill({ json: body });
  });
  await page.goto(path + "?format=2D");
  await page.getByRole("button", { name: /22\/12/ }).click();
  await expect(page).toHaveURL(/format=2D&date=2026-12-22/);
  await page.reload();
  await expect(page.getByRole("button", { name: /22\/12/ })).toHaveAttribute("aria-pressed", "true");
});

test("cinema first narrows the schedule and opens seats", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Rạp chiếu" }).first().click();
  await expect(page).toHaveURL(/\/cinema$/);
  await page.getByLabel("Tìm rạp").fill("quan 1");
  await page.getByRole("link", { name: /Cinema Quận 1/ }).click();
  await expect(page).toHaveURL(new RegExp(cinema.id));
  await page.getByLabel("Tìm phim tại rạp").fill("zzz");
  await expect(page.getByText("Không có phim phù hợp.")).toBeVisible();
  await page.getByLabel("Tìm phim tại rạp").clear();
  await page.getByRole("link", { name: /19:30.*Chọn ghế/ }).click();
  await expect(page).toHaveURL(/\/seats$/);
});

test("quick booking clears dependent choices and opens seats", async ({ page }) => {
  await page.goto("/");
  const bar = page.getByRole("form", { name: "Đặt vé nhanh" });
  const catalog = page.getByRole("heading", { name: "Phim tại rạp", exact: true });
  const featured = page.getByRole("heading", { name: "PHIM ĐANG CHIẾU", exact: true });
  const lookup = page.getByRole("heading", { name: "Tra cứu vé đã đặt", exact: true });
  const [featuredBox, barBox, catalogBox, lookupBox] = await Promise.all(
    [featured, bar, catalog, lookup].map(element => element.boundingBox()),
  );
  expect(featuredBox.y + featuredBox.height).toBeLessThan(barBox.y);
  expect(barBox.y + barBox.height).toBeLessThan(catalogBox.y);
  expect(catalogBox.y + catalogBox.height).toBeLessThan(lookupBox.y);
  const submit = bar.getByRole("button", { name: /Chọn ghế/ });
  await expect(submit).toBeDisabled();
  await bar.getByLabel("Phim").selectOption(movie.id);
  await bar.getByLabel("Rạp").selectOption(cinema.id);
  await bar.getByLabel("Ngày chiếu").selectOption({ index: 1 });
  await bar.getByLabel("Giờ chiếu").selectOption({ index: 1 });
  await expect(submit).toBeEnabled();
  await bar.getByLabel("Ngày chiếu").selectOption("");
  await expect(submit).toBeDisabled();
  await bar.getByLabel("Ngày chiếu").selectOption({ index: 1 });
  await bar.getByLabel("Giờ chiếu").selectOption({ index: 1 });
  await submit.click();
  await expect(page).toHaveURL(/\/seats$/);
});

test("public schedule requests one server-filtered page at a time", async ({ page }) => {
  const requests = [];
  await page.route("**/api/v1/showtimes?*", route => {
    const params = new URL(route.request().url()).searchParams;
    requests.push(Object.fromEntries(params));
    const body = example("/showtimes", "get", 200);
    const pageNumber = Number(params.get("page"));
    body.data.pagination = { page: pageNumber, pageSize: 20, total: params.has("format") ? 1 : 21 };
    return route.fulfill({ json: body });
  });
  await page.goto("/schedule");
  await expect(page.getByRole("heading", { name: "Lịch chiếu", exact: true })).toBeVisible();
  expect(requests).toEqual([{ page: "1", pageSize: "20" }]);
  await page.getByRole("button", { name: "Trang sau" }).click();
  await expect(page).toHaveURL(/page=2/);
  await page.getByLabel("Định dạng").selectOption("2D");
  await expect(page).toHaveURL(/format=2D$/);
  expect(requests).toEqual([
    { page: "1", pageSize: "20" },
    { page: "2", pageSize: "20" },
    { format: "2D", page: "1", pageSize: "20" },
  ]);
  await expect(page.getByRole("navigation", { name: "Phân trang" })).toHaveCount(0);
});

test("catalog and schedule relabel their controls when switching between VI and EN", async ({ page }) => {
  const durationMinutes = 118;
  await page.route("**/api/v1/movies?*", route => {
    const body = example("/movies", "get", 200);
    body.data.items = [{ ...movie, durationMinutes }];
    body.data.pagination = { page: 1, pageSize: 1, total: 2 };
    return route.fulfill({ json: body });
  });
  await page.goto("/");
  const movieMeta = page.locator(".movie-grid .movie-card-meta").first();
  const pager = page.locator("nav.pager");
  await expect(movieMeta).toContainText(`${durationMinutes} phút`);
  await expect(pager).toContainText("Trang 1/2");
  await page.getByRole("combobox", { name: "Ngôn ngữ" }).selectOption("en");
  await expect(movieMeta).toContainText(`${durationMinutes} min`);
  await expect(pager).toContainText("Page 1/2");
  await page.goto("/schedule");
  await expect(page.getByRole("combobox", { name: "Movie", exact: true })).toBeVisible();
  await expect(page.locator("nav.pager")).toHaveCount(0);
  await page.getByRole("combobox", { name: "Language" }).selectOption("vi");
  await expect(page.getByRole("combobox", { name: "Phim", exact: true })).toBeVisible();
  await expect(page.locator("nav.pager")).toHaveCount(0);
});

test("cinema directory hides venues without a showtime", async ({ page }) => {
  await page.route("**/api/v1/cinemas?*", route => {
    const body = structuredClone(example("/cinemas", "get", 200));
    body.data.items.push({ ...cinema, id: "empty", name: "Rạp trống" });
    body.data.pagination.total++;
    return route.fulfill({ json: body });
  });
  await page.goto("/cinemas");
  await expect(page.getByRole("link", { name: /Cinema Quận 1/ })).toBeVisible();
  await expect(page.getByText("Rạp trống")).toHaveCount(0);
});

for (const width of [360, 768, 1280]) {
  test(`VI/EN catalog and schedule keep accessible labels and fit at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    await page.route("**/api/v1/movies?*", route => {
      const body = structuredClone(example("/movies", "get", 200));
      body.data.items[0].durationMinutes = 123;
      body.data.pagination = { page: 1, pageSize: 20, total: 21 };
      return route.fulfill({ json: body });
    });
    const fits = async () => {
      await page.evaluate(() => document.fonts.ready);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    };
    await page.goto("/");
    const language = page.getByRole("combobox", { name: "Ngôn ngữ" });
    const featuredHeading = page.locator(".now-showing-title h2");
    await expect(featuredHeading).toHaveText("PHIM ĐANG CHIẾU");
    await expect(page.getByText("Trang 1/2", { exact: true })).toBeVisible();
    await expect(page.getByRole("combobox", { name: "Thể loại phim" }).getByRole("option", { name: "Phiêu lưu", exact: true })).toBeAttached();
    await language.focus();
    await language.selectOption("en");
    await expect(page.getByRole("combobox", { name: "Language" })).toBeFocused();
    await expect(page).toHaveTitle("Starlight Cinema | Movies and showtimes");
    await expect(page.getByRole("combobox", { name: "Movie genre" }).getByRole("option", { name: "Adventure", exact: true })).toBeAttached();
    await expect(page.getByRole("heading", { name: "NOW SHOWING", exact: true })).toBeVisible();
    await expect(featuredHeading).toHaveText("NOW SHOWING");
    const banner = page.locator(".film-frame.active");
    const card = page.locator(".movie-grid li").filter({ hasText: movie.title }).first();
    const checkDuration = async (expected, previous) => {
      for (const place of [banner.locator(".film-meta"), card.locator(".movie-card-meta")]) {
        await expect(place).toBeVisible();
        await expect(place).toContainText(expected);
        await expect(place).not.toContainText(previous);
      }
    };
    await expect(banner.getByRole("heading")).toHaveText(movie.title);
    await expect(card.getByRole("heading")).toHaveText(movie.title);
    await checkDuration("123 min", "123 phút");
    await expect(page.getByRole("navigation", { name: "Pagination" })).toContainText("Page 1/2");
    await fits();

    await page.getByRole("combobox", { name: "Language" }).selectOption("vi");
    await expect(page).toHaveTitle("Starlight Cinema | Phim và lịch chiếu");
    await expect(featuredHeading).toHaveText("PHIM ĐANG CHIẾU");
    await checkDuration("123 phút", "123 min");
    await expect(page.getByText("Trang 1/2", { exact: true })).toBeVisible();
    await language.selectOption("en");
    await page.goto("/schedule");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.getByRole("combobox", { name: "Movie", exact: true })).toBeVisible();
    await fits();
    await page.getByRole("combobox", { name: "Language" }).selectOption("vi");
    await expect(page.getByRole("combobox", { name: "Phim", exact: true })).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("lang", "vi");
    await fits();
  });
}
