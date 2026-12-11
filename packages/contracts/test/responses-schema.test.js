
import { test } from "vitest";
import assert from "node:assert/strict";
import { z } from "zod";

import {
  successEnvelopeSchema,
  errorDetailSchema,
  errorResponseSchema,
} from "../schemas/responses.js";

const dataSchema = z.strictObject({
  updated: z.literal(true),
});

// ======================================================
// Success envelope
// ======================================================

test("Accepts a valid success envelope", () => {
  const schema = successEnvelopeSchema(
    200,
    dataSchema,
  );

  const result = schema.safeParse({
    success: true,
    statusCode: 200,
    message: "OK",
    data: {
      updated: true,
    },
  });

  assert.equal(result.success, true);
});

test("Rejects an incorrect success status code", () => {
  const schema = successEnvelopeSchema(
    200,
    dataSchema,
  );

  const result = schema.safeParse({
    success: true,
    statusCode: 201,
    message: "OK",
    data: {
      updated: true,
    },
  });

  assert.equal(result.success, false);
});

test("Rejects invalid success data", () => {
  const schema = successEnvelopeSchema(
    200,
    dataSchema,
  );

  const result = schema.safeParse({
    success: true,
    statusCode: 200,
    message: "OK",
    data: {
      updated: false,
    },
  });

  assert.equal(result.success, false);
});

test("Rejects additional success envelope fields", () => {
  const schema = successEnvelopeSchema(
    200,
    dataSchema,
  );

  const result = schema.safeParse({
    success: true,
    statusCode: 200,
    message: "OK",
    data: {
      updated: true,
    },
    refreshToken: "demo-token",
  });

  assert.equal(result.success, false);
});

// ======================================================
// Error envelope
// ======================================================

test("Accepts a valid error envelope", () => {
  const result = errorResponseSchema.safeParse({
    success: false,
    statusCode: 422,
    message: "Dữ liệu không hợp lệ",

    error: {
      code: "VALIDATION_ERROR",

      details: [
        {
          field: "email",
          code: "invalid_format",
        },
      ],
    },

    requestId: "req_demo",
  });

  assert.equal(result.success, true);
});

test("Rejects an error envelope without requestId", () => {
  const result = errorResponseSchema.safeParse({
    success: false,
    statusCode: 500,
    message: "Lỗi hệ thống",

    error: {
      code: "INTERNAL_ERROR",
      details: [],
    },
  });

  assert.equal(result.success, false);
});

test("Rejects success status in error envelope", () => {
  const response = {
    success: false,
    statusCode: 400,
    message: "Invalid JSON",
    error: { code: "INVALID_JSON", details: [] },
    requestId: "req_demo",
  };

  const result = errorResponseSchema.safeParse({
    ...response,
    statusCode: 200,
  });

  assert.equal(result.success, false);
});

test("Rejects internal stack traces", () => {
  const response = {
    success: false,
    statusCode: 500,
    message: "Internal server error",
    error: { code: "INTERNAL_ERROR", details: [] },
    requestId: "req_demo",
  };

  const result = errorResponseSchema.safeParse({
    ...response,

    error: {
      ...response.error,
      stack: "Internal stack trace",
    },
  });

  assert.equal(result.success, false);
});

test("Validates optional error detail fields", () => {
  assert.equal(errorDetailSchema.safeParse({}).success, true);
  assert.equal(
    errorDetailSchema.safeParse({
      field: "email",
      code: "invalid_format",
    }).success,
    true,
  );
  assert.equal(
    errorDetailSchema.safeParse({ field: "" }).success,
    false,
  );
  assert.equal(
    errorDetailSchema.safeParse({ secret: "hidden" }).success,
    false,
  );
});

test("Enforces error status and request ID boundaries", () => {
  const response = {
    success: false,
    statusCode: 400,
    message: "Invalid JSON",
    error: { code: "INVALID_JSON", details: [] },
    requestId: "req_demo",
  };

  for (const statusCode of [399, 600, 400.5]) {
    assert.equal(
      errorResponseSchema.safeParse({ ...response, statusCode }).success,
      false,
    );
  }

  for (const requestId of ["", "a".repeat(129)]) {
    assert.equal(
      errorResponseSchema.safeParse({ ...response, requestId }).success,
      false,
    );
  }
});
