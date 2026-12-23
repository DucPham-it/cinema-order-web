import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";

test("N2 Admin provisions catalog and schedules a draft against the real API", async ({ request }) => {
  test.skip(process.env.W3_N2_E2E !== "1", "Enable after the N2 modules and test seed are wired into Compose");
  const password = process.env.W3_SEED_PASSWORD;
  expect(password?.length).toBeGreaterThanOrEqual(8);
  async function loginAs(email) {
    const login = await request.post("/api/v1/auth/login", { data: { email, password } });
    expect(login.status()).toBe(200);
    const { accessToken, user } = (await login.json()).data;
    return { headers: { Authorization: "Bearer " + accessToken }, cinemaId: user.cinemaId };
  }

  const { headers } = await loginAs("admin@cinema.example");
  const manager = await loginAs("manager@cinema.example");
  const otherManager = await loginAs("manager02@cinema.example");
  const suffix = randomUUID();
  const resources = [];

  async function write(path, data) {
    const response = await request.post("/api/v1" + path, { data, headers });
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
    const movie = await write("/admin/movies", {
      title: "E2E movie " + suffix, slug: suffix, synopsis: "", posterUrl: null,
      durationMinutes: 90, ageRating: "P", releaseDate: "2026-01-01", status: "now_showing", genreIds: [],
    });
    const price = await write("/admin/price-rules", { cinemaId: cinema.id, amountVnd: 0, seatKind: "standard", format: "2D", active: true });
    expect(price.amountVnd).toBe(0);
    await write("/admin/combos", { cinemaId: cinema.id, name: "Popcorn", priceVnd: 10_000, active: true });
    const startsAt = new Date(Date.now() + 86_400_000).toISOString();
    const showtime = await write("/operations/showtimes", { movieId: movie.id, auditoriumId: room.id, startsAt, format: "2D" });
    expect(showtime).toMatchObject({ cinemaId: cinema.id, status: "draft" });
    const updated = await request.put(`/api/v1/admin/movies/${movie.id}`, {
      headers, data: { ...movie, title: "E2E movie updated" },
    });
    expect(updated.status()).toBe(200);
    const detail = await request.get(`/api/v1/admin/movies/${movie.id}`, { headers });
    expect((await detail.json()).data.title).toBe("E2E movie updated");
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
  } finally {
    for (const resource of resources.reverse()) {
      const deleted = await request.delete("/api/v1" + resource, { headers });
      expect.soft(deleted.status(), resource).toBe(200);
    }
  }
});
