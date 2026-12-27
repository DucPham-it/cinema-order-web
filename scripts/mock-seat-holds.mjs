import { randomBytes, randomUUID } from "node:crypto";
import { createHoldBodySchema, updateHoldBodySchema } from "../packages/contracts/schemas/booking-tickets.js";

async function readSelection(req, schema) {
  let content = "";
  for await (const chunk of req) {
    content += chunk;
    if (content.length > 8192) return null;
  }
  try {
    const result = schema.safeParse(JSON.parse(content));
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}

export function createMockSeatHolds(paths) {
  const stock = paths["/showtimes/{showtimeId}/seats"].get.responses[200].content["application/json"].example.data;
  const availableSeats = new Set(stock.seats.filter(seat => seat.status === "available").map(seat => seat.id));
  const holds = new Map();
  const requests = new Map();

  async function handle(req, res, path) {
    const create = req.method === "POST" && /^\/showtimes\/([^/]+)\/holds\/?$/.exec(path);
    const update = req.method === "PATCH" && /^\/holds\/([^/]+)\/?$/.exec(path);
    if (!create && !update) return false;

    function send(status, data) {
      res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" }).end(JSON.stringify(data));
      return true;
    }
    function fail(status, code) {
      return send(status, { success: false, statusCode: status, message: code,
        error: { code, details: [] }, requestId: "mock" });
    }

    const input = await readSelection(req, create ? createHoldBodySchema : updateHoldBodySchema);
    if (!input) return fail(422, "VALIDATION_ERROR");
    if (!input.seatIds.every(id => availableSeats.has(id))) return fail(409, "SEAT_NOT_AVAILABLE");

    const now = Date.now();
    for (const [id, record] of holds) {
      if (Date.parse(record.data.expiresAt) <= now) {
        holds.delete(id);
        requests.delete(record.key);
      }
    }

    if (create) {
      const showtimeId = create[1];
      if (showtimeId !== stock.showtimeId) return fail(404, "NOT_FOUND");
      const key = req.headers["idempotency-key"];
      const previous = key && requests.get(key);
      if (previous) {
        if (input.seatIds.length !== previous.seatIds.length ||
            !input.seatIds.every(id => previous.seatIds.includes(id))) return fail(409, "IDEMPOTENCY_CONFLICT");
        return send(201, { success: true, statusCode: 201, message: "OK", data: previous });
      }
      const data = {
        id: randomUUID(), showtimeId, seatIds: input.seatIds, version: 1,
        expiresAt: new Date(now + 5 * 60_000).toISOString(),
        holdToken: req.headers.authorization ? null : randomBytes(32).toString("base64url"),
      };
      holds.set(data.id, { data, key });
      if (key) requests.set(key, data);
      return send(201, { success: true, statusCode: 201, message: "OK", data });
    }

    const record = holds.get(update[1]);
    if (!record) return fail(404, "NOT_FOUND");
    const { holdToken, ...current } = record.data;
    if (holdToken ? req.headers["x-hold-token"] !== holdToken : !req.headers.authorization) {
      return fail(403, "FORBIDDEN");
    }
    if (current.version !== input.expectedVersion) return fail(409, "HOLD_VERSION_CONFLICT");
    const data = { ...current, seatIds: input.seatIds, version: current.version + 1 };
    record.data = { ...data, holdToken };
    return send(200, { success: true, statusCode: 200, message: "OK", data });
  }
  return { handle, getHold: id => holds.get(id)?.data };
}
