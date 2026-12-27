import { randomBytes, randomInt, randomUUID } from "node:crypto";
import { createBookingBodySchema } from "../packages/contracts/schemas/booking-tickets.js";

const alphabet = "ABCDEFGHJKMNPQRTUVWXY346789";
const ticketCode = () => Array.from({ length: 8 }, () => alphabet[randomInt(alphabet.length)]).join("");

async function readBody(req) {
  let text = "";
  for await (const chunk of req) {
    text += chunk;
    if (text.length > 8192) return null;
  }
  try { return JSON.parse(text); } catch { return null; }
}

// Runtime fixtures for the local demo only. Explicit __status requests still
// serve the unchanged OpenAPI examples in mock.mjs.
export function createMockBookingPayments(paths, getHold) {
  const example = (path, method, status) =>
    paths[path][method].responses[status].content["application/json"].example.data;
  const stock = example("/showtimes/{showtimeId}/seats", "get", 200).seats;
  const catalog = example("/cinemas/{cinemaId}/combos", "get", 200).items;
  const snapshot = example("/bookings/lookup", "post", 200).showtime;
  const orders = new Map();
  const byHold = new Map();
  const byCode = new Map();

  return async function handle(req, res, path) {
    const send = (status, data) => {
      res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" }).end(JSON.stringify({
        success: true, statusCode: status, message: "OK", data,
      }));
      return true;
    };
    const fail = (status, code) => {
      res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" }).end(JSON.stringify({
        success: false, statusCode: status, message: code, error: { code, details: [] }, requestId: "mock",
      }));
      return true;
    };
    function updateExpiry(order) {
      if (order.status === "pending_payment" && Date.parse(order.expiresAt) <= Date.now()) order.status = "expired";
    }
    function issueTickets(order) {
      order.status = "confirmed";
      order.confirmedAt = new Date().toISOString();
      order.tickets = order.seats.map(({ seatLabel }) => ({ id: randomUUID(), seatLabel, status: "valid", qrToken: ticketCode() }));
    }
    function detail(order, guest) {
      updateExpiry(order);
      const { paymentId, bookingCode, contact, ...data } = order;
      return { ...data, contact: guest ? { name: "Guest", email: "g***@example.test", phone: "******0000" } : contact };
    }

    if (req.method === "POST" && path === "/bookings") {
      const input = createBookingBodySchema.safeParse(await readBody(req));
      if (!input.success) return fail(422, "VALIDATION_ERROR");
      const { holdId, holdVersion, contact, combos } = input.data;
      const hold = getHold(holdId);
      if (!hold || Date.parse(hold.expiresAt) <= Date.now()) return fail(409, "HOLD_EXPIRED");
      if (hold.holdToken ? req.headers["x-hold-token"] !== hold.holdToken : !req.headers.authorization) {
        return fail(403, "FORBIDDEN");
      }
      if (hold.version !== holdVersion) return fail(409, "HOLD_VERSION_CONFLICT");
      const selected = (combos ?? []).map(item => ({ ...item, combo: catalog.find(combo => combo.id === item.comboId) }));
      if (selected.some(item => !item.combo)) return fail(422, "VALIDATION_ERROR");
      let order = byHold.get(holdId);
      if (!order) {
        const seats = hold.seatIds.map(id => stock.find(seat => seat.id === id))
          .map(({ id, label, kind, priceVnd }) => ({ seatId: id, seatLabel: label, seatKind: kind, priceVnd }));
        const items = selected.map(({ comboId, quantity, combo }) => ({
          comboId, quantity, name: combo.name, unitPriceVnd: combo.priceVnd,
        }));
        const ticketSubtotalVnd = seats.reduce((total, seat) => total + seat.priceVnd, 0);
        const comboSubtotalVnd = items.reduce((total, item) => total + item.quantity * item.unitPriceVnd, 0);
        order = {
          id: randomUUID(), bookingCode: hold.holdToken ? randomBytes(32).toString("base64url") : null,
          showtimeId: hold.showtimeId, showtime: snapshot, contact, status: "pending_payment",
          createdAt: new Date().toISOString(), expiresAt: hold.expiresAt, seats, combos: items,
          ticketSubtotalVnd, comboSubtotalVnd, totalVnd: ticketSubtotalVnd + comboSubtotalVnd,
          tickets: [], confirmedAt: null, cancelledAt: null,
        };
        if (!order.totalVnd) issueTickets(order);
        orders.set(order.id, order);
        byHold.set(holdId, order);
        if (order.bookingCode) byCode.set(order.bookingCode, order);
      }
      const { id, bookingCode, status, totalVnd, ticketSubtotalVnd, comboSubtotalVnd, expiresAt, seats, tickets } = order;
      return send(201, { id, bookingCode, status, paymentRequired: status === "pending_payment", totalVnd,
        ticketSubtotalVnd, comboSubtotalVnd, expiresAt, seats, combos: order.combos, tickets, showtime: snapshot });
    }

    if (req.method === "POST" && path === "/bookings/lookup") {
      const sample = example("/bookings", "post", 201).bookingCode;
      const { bookingCode } = await readBody(req) ?? {};
      const order = byCode.get(bookingCode);
      if (order) return send(200, detail(order, true));
      if (bookingCode === sample) return send(200, example("/bookings/lookup", "post", 200));
      return fail(404, "NOT_FOUND");
    }

    const match = /^\/bookings\/([^/]+)(?:\/(payments|cancellations)(?:\/([^/]+)\/simulations)?)?$/.exec(path);
    const order = match && orders.get(match[1]);
    if (!order) return false;
    if (order.bookingCode ? req.headers["x-booking-code"] !== order.bookingCode : !req.headers.authorization) {
      return fail(404, "NOT_FOUND");
    }
    if (!match[2] && req.method === "GET") return send(200, detail(order, false));
    if (req.method !== "POST") return false;
    updateExpiry(order);
    if (order.status !== "pending_payment") return fail(409, "BOOKING_NOT_PAYABLE");
    if (match[2] === "cancellations") {
      order.status = "cancelled";
      order.cancelledAt = new Date().toISOString();
      return send(200, { id: order.id, status: order.status, cancelledAt: order.cancelledAt });
    }
    if (match[2] !== "payments") return false;
    if (!match[3]) {
      order.paymentId ??= randomUUID();
      return send(201, { paymentId: order.paymentId, status: "pending", checkoutPath: "/checkout/payment" });
    }
    if (match[3] !== order.paymentId) return fail(404, "NOT_FOUND");
    const { outcome } = await readBody(req) ?? {};
    if (!["succeeded", "failed"].includes(outcome)) return fail(422, "VALIDATION_ERROR");
    updateExpiry(order);
    if (order.status !== "pending_payment") return fail(409, "PAYMENT_OUTCOME_CONFLICT");
    if (outcome === "succeeded") issueTickets(order);
    else order.status = "payment_failed";
    return send(202, { paymentId: order.paymentId, status: "processing" });
  };
}
