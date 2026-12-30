import { randomBytes } from "node:crypto";
import request from "supertest";
import { expect, test, vi } from "vitest";
import { attendeesResultSchema, checkInResultSchema, salesReportResultSchema } from "../../../packages/contracts/schemas/operations.js";
import { createApp } from "../../../packages/server/http.js";
import { createCredentialCrypto } from "../src/modules/credentials/crypto.js";
import { createOperationsRouter } from "../src/modules/operations/routes.js";
import { createOperationsService } from "../src/modules/operations/service.js";
import { createReportingRouter } from "../src/modules/reporting/routes.js";

const cinemaId = "11111111-1111-4111-8111-111111111111";
const otherCinemaId = "22222222-2222-4222-8222-222222222222";
const ticketId = "33333333-3333-4333-8333-333333333333";
const staff = { role: "staff", id: ticketId, sub: ticketId, cinemaId };
const manager = { ...staff, role: "manager" };
const admin = { ...staff, role: "admin", cinemaId: null };
const credentials = createCredentialCrypto({
  CORE_CREDENTIAL_KEY: randomBytes(32).toString("base64"),
  TICKET_SECRET: randomBytes(32).toString("base64"),
});

const authAs = (user) => ({ authenticate: (req, _res, next) => { req.user = user; next(); } });
const http = (apiRouter) => request(createApp({ apiRouter, serviceName: "operations-reporting-test", logLevel: "silent" }));

test("sales HTTP validates dimensions, constrains Manager scope, and weights report totals", async () => {
  const read = vi.fn().mockResolvedValue({ rows: [
    { group_key: null, group_count: "2", tickets: "80000", combos: "-20000", active: "3", issued: "5", cancelled: "2", capacity: "8" },
    { group_key: cinemaId, label: "Cinema", tickets: "100000", combos: "-50000", active: "1", issued: "2", cancelled: "1", capacity: "2" },
  ] });
  const api = http(createReportingRouter({ db: { raw: read }, auth: authAs(manager) }));
  const path = "/api/v1/operations/reports/sales?fromDate=2026-12-01&toDate=2026-12-31";
  await api.get(path + "&groupBy=price").expect(422);
  await api.get(path + "&cinemaId=" + otherCinemaId).expect(403);
  expect(read).not.toHaveBeenCalled();
  const response = await api.get(path + "&groupBy=cinema&pageSize=1&page=2").expect(200);
  const report = salesReportResultSchema.parse(response.body.data);
  expect(read.mock.calls[0][1]).toEqual(["2026-12-01", "2026-12-31", cinemaId, null, "cinema", 1, 1]);
  expect(report.items).toMatchObject([{ groupKey: cinemaId, cinemaId, movieId: null, date: null, occupancyRate: 0.5 }]);
  expect(report.totals).toMatchObject({ netRevenueVnd: 60000, occupancyRate: 3 / 8, ticketCount: 3, cancelledTicketCount: 2 });
});

test("empty sales result has numeric zero totals and rejects an unsafe money aggregate", async () => {
  const read = vi.fn().mockResolvedValue({ rows: [{ group_count: "0" }] });
  const api = http(createReportingRouter({ db: { raw: read }, auth: authAs(admin) }));
  const path = "/api/v1/operations/reports/sales?fromDate=2026-12-01&toDate=2026-12-31";
  const empty = (await api.get(path).expect(200)).body.data;
  expect(empty).toMatchObject({ items: [], totals: { capacity: 0, occupancyRate: 0, netRevenueVnd: 0 } });
  read.mockResolvedValueOnce({ rows: [{ group_count: 1, tickets: "9007199254740991", combos: "1" }] });
  await api.get(path).expect(500);
});

test("attendees expose only their scoped masked projection", async () => {
  const list = vi.fn().mockResolvedValue({
    items: [{ ticketId, seatLabel: "A1", status: "valid", checkedInAt: null, contactName: "Vân" }],
    pagination: { page: 1, pageSize: 20, total: 1 },
  });
  const service = createOperationsService({ getShowtimeCinema: () => ({ cinemaId }), listAttendees: list }, credentials);
  const page = { page: 1, pageSize: 20 };
  await expect(service.listAttendees(ticketId, page, { ...staff, cinemaId: otherCinemaId })).rejects.toMatchObject({ status: 404 });
  expect(list).not.toHaveBeenCalled();
  const data = attendeesResultSchema.parse(await service.listAttendees(ticketId, page, staff));
  expect(data.items[0].contactNameMasked).toBe("V***");
});

test("check-in accepts the exact window endpoints and refuses used, void or ended tickets", async () => {
  const startsAt = new Date("2026-12-15T10:00:00Z");
  const record = {
    cinemaId, now: new Date(+startsAt - 30 * 60_000), ticket: { status: "valid" },
    booking: { status: "confirmed" }, showtime: { startsAt, endsAt: new Date(+startsAt + 90 * 60_000), status: "on_sale" },
  };
  const write = vi.fn(() => ({ ticketId, seatLabel: "A1", checkedInAt: record.now.toISOString() }));
  const lock = vi.fn((_publicCode, operation) => operation(record, write));
  const service = createOperationsService({ withLockedTicket: lock }, credentials);
  const code = credentials.deriveTicketQrToken("ABCDE");
  expect(checkInResultSchema.parse(await service.checkIn(code.toLowerCase(), staff)).ticketId).toBe(ticketId);
  record.now = new Date(+startsAt + 30 * 60_000);
  await service.checkIn(code, admin);
  expect(write).toHaveBeenCalledTimes(2);
  record.now = new Date(+record.now + 1);
  await expect(service.checkIn(code, staff)).rejects.toMatchObject({ code: "CHECK_IN_WINDOW_CLOSED" });
  record.now = startsAt;
  record.ticket.status = "checked_in";
  await expect(service.checkIn(code, staff)).rejects.toMatchObject({ code: "TICKET_ALREADY_USED" });
  record.ticket.status = "void";
  await expect(service.checkIn(code, staff)).rejects.toMatchObject({ code: "TICKET_NOT_VALID" });
  record.ticket.status = "valid";
  record.showtime.endsAt = startsAt;
  await expect(service.checkIn(code, staff)).rejects.toMatchObject({ code: "CHECK_IN_WINDOW_CLOSED" });
  expect(write).toHaveBeenCalledTimes(2);
});

test("check-in HTTP rejects bodies with additional fields and applies the configured account limiter", async () => {
  const db = { transaction: vi.fn() };
  const api = http(createOperationsRouter({ db, auth: authAs(staff), credentials }));
  for (let i = 0; i < 5; i++) {
    await api.post("/api/v1/ticket-check-ins").send({ qrToken: "AAAAAAAA", cinemaId }).expect(422);
  }
  await api.post("/api/v1/ticket-check-ins").send({ qrToken: "AAAAAAAA" }).expect(429);
  expect(db.transaction).not.toHaveBeenCalled();
});
