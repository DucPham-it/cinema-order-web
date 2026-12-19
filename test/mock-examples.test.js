import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { checkExamples, checkLinks, checkOperationLinks } from "../scripts/lib/mock-examples.mjs";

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

test("mock validation checks non-default N4 scenarios against the published schema", () => {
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
