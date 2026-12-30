import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { createAccountFormFixtures } from "./mock-account-forms.mjs";
import { createMockSeatHolds } from "./mock-seat-holds.mjs";
import { createMockBookingPayments } from "./mock-booking-payments.mjs";

const basePath = "/api/v1";
const allowedOrigin = process.env.WEB_ORIGIN ?? "http://localhost:5173";
const corePort = Number(process.env.MOCK_CORE_PORT ?? 4010);
const services = { core: corePort, payment: corePort + 1, notification: corePort + 2 };
const accountFormFixtures = process.env.MOCK_ACCOUNT_FORMS === "1" ? createAccountFormFixtures() : null;

// Apply list filters to the matching examples. Explicit __status returns the original example.
function listExample(url, example, movieDetails) {
  const path = url.pathname.slice(basePath.length);
  if (!["/movies", "/movies/suggestions", "/showtimes", "/cinemas", "/me/bookings"].includes(path)) return example;
  const result = structuredClone(example);
  const query = url.searchParams;
  const q = query.get("q")?.trim().toLocaleLowerCase("vi");
  const items = result.data.items.filter(item => {
    if (path === "/me/bookings") return !query.get("status") || item.status === query.get("status");
    if (path === "/movies") {
      const status = query.get("status");
      const genreId = query.get("genreId");
      if (status && item.status !== status) return false;
      if (genreId && (item.id !== movieDetails?.id || !movieDetails.genreIds.includes(genreId))) return false;
    }
    if (path !== "/showtimes") return !q || item.title?.toLocaleLowerCase("vi").includes(q);
    if (["movieId", "cinemaId", "format"].some(key => query.get(key) && query.get(key) !== item[key])) return false;
    const [date, time] = new Intl.DateTimeFormat("sv-SE", {
      timeZone: "Asia/Ho_Chi_Minh", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
    }).format(new Date(item.startsAt)).split(" ");
    return (!query.get("date") || query.get("date") === date)
      && time >= (query.get("fromTime") || "00:00") && time < (query.get("toTime") || "24:00");
  });
  const page = Math.max(1, Number(query.get("page")) || 1);
  const pageSize = Math.max(1, Number(query.get("pageSize")) || result.data.pagination?.pageSize || 5);
  if (result.data.pagination) result.data.pagination = { page, pageSize, total: items.length };
  result.data.items = items.slice((page - 1) * pageSize, page * pageSize);
  return result;
}

function loadContract(service) {
  const contract = new URL(`../contracts/openapi.${service}.json`, import.meta.url);
  return JSON.parse(readFileSync(contract, "utf8")).paths;
}

function loadRoutes(paths) {
  return Object.entries(paths).flatMap(([path, methods]) => {
    const parts = path.split("/");
    const pattern = parts.map((part) => {
      if (part.startsWith("{")) return "[^/]+";
      return part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    });
    const staticSegments = parts.filter((part) => part && !part.startsWith("{")).length;
    const matcher = new RegExp(`^${basePath}${pattern.join("/")}/?$`);

    return Object.entries(methods).map(([method, operation]) => ({
      method: method.toUpperCase(),
      matcher,
      staticSegments,
      responses: operation.responses,
    }));
  }).sort((left, right) => right.staticSegments - left.staticSegments);
}

for (const [service, port] of Object.entries(services)) {
  const paths = loadContract(service);
  const routes = loadRoutes(paths);
  const seatHolds = service === "core" ? createMockSeatHolds(paths) : null;
  const bookingPayments = seatHolds ? createMockBookingPayments(paths, seatHolds.getHold) : null;
  const movieDetails = paths["/movies/{movieId}"]?.get.responses["200"].content["application/json"].example?.data;
  const server = createServer(async (req, res) => {
    const url = new URL(req.url, `http://localhost:${port}`);
    if (req.headers.origin === allowedOrigin) {
      res.setHeader("Access-Control-Allow-Origin", allowedOrigin);
      res.setHeader("Access-Control-Allow-Credentials", "true");
      res.setHeader("Vary", "Origin");
    }
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", [
      "Content-Type", "Authorization", "Idempotency-Key", "X-Guest-Session", "X-Hold-Token",
      "X-Booking-Code", "X-API-Key", "X-Webhook-Timestamp", "X-Webhook-Signature",
    ].join(", "));
    res.setHeader("Cache-Control", "no-store");
    if (req.method === "OPTIONS") return res.writeHead(204).end();

    const route = routes.find(({ method, matcher }) => req.method === method && matcher.test(url.pathname));
    const mockStatus = url.searchParams.get("__status");
    if (service === "core" && accountFormFixtures && !mockStatus) {
      try { if (await accountFormFixtures(req, res, url.pathname.slice(basePath.length))) return; }
      catch { res.writeHead(500, { "Content-Type": "application/json" }).end(JSON.stringify({ success: false, statusCode: 500, message: "Mock fixture failed" })); return; }
    }
    const path = url.pathname.slice(basePath.length);
    if (seatHolds && !mockStatus && await seatHolds.handle(req, res, path)) return;
    if (bookingPayments && !mockStatus && await bookingPayments(req, res, path)) return;
    req.resume();
    const defaultStatus = route && Object.keys(route.responses).find((code) => code.startsWith("2"));
    const status = defaultStatus && route.responses[mockStatus] ? mockStatus : defaultStatus;
    const example = route?.responses[status]?.content["application/json"]?.example;
    res.setHeader("Content-Type", "application/json; charset=utf-8");

    if (!example) {
      res.writeHead(404).end(JSON.stringify({
        success: false, statusCode: 404, message: "Không tìm thấy endpoint mock",
        error: { code: "NOT_FOUND", details: [] }, requestId: "mock",
      }));
      return;
    }

    const cookieExample = route.responses[status].headers?.["Set-Cookie"]?.example;
    if (cookieExample) res.setHeader("Set-Cookie", cookieExample);
    const body = service === "core" && !mockStatus && req.method === "GET" && status === "200"
      ? listExample(url, example, movieDetails) : example;
    res.writeHead(Number(status)).end(JSON.stringify(body));
  });
  server.listen(port, "127.0.0.1", () => process.stdout.write(`Mock ${service}: http://localhost:${port}${basePath}\n`));
}
