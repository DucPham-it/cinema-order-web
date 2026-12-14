import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { checkExamples, checkLinks } from "../scripts/lib/mock-examples.mjs";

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
