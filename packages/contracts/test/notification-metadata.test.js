import { readFileSync } from "node:fs";
import { describe, it, expect } from "vitest";
import { z } from "zod";

import * as schemas from "../schemas/notification.js";

import {
  notificationModule,
  notificationExamples,
} from "../schemas/notification.metadata.js";

const spec = JSON.parse(
  readFileSync(
    new URL(
      "../../../contracts/openapi.notification.json",
      import.meta.url,
    ),
    "utf8",
  ),
);

const baseline =
  spec.paths["/internal/notifications"].post;

const route = notificationModule.routes[0];

describe("Notification route metadata", () => {
  it("registers the expected service, endpoint and operation", () => {
    expect(notificationModule.service).toBe("notification");
    expect(notificationModule.routes).toHaveLength(1);

    expect(route.method).toBe("post");
    expect(route.path).toBe("/internal/notifications");

    expect(route.operation.operationId).toBe(
      baseline.operationId,
    );

    expect(route.body).toBe(
      schemas.notificationRequestSchema,
    );
  });

  it("requires both service credentials, not either one", () => {
    expect(route.operation.security).toEqual([
      {
        serviceKey: [],
        bearerAuth: [],
      },
    ]);

    expect(route.operation.security).toEqual(
      baseline.security,
    );
  });

  it("declares the required Idempotency-Key header", () => {
    const header = route.operation.parameters.find(
      (parameter) =>
        parameter.name === "Idempotency-Key",
    );

    const expected = baseline.parameters.find(
      (parameter) =>
        parameter.name === "Idempotency-Key",
    );

    expect(header).toMatchObject({
      in: "header",
      required: true,
      schema: expected.schema,
    });

    expect(
      schemas.idempotencyKeySchema.safeParse(
        header.example,
      ).success,
    ).toBe(true);
  });

  it("preserves response statuses and business error codes", () => {
    const statuses = Object.keys(route.responses)
      .map(Number)
      .sort((a, b) => a - b);

    expect(statuses).toEqual([
      200, 202, 400, 401, 403, 404,
      409, 413, 422, 429, 500, 503,
    ]);

    expect(
      Object.keys(route.responses).sort(),
    ).toEqual(
      Object.keys(baseline.responses).sort(),
    );

    expect(
      route.operation["x-error-codes"],
    ).toEqual(
      baseline["x-error-codes"],
    );

    for (
      const status of statuses.filter(
        (value) => value >= 400,
      )
    ) {
      const expected =
        baseline.responses[status]
          .content["application/json"].example;

      expect(
        route.responses[status].example.error.code,
      ).toBe(expected.error.code);
    }
  });

  it("validates the actual exported request examples", () => {
    expect(
      Object.keys(notificationExamples).sort(),
    ).toEqual([
      "reset_password",
      "ticket_issued",
      "verify_email",
    ]);

    for (const example of [
      route.bodyExample,
      ...Object.values(notificationExamples),
    ]) {
      expect(
        route.body.safeParse(example).success,
      ).toBe(true);
    }
  });

  it("validates every response example and envelope status", () => {
    for (
      const [status, response]
      of Object.entries(route.responses)
    ) {
      expect(response.description).toBeTruthy();

      expect(
        response.schema.safeParse(
          response.example,
        ).success,
      ).toBe(true);

      expect(response.example.statusCode).toBe(
        Number(status),
      );

      expect(response.example.success).toBe(
        Number(status) < 400,
      );
    }
  });

  it("converts schemas using the same settings as the OpenAPI generator", () => {
    const body = z.toJSONSchema(route.body, {
      io: "input",
      target: "draft-2020-12",
    });

    const branches = body.oneOf ?? body.anyOf;

    expect(branches).toHaveLength(2);

    for (const branch of branches) {
      expect(branch.additionalProperties).toBe(false);
    }

    for (
      const response
      of Object.values(route.responses)
    ) {
      const output = z.toJSONSchema(
        response.schema,
        {
          io: "output",
          target: "draft-2020-12",
        },
      );

      expect(output.type).toBe("object");
      expect(output.additionalProperties).toBe(false);
      expect(output.required).toContain("statusCode");
    }
  });
});