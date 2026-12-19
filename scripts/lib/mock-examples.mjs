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
  for (const status of [404, 409, 422, 429]) {
    const error = paths[checkIn].post.responses[status]?.content?.["application/json"]?.example;
    assert.equal(error?.statusCode, status, "Missing check-in error example " + status);
    assert.ok(error.error.code);
  }
}
