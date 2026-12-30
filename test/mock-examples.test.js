import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { once } from "node:events";
import { checkExamples, checkLinks, checkOperationLinks, checkPaymentLinks, sendMockRequests } from "../scripts/lib/mock-examples.mjs";

test("reject a broken reference even when the replacement is a valid UUID", () => {
  const spec = JSON.parse(readFileSync("contracts/openapi.core.json", "utf8"));
  checkLinks(spec);
  spec.paths["/showtimes"].get.responses[200].content["application/json"].example.data.items[0].movieId = crypto.randomUUID();
  assert.throws(() => checkLinks(spec), assert.AssertionError);
});

test("reject malformed UUID examples in request and response schemas", () => {
  const media = { "application/json": { schema: { type: "string", format: "uuid" }, example: "wrong" } };
  for (const op of [{ requestBody: { content: media } }, { responses: { 200: { content: media } } }])
    assert.throws(() => checkExamples({ paths: { "/example": { post: op } } }), /uuid/);
});

test("check-in mock rejects unrelated ticket IDs and missing error examples", () => {
  const spec = JSON.parse(readFileSync("contracts/openapi.core.json", "utf8"));
  checkOperationLinks(spec);
  const responses = spec.paths["/ticket-check-ins"].post.responses;
  const ticket = responses[201].content["application/json"].example.data;
  const original = ticket.ticketId;
  ticket.ticketId = crypto.randomUUID();
  assert.throws(() => checkOperationLinks(spec), /ticket IDs differ/);
  ticket.ticketId = original;
  delete responses[422].content["application/json"].example;
  assert.throws(() => checkOperationLinks(spec), /Missing check-in error example 422/);
});

test("check-in fixture falls within the inclusive 30-minute window and before the show ends", () => {
  const spec = JSON.parse(readFileSync("contracts/openapi.core.json", "utf8"));
  const booking = spec.paths["/bookings/lookup"].post.responses[200].content["application/json"].example.data;
  const checked = spec.paths["/ticket-check-ins"].post.responses[201].content["application/json"].example.data;
  const start = Date.parse(booking.showtime.startsAt);
  const windowMs = 30 * 60 * 1000;
  checkOperationLinks(spec);
  for (const offset of [-windowMs, windowMs]) {
    checked.checkedInAt = new Date(start + offset).toISOString();
    checkOperationLinks(spec);
  }
  for (const invalid of ["2026-12-15T02:00:00.000Z", "invalid",
    new Date(start - windowMs - 1).toISOString(), new Date(start + windowMs + 1).toISOString()]) {
    checked.checkedInAt = invalid;
    assert.throws(() => checkOperationLinks(spec), /Check-in outside showtime window/);
  }
  checked.checkedInAt = new Date(start + 60_000).toISOString();
  booking.showtime.endsAt = checked.checkedInAt;
  assert.throws(() => checkOperationLinks(spec), /Check-in outside showtime window/);
});

test("check-in fixture cannot predate booking creation or confirmation", () => {
  const spec = JSON.parse(readFileSync("contracts/openapi.core.json", "utf8"));
  const booking = spec.paths["/bookings/lookup"].post.responses[200].content["application/json"].example.data;
  const checked = spec.paths["/ticket-check-ins"].post.responses[201].content["application/json"].example.data;
  const later = new Date(Date.parse(checked.checkedInAt) + 1).toISOString();
  booking.confirmedAt = later;
  assert.throws(() => checkOperationLinks(spec), /Check-in before booking/);
  booking.confirmedAt = checked.checkedInAt;
  booking.createdAt = later;
  assert.throws(() => checkOperationLinks(spec), /Check-in before booking/);
});

test("mock validation checks non-default Payment scenarios against the published schema", () => {
  for (const [service, path, name, field] of [
    ["core", "/internal/payment-events", "refund.failed", "refundRef"],
    ["payment", "/internal/payments/{paymentId}/simulations", "failed", "outcome"],
  ]) {
    const spec = JSON.parse(readFileSync("contracts/openapi." + service + ".json", "utf8"));
    const body = spec.paths[path].post.requestBody;
    const sample = { paths: { [path]: { post: { requestBody: body } } } };
    const media = body.content["application/json"];
    assert.equal(checkExamples(sample).requests, Object.keys(media.examples).length);
    delete media.examples[name].value[field];
    assert.throws(() => checkExamples(sample), error => error.message.includes(name) && error.message.includes(field));
    media.example = {};
    assert.throws(() => checkExamples(sample), /mixes example and examples/);
  }
});

const loadSpec = service => JSON.parse(readFileSync("contracts/openapi." + service + ".json", "utf8"));
const responseData = (op, status = 200) => op.responses[status].content["application/json"].example.data;

test("HTTP smoke sends every named JSON payload and rejects missing required bodies", async t => {
  const received = [];
  const server = createServer(async (req, res) => {
    let body = "";
    for await (const chunk of req) body += chunk;
    received.push([req.method, req.headers["content-type"], body]);
    res.writeHead(200, { "Content-Type": "application/json" }).end('{"ok":true}');
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => server.close());
  const url = "http://127.0.0.1:" + server.address().port;
  const expected = [];
  for (const [service, path] of [
    ["core", "/internal/payment-events"],
    ["payment", "/internal/payments/{paymentId}/simulations"],
    ["payment", "/internal/payments"],
  ]) {
    const { requestBody } = loadSpec(service).paths[path].post;
    const media = requestBody.content["application/json"];
    const values = media.examples ? Object.values(media.examples).map(e => e.value) : [media.example];
    for (const value of values) expected.push(["POST", "application/json", JSON.stringify(value)]);
    await sendMockRequests(url, "post", requestBody, 200, { ok: true });
  }
  assert.equal(expected.length, 7);
  assert.deepEqual(received, expected);
  for (const media of [{}, { examples: {} }, { examples: { bad: {} } }]) {
    const body = { required: true, content: { "application/json": media } };
    await assert.rejects(sendMockRequests(url, "post", body, 200, { ok: true }), /missing/i);
  }
  assert.equal(received.length, 7);
});

test("reject a shifted Booking schedule even when the check-in shifts with it", () => {
  const core = loadSpec("core");
  const booking = responseData(core.paths["/bookings/lookup"].post);
  booking.showtime.startsAt = "2026-12-21T12:30:00Z";
  booking.showtime.endsAt = "2026-12-21T14:10:00Z";
  responseData(core.paths["/ticket-check-ins"].post, 201).checkedInAt = "2026-12-21T12:15:00Z";
  assert.throws(() => checkLinks(core), /startsAt/);
  for (const key of ["movieId", "cinemaId", "auditoriumId", "endsAt"]) {
    const other = loadSpec("core");
    responseData(other.paths["/showtimes/{showtimeId}"].get)[key] =
      key === "endsAt" ? "2026-12-20T14:11:00Z" : crypto.randomUUID();
    assert.throws(() => checkLinks(other), new RegExp(key));
  }
});

test("successful check-in requires a confirmed booking, valid ticket and open show", () => {
  for (const change of [
    b => { b.status = "cancelled"; },
    b => { b.tickets[0].status = "void"; },
    b => { b.tickets[0].status = "checked_in"; },
    b => { b.showtime.status = "completed"; },
    b => { b.confirmedAt = "2026-12-20T09:59:00Z"; },
  ]) {
    const spec = loadSpec("core");
    change(responseData(spec.paths["/bookings/lookup"].post));
    assert.throws(() => checkOperationLinks(spec), assert.AssertionError);
  }
});

test("ticket seat must match the selected seat even if check-in agrees with the ticket", () => {
  for (const change of [
    (p, b) => {
      b.tickets[0].seatLabel = "A2";
      responseData(p["/ticket-check-ins"].post, 201).seatLabel = "A2";
    },
    (p, b) => { b.seats[0].seatId = crypto.randomUUID(); },
    (p, b) => { b.seats[0].seatLabel = "A2"; },
    p => { responseData(p["/bookings"].post, 201).seats[0].seatLabel = "A2"; },
    p => { responseData(p["/showtimes/{showtimeId}/seats"].get).seats[0].label = "A2"; },
  ]) {
    const spec = loadSpec("core");
    change(spec.paths, responseData(spec.paths["/bookings/lookup"].post));
    assert.throws(() => checkLinks(spec), /seat/i);
  }
});

test("Payment fixtures distinguish the Core attempt ID from the provider ID across all events", () => {
  const core = loadSpec("core"), payment = loadSpec("payment");
  checkPaymentLinks(core, payment);
  const events = core.paths["/internal/payment-events"].post.requestBody.content["application/json"].examples;
  for (const { value } of Object.values(events)) {
    for (const key of ["bookingRef", "attemptRef", "paymentId", "amountVnd", "currency", "type",
      ...(value.type.startsWith("refund.") ? ["refundId", "refundRef", "reason"] : [])]) {
      const old = value[key];
      value[key] = key === "amountVnd" ? old + 1 : crypto.randomUUID();
      assert.throws(() => checkPaymentLinks(core, payment), new RegExp(key));
      value[key] = old;
    }
  }
  const publicPath = "/bookings/{bookingId}/payments/{paymentId}/simulations";
  const publicParam = core.paths[publicPath].post.parameters.find(p => p.name === "paymentId");
  const create = payment.paths["/internal/payments"].post;
  const internalParam = payment.paths["/internal/payments/{paymentId}/refunds"].post.parameters[0];
  const original = publicParam.example;
  publicParam.example = responseData(create, 201).id;
  assert.throws(() => checkPaymentLinks(core, payment), /attemptRef/);
  publicParam.example = original;
  const providerId = internalParam.example;
  internalParam.example = original;
  assert.throws(() => checkPaymentLinks(core, payment), /paymentId/);
  internalParam.example = providerId;
  create.requestBody.content["application/json"].example.bookingRef = crypto.randomUUID();
  assert.throws(() => checkPaymentLinks(core, payment), /bookingRef/);
});
