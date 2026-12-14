import assert from "node:assert/strict";
import Ajv from "ajv/dist/2020.js";
import addFormats from "ajv-formats";

// Validate contract fixtures without logging their contents.
export function checkExamples(spec) {
  const ajv = addFormats(new Ajv({ strict: false, validateFormats: true }));
  const validators = new Map();
  const counts = { requests: 0, responses: 0, parameters: 0 };
  function check(media, label, kind) {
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
