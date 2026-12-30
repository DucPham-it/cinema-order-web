import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";

test("Admin provisions catalog and schedules a draft against the real API", async ({ request, page }) => {
  test.skip(process.env.E2E_OPERATIONS_ENABLED !== "1", "Enable with the operations fixture and initialized Compose stack");
  const password = process.env.TEST_SEED_PASSWORD;
  expect(password?.length).toBeGreaterThanOrEqual(8);
  async function loginAs(email) {
    const login = await request.post("/api/v1/auth/login", { data: { email, password } });
    expect(login.status()).toBe(200);
    const { accessToken, user } = (await login.json()).data;
    return { headers: { Authorization: "Bearer " + accessToken }, cinemaId: user.cinemaId };
  }

  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill("admin@cinema.example");
  await page.getByLabel("Mật khẩu", { exact: true }).fill(password);
  const loggedIn = page.waitForResponse(r => r.url().endsWith("/auth/login"));
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  const headers = { Authorization: "Bearer " + (await (await loggedIn).json()).data.accessToken };
  await page.waitForURL(url => url.pathname !== "/login");
  await page.goto("/admin/catalog");
  const manager = await loginAs("manager@cinema.example");
  const otherManager = await loginAs("manager02@cinema.example");
  const suffix = randomUUID();
  const resources = [];

  async function write(path, data) {
    const tabs = { cinemas: "Rạp", auditoriums: "Phòng", seats: "Ghế", genres: "Thể loại", movies: "Phim",
      "price-rules": "Giá vé", combos: "Combo" };
    const schedule = path === "/operations/showtimes";
    if (schedule) await page.goto(path);
    else await page.getByRole("button", { name: tabs[path.split("/").pop()], exact: true }).click();
    await page.getByRole("button", { name: schedule ? "Tạo suất" : "Thêm mới", exact: true }).click();
    for (const [key, value] of Object.entries(data)) {
      if (value === null) continue;
      const field = page.locator(`form [name="${key}"]`).last();
      if (await field.evaluate(el => el.tagName === "SELECT")) {
        await field.selectOption(Array.isArray(value) ? value : String(value));
      } else if (key === "startsAt") {
        await field.fill(new Date(Date.parse(value) + 7 * 3600000).toISOString().slice(0, 19));
      } else await field.fill(String(value));
    }
    const created = page.waitForResponse(r => r.url().endsWith("/api/v1" + path) && r.request().method() === "POST");
    await page.getByRole("button", { name: schedule ? "Lưu suất" : "Lưu", exact: true }).click();
    const response = await created;
    expect(response.status()).toBe(201);
    const result = (await response.json()).data;
    resources.push(`${path}/${result.id}`);
    return result;
  }

  try {
    const cinema = await write("/admin/cinemas", { name: "E2E " + suffix, address: "Test", status: "active" });
    const room = await write("/admin/auditoriums", { cinemaId: cinema.id, name: "A", status: "active" });
    await write("/admin/seats", {
      auditoriumId: room.id, rowLabel: "A", seatNumber: 1, segmentNo: 1, kind: "standard", x: 1, y: 1, isActive: true,
    });
    const genre = await write("/admin/genres", { name: "E2E genre " + suffix });
    const movieBody = {
      title: "E2E movie " + suffix, slug: suffix, synopsis: "", posterUrl: null,
      durationMinutes: 90, ageRating: "P", releaseDate: "2026-01-01", status: "now_showing", genreIds: [genre.id],
    };
    const movie = await write("/admin/movies", movieBody);
    const moviePath = `/api/v1/admin/movies/${movie.id}`;
    for (const path of [
      moviePath, `/api/v1/admin/genres/${genre.id}`, `/api/v1/admin/auditoriums/${room.id}`,
      `/api/v1/admin/cinemas/${cinema.id}`,
    ]) {
      const blocked = await request.delete(path, { headers });
      expect(blocked.status(), path).toBe(409);
      expect((await blocked.json()).error.code).toBe("RESOURCE_REFERENCED");
    }
    expect((await (await request.get(moviePath, { headers })).json()).data.genreIds).toEqual([genre.id]);
    const price = await write("/admin/price-rules", { cinemaId: cinema.id, amountVnd: 0, seatKind: "standard", format: "2D", active: true });
    expect(price.amountVnd).toBe(0);
    await write("/admin/combos", { cinemaId: cinema.id, name: "Popcorn", priceVnd: 10_000, active: true });
    const startsAt = new Date(Date.now() + 86_400_000).toISOString();
    const showtime = await write("/operations/showtimes", { movieId: movie.id, auditoriumId: room.id, startsAt, format: "2D" });
    expect(showtime).toMatchObject({ cinemaId: cinema.id, status: "draft" });
    await page.goto("/admin/catalog");
    await page.getByRole("button", { name: "Phim", exact: true }).click();
    await page.getByRole("row").filter({ hasText: movie.title }).getByRole("button", { name: "Sửa" }).click();
    await page.getByLabel("Tên phim").fill("E2E movie updated");
    await page.getByRole("button", { name: "Lưu", exact: true }).click();
    await expect(page.getByRole("cell", { name: "E2E movie updated", exact: true })).toBeVisible();
    await page.goto("/operations/reports");
    await page.getByLabel("Nhóm theo").selectOption("cinema");
    await page.getByRole("button", { name: "Xem báo cáo" }).click();
    await expect(page.getByRole("heading", { name: /Tổng kỳ.*theo rạp/ })).toBeVisible();
    const detail = await request.get(`/api/v1/admin/movies/${movie.id}`, { headers });
    expect((await detail.json()).data).toMatchObject({ title: "E2E movie updated", genreIds: [genre.id] });
    const localDay = (date) => date.toLocaleDateString("sv-SE", { timeZone: "Asia/Ho_Chi_Minh" });
    const day = localDay(new Date(startsAt));
    const reportPath = `/api/v1/operations/reports/sales?fromDate=${day}&toDate=${day}`;
    const cinemaReportPath = reportPath + `&cinemaId=${cinema.id}`;
    const report = await request.get(cinemaReportPath, { headers });
    expect(report.status()).toBe(200);
    expect((await report.json()).data.totals).toMatchObject({ capacity: 0, netRevenueVnd: 0 });
    expect((await request.get(cinemaReportPath, { headers: manager.headers })).status()).toBe(403);
    expect((await request.get(`/api/v1/admin/movies/${movie.id}`, { headers: manager.headers })).status()).toBe(403);

    // The Compose seed has reportable screenings in cinema 1 and none in cinema 2.
    const yesterday = localDay(new Date(Date.now() - 86_400_000));
    const groupedPath = `/api/v1/operations/reports/sales?fromDate=${yesterday}&toDate=${day}&groupBy=cinema`;
    expect(manager.cinemaId).toBeTruthy();
    expect(otherManager.cinemaId).toBeTruthy();
    expect(otherManager.cinemaId).not.toBe(manager.cinemaId);
    const scoped = await request.get(groupedPath, { headers: manager.headers });
    expect(scoped.status()).toBe(200);
    const reportForCinema = (await scoped.json()).data;
    expect(reportForCinema.items.map((item) => item.cinemaId)).toEqual([manager.cinemaId]);
    expect(reportForCinema.totals.capacity).toBeGreaterThan(0);
    const emptyScope = await request.get(groupedPath, { headers: otherManager.headers });
    expect(emptyScope.status()).toBe(200);
    expect((await emptyScope.json()).data).toMatchObject({
      items: [], pagination: { total: 0 }, totals: { capacity: 0, netRevenueVnd: 0, issuedTicketCount: 0 },
    });

    await page.goto("/operations/showtimes");
    const draft = page.getByRole("row").filter({ hasText: "E2E movie updated" });
    await draft.getByRole("button", { name: "Sửa" }).click();
    await page.getByLabel("Định dạng").selectOption("3D");
    await page.getByRole("button", { name: "Lưu suất" }).click();
    await expect(draft).toContainText("3D");
    await draft.getByRole("button", { name: "Xóa" }).click();
    await page.getByRole("button", { name: "Xác nhận", exact: true }).click();
    await expect(draft).toHaveCount(0);
    resources.pop(); // The UI deleted the last resource (the draft).

    const detach = await request.put(moviePath, { headers, data: { ...movieBody, genreIds: [] } });
    expect(detach.status()).toBe(200);
    const repeatDelete = await request.delete(moviePath, { headers });
    expect(repeatDelete.status()).toBe(200);
    resources.splice(resources.indexOf(`/admin/movies/${movie.id}`), 1);
    expect((await request.delete(moviePath, { headers })).status()).toBe(404);
  } finally {
    for (const resource of resources.reverse()) {
      const path = "/api/v1" + resource;
      if (resource.startsWith("/admin/movies/")) {
        const detail = await request.get(path, { headers });
        if (detail.ok()) {
          const { id, ...movie } = (await detail.json()).data;
          await request.put(path, { headers, data: { ...movie, genreIds: [] } });
        }
      }
      const deleted = await request.delete(path, { headers });
      expect.soft(deleted.status(), resource).toBe(200);
    }
  }
});
