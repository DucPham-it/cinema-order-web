import assert from "node:assert/strict";
import Ajv from "ajv/dist/2020.js";
import addFormats from "ajv-formats";

// Validate contract fixtures without logging their contents.
export function checkExamples(spec) {
  const ajv = addFormats(new Ajv({ strict: false, validateFormats: true }));
  const validators = new Map();
  const counts = { requests: 0, responses: 0, parameters: 0 };
  function check(media, label, kind) {
    if (media?.examples) {
      assert.equal(media.example, undefined, label + " mixes example and examples");
      for (const [name, entry] of Object.entries(media.examples)) {
        assert.ok(entry?.value !== undefined, label + " missing example value: " + name);
        check({ schema: media.schema, example: entry.value }, label + " " + name, kind);
      }
      return;
    }
    if (media?.example === undefined) return;
    assert.ok(media.schema, label + " missing schema");
    const key = JSON.stringify(media.schema);
    if (!validators.has(key)) validators.set(key, ajv.compile({ ...media.schema, components: spec.components }));
    const validate = validators.get(key);
    if (!validate(media.example)) throw new Error(label + ": " + ajv.errorsText(validate.errors));
    counts[kind]++;
  }
  for (const [path, methods] of Object.entries(spec.paths)) {
    for (const [method, op] of Object.entries(methods)) {
      const label = method + " " + path;
      for (const p of op.parameters ?? []) check(p, label + " " + p.name, "parameters");
      check(op.requestBody?.content?.["application/json"], label, "requests");
      for (const [status, response] of Object.entries(op.responses ?? {}))
        check(response.content?.["application/json"], label + " " + status, "responses");
    }
  }
  return counts;
}

// Send each named scenario for every documented status. Count response
// examples separately from HTTP calls so multiple inputs do not inflate coverage.
export async function sendMockRequests(url, method, requestBody, status, example) {
  const media = requestBody?.content?.["application/json"];
  const bodies = media?.examples
    ? Object.values(media.examples).map(entry => entry?.value)
    : media?.example !== undefined ? [media.example] : [];
  if (requestBody?.required || media?.examples)
    assert.ok(bodies.length && !bodies.includes(undefined), "Missing request example for " + url);
  if (!bodies.length) bodies.push(undefined);
  for (const body of bodies) {
    const result = await fetch(url, {
      method: method.toUpperCase(), signal: AbortSignal.timeout(5000),
      ...(body !== undefined && { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
    });
    assert.equal(result.status, Number(status), method + " " + url);
    assert.deepEqual(await result.json(), example);
  }
  return bodies.length;
}

export function checkLinks({ paths }) {
  const data = (path, method = "get", status = 200) =>
    paths[path][method].responses[status].content["application/json"].example.data;
  const input = (path, method = "post") => paths[path][method].requestBody.content["application/json"].example;
  const movie = data("/movies/{movieId}");
  const show = data("/showtimes").items[0];
  const map = data("/showtimes/{showtimeId}/seats");
  const create = "/showtimes/{showtimeId}/holds";
  const hold = data(create, "post", 201);
  const update = "/holds/{holdId}";
  const patch = data(update, "patch");
  const order = data("/bookings", "post", 201);
  const lookup = data("/bookings/lookup", "post");
  assert.ok(data("/movies").items.some(item => item.id === movie.id));
  assert.ok(data("/cinemas").items.some(item => item.id === show.cinemaId));
  assert.equal(show.movieId, movie.id);
  assert.equal(show.id, map.showtimeId);
  assert.equal(hold.showtimeId, show.id);
  assert.deepEqual(input(create).seatIds, hold.seatIds);
  for (const id of hold.seatIds) assert.ok(map.seats.some(seat => seat.id === id));
  assert.equal(patch.id, hold.id);
  assert.equal(patch.showtimeId, show.id);
  assert.equal(input(update, "patch").expectedVersion, hold.version);
  assert.equal(patch.version, hold.version + 1);
  assert.equal(patch.expiresAt, hold.expiresAt);
  assert.deepEqual(input(update, "patch").seatIds, patch.seatIds);
  for (const id of patch.seatIds) assert.ok(map.seats.some(seat => seat.id === id), "PATCH seat absent from SeatMap");
  // Booking and PATCH are alternative branches from the original hold.
  assert.equal(input("/bookings").holdId, hold.id);
  assert.equal(input("/bookings").holdVersion, hold.version);
  assert.deepEqual(order.seats.map(s => s.seatId), hold.seatIds);
  assert.deepEqual(order.combos.map(c => c.comboId), input("/bookings").combos.map(c => c.comboId));
  assert.equal(lookup.id, order.id);
  assert.equal(lookup.showtimeId, show.id);
  assert.equal(lookup.showtime.id, show.id);
  assert.equal(lookup.totalVnd, order.totalVnd);
  for (const other of [data("/showtimes/{showtimeId}"), lookup.showtime]) {
    for (const key of ["id", "movieId", "cinemaId", "auditoriumId", "startsAt", "endsAt", "status"])
      assert.equal(other[key], show[key], "Showtime mismatch: " + key);
  }

  const labels = hold.seatIds.map(id => map.seats.find(seat => seat.id === id).label);
  for (const booking of [order, lookup]) {
    assert.deepEqual(booking.seats.map(seat => seat.seatId), hold.seatIds, "Booking seat IDs differ from hold");
    assert.deepEqual(booking.seats.map(seat => seat.seatLabel), labels, "Booking seat labels differ from SeatMap");
  }
  assert.deepEqual(lookup.tickets.map(ticket => ticket.seatLabel).sort(), labels.sort(),
    "Ticket seats differ from booking");
}

export function checkOperationLinks({ paths }) {
  const show = paths["/showtimes"].get.responses[200].content["application/json"].example.data.items[0];
  const lookup = paths["/bookings/lookup"].post.responses[200].content["application/json"].example.data;
  const filters = paths["/operations/reports/sales"].get.parameters;
  for (const name of ["cinemaId", "movieId"])
    assert.equal(filters.find(p => p.name === name)?.example, show[name], "Sales filter mismatch: " + name);
  const checkIn = "/ticket-check-ins";
  const op = paths[checkIn].post;
  const token = op.requestBody.content["application/json"].example.qrToken.replace(/[\s-]/g, "").toUpperCase();
  const ticket = lookup.tickets.find(item => item.qrToken === token);
  assert.ok(ticket, "Check-in request does not identify a lookup ticket");
  const checked = op.responses[201].content["application/json"].example.data;
  assert.equal(checked.ticketId, ticket.id, "Check-in and lookup ticket IDs differ");
  assert.equal(checked.seatLabel, ticket.seatLabel);
  assert.equal(lookup.status, "confirmed", "Check-in requires a confirmed booking");
  assert.equal(ticket.status, "valid", "Check-in requires an unused ticket");
  assert.ok(["on_sale", "started"].includes(lookup.showtime.status), "Showtime closed for check-in");
  const checkedAt = Date.parse(checked.checkedInAt);
  const startsAt = Date.parse(lookup.showtime.startsAt);
  const endsAt = Date.parse(lookup.showtime.endsAt);
  // Match the Operations window: inclusive at +/-30 minutes, exclusive at show end.
  assert.ok(Math.abs(checkedAt - startsAt) <= 30 * 60 * 1000 && checkedAt < endsAt,
    "Check-in outside showtime window");
  assert.ok(checkedAt >= Date.parse(lookup.createdAt) && checkedAt >= Date.parse(lookup.confirmedAt),
    "Check-in before booking creation or confirmation");
  assert.ok(Date.parse(lookup.createdAt) <= Date.parse(lookup.confirmedAt), "Confirmation before booking creation");
  for (const status of [404, 409, 422, 429]) {
    const error = paths[checkIn].post.responses[status]?.content?.["application/json"]?.example;
    assert.equal(error?.statusCode, status, "Missing check-in error example " + status);
    assert.ok(error.error.code);
  }
}

// The public paymentId identifies a Core attempt. Payment assigns its own ID.
export function checkPaymentLinks(core, payment) {
  const request = op => op.requestBody.content["application/json"];
  const data = (op, status) => op.responses[status].content["application/json"].example.data;
  const param = (op, name) => op.parameters.find(p => p.in === "path" && p.name === name)?.example;
  const booking = data(core.paths["/bookings"].post, 201);
  const attempt = core.paths["/bookings/{bookingId}/payments"].post;
  const attemptRef = data(attempt, 201).paymentId;
  assert.equal(param(attempt, "bookingId"), booking.id, "Booking path mismatch");
  const publicSimulation = core.paths["/bookings/{bookingId}/payments/{paymentId}/simulations"].post;
  assert.equal(param(publicSimulation, "bookingId"), booking.id, "Simulation bookingId mismatch");
  assert.equal(param(publicSimulation, "paymentId"), attemptRef, "Simulation attemptRef mismatch");
  assert.equal(data(publicSimulation, 202).paymentId, attemptRef, "Simulation response attemptRef mismatch");
  const creation = payment.paths["/internal/payments"].post;
  const created = data(creation, 201);
  const simulation = payment.paths["/internal/payments/{paymentId}/simulations"].post;
  const refund = payment.paths["/internal/payments/{paymentId}/refunds"].post;
  const refundInput = request(refund).example;
  const refundResult = data(refund, 202);
  const expected = { bookingRef: booking.id, attemptRef, amountVnd: booking.totalVnd, currency: "VND" };
  function matches(actual, fields) {
    for (const [key, value] of Object.entries(fields))
      assert.equal(actual[key], value, "Payment fixture mismatch: " + key);
  }
  matches(request(creation).example, expected);
  matches(created, expected);
  for (const op of [simulation, refund])
    assert.equal(param(op, "paymentId"), created.id, "Payment path mismatch: paymentId");
  assert.equal(data(simulation, 202).id, created.id, "Simulation paymentId mismatch");
  matches(refundInput, { amountVnd: booking.totalVnd });
  matches(refundResult, { refundRef: refundInput.refundRef });
  const events = request(core.paths["/internal/payment-events"].post).examples;
  for (const [type, { value }] of Object.entries(events)) {
    matches(value, { ...expected, type, paymentId: created.id });
    if (type.startsWith("refund.")) matches(value, {
      refundId: refundResult.refundId, refundRef: refundInput.refundRef, reason: refundInput.reason,
    });
  }
}
