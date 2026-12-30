import { generateKeyPairSync, randomUUID } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { jwtVerify } from "jose";
import { withRequestId } from "../../../packages/server/request-context.js";

import { createPaymentClient } from "../src/modules/booking/payment-client.js";

const keys = generateKeyPairSync("ed25519");

const env = {
  PAYMENT_BASE_URL: "https://payment.example.test/api/v1/",
  CORE_TO_PAYMENT_API_KEY: "test-only-".repeat(5),
  SERVICE_TOKEN_ISSUER: "cinema-services",
  CORE_SERVICE_PRIVATE_KEY: keys.privateKey.export({
    type: "pkcs8",
    format: "pem",
  }),
};

const input = {
  attemptRef: randomUUID(),
  bookingRef: randomUUID(),
  amountVnd: 95000,
  currency: "VND",
  expiresAt: "2030-01-01T12:05:00.000Z",
};

const paymentId = randomUUID();

function reply(status, data, success = true) {
  return new Response(
    JSON.stringify({
      success,
      statusCode: status,
      ...data,
    }),
    {
      status,
      headers: {
        "Content-Type": "application/json",
      },
    },
  );
}

function setup(makeResponse, options = {}) {
  const fetchImpl = vi.fn(makeResponse);

  return {
    fetchImpl,
    client: createPaymentClient({
      env,
      fetchImpl,
      ...options,
    }),
  };
}

async function verifyRequest(fetchImpl, scope) {
  const [url, options] = fetchImpl.mock.calls[0];

  expect(options.method).toBe("POST");
  expect(options.redirect).toBe(scope === "payments:create" ? "manual" : "error");
  expect(options.headers["X-API-Key"]).toBe(
    env.CORE_TO_PAYMENT_API_KEY,
  );

  const { payload, protectedHeader } = await jwtVerify(
    options.headers.Authorization.slice("Bearer ".length),
    keys.publicKey,
    {
      algorithms: ["EdDSA"],
      issuer: env.SERVICE_TOKEN_ISSUER,
      audience: "cinema-payment",
    },
  );

  expect(protectedHeader.alg).toBe("EdDSA");
  expect(payload.scope).toBe(scope);
  expect(payload.exp - payload.iat).toBe(60);

  return {
    url,
    options,
    body: JSON.parse(options.body),
  };
}

describe("Core Payment client", () => {
  it("creates payment, signs JWT and maps id to paymentId", async () => {
    const { client, fetchImpl } = setup(() =>
      reply(201, {
        data: {
          ...input,
          id: paymentId,
          status: "pending",
        },
      }),
    );

    expect(await client.createPayment(input)).toMatchObject({
      status: 201,
      data: {
        paymentId,
        attemptRef: input.attemptRef,
      },
    });

    const { url, body, options } = await verifyRequest(
      fetchImpl,
      "payments:create",
    );

    expect(url).toBe(
      "https://payment.example.test/api/v1/internal/payments",
    );
    expect(body).toEqual(input);
    expect(options.headers["Idempotency-Key"]).toBe(
      input.attemptRef,
    );
  });

  it("simulates using external payment ID and the correct scope", async () => {
    const { client, fetchImpl } = setup(() =>
      reply(202, {
        data: {
          id: paymentId,
          status: "processing",
        },
      }),
    );

    expect(
      await client.simulatePayment({
        paymentId,
        outcome: "succeeded",
      }),
    ).toMatchObject({
      status: 202,
      data: {
        paymentId,
        status: "processing",
      },
    });

    const { url, body } = await verifyRequest(
      fetchImpl,
      "payments:simulate",
    );

    expect(url).toContain(`/${paymentId}/simulations`);
    expect(body).toEqual({
      outcome: "succeeded",
    });
  });

  it("refunds with stable refundRef and never sends bookingRef in the body", async () => {
    const refundRef = randomUUID();

    const { client, fetchImpl } = setup(() =>
      reply(202, {
        data: {
          refundId: randomUUID(),
          refundRef,
          status: "pending",
        },
      }),
    );

    const refund = {
      refundRef,
      amountVnd: 95000,
      reason: "booking_cancellation",
    };

    await client.createRefund({
      paymentId,
      bookingRef: input.bookingRef,
      ...refund,
    });

    const { url, body, options } = await verifyRequest(
      fetchImpl,
      "payments:refund",
    );

    expect(url).toContain(`/${paymentId}/refunds`);
    expect(body).toEqual(refund);
    expect(options.headers["Idempotency-Key"]).toBe(refundRef);
  });

  it.each(["create", "simulate", "refund"])(
    "preserves 409 for %s",
    async (operation) => {
      const { client } = setup(() =>
        reply(
          409,
          {
            error: {
              code: "IDEMPOTENCY_MISMATCH",
            },
          },
          false,
        ),
      );

      const calls = {
        create: () => client.createPayment(input),

        simulate: () =>
          client.simulatePayment({
            paymentId,
            outcome: "failed",
          }),

        refund: () =>
          client.createRefund({
            paymentId,
            refundRef: randomUUID(),
            amountVnd: 95000,
            reason: "late_payment",
          }),
      };

      expect(await calls[operation]()).toEqual({
        status: 409,
        data: null,
        error: {
          code: "IDEMPOTENCY_MISMATCH",
        },
      });
    },
  );

  it.each([401, 403, 429, 500, 503])(
    "throws on HTTP %i without automatic retries",
    async (status) => {
      const { client, fetchImpl } = setup(() =>
        reply(status, { error: {} }, false),
      );

      await expect(
        client.simulatePayment({
          paymentId,
          outcome: "succeeded",
        }),
      ).rejects.toMatchObject({
        status: 503,
        code: "PAYMENT_UNAVAILABLE",
      });

      expect(fetchImpl).toHaveBeenCalledTimes(1);
    },
  );

  it.each([
    { attemptRef: randomUUID() },
    { bookingRef: randomUUID() },
    { amountVnd: 1 },
    { expiresAt: "2030-01-01T12:06:00.000Z" },
  ])(
    "rejects mismatched payment identity %j",
    async (patch) => {
      const { client } = setup(() =>
        reply(201, {
          data: {
            ...input,
            id: paymentId,
            status: "pending",
            ...patch,
          },
        }),
      );

      await expect(
        client.createPayment(input),
      ).rejects.toMatchObject({
        code: "PAYMENT_INVALID_RESPONSE",
      });
    },
  );

  it("rejects a simulation response for a different payment", async () => {
    const { client } = setup(() =>
      reply(202, {
        data: {
          id: randomUUID(),
          status: "processing",
        },
      }),
    );

    await expect(
      client.simulatePayment({
        paymentId,
        outcome: "succeeded",
      }),
    ).rejects.toMatchObject({
      code: "PAYMENT_INVALID_RESPONSE",
    });
  });

  it("rejects a refund response for a different refundRef", async () => {
    const { client } = setup(() =>
      reply(202, {
        data: {
          refundId: randomUUID(),
          refundRef: randomUUID(),
          status: "pending",
        },
      }),
    );

    await expect(
      client.createRefund({
        paymentId,
        refundRef: randomUUID(),
        amountVnd: 95000,
        reason: "late_payment",
      }),
    ).rejects.toMatchObject({
      code: "PAYMENT_INVALID_RESPONSE",
    });
  });

  it("rejects invalid JSON and incomplete success responses", async () => {
    const invalidBodies = [
      "not-json",
      JSON.stringify({
        success: true,
        statusCode: 201,
        data: {},
      }),
    ];

    for (const body of invalidBodies) {
      const { client } = setup(
        () => new Response(body, { status: 201 }),
      );

      await expect(
        client.createPayment(input),
      ).rejects.toMatchObject({
        code: "PAYMENT_INVALID_RESPONSE",
      });
    }
  });

  it("sanitizes network errors", async () => {
    const { client, fetchImpl } = setup(() => {
      throw new Error("sensitive upstream details");
    });

    await expect(
      client.createPayment(input),
    ).rejects.toMatchObject({
      code: "PAYMENT_UNAVAILABLE",
      message: "Payment service unavailable",
    });

    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("classifies a connection loss while reading the response as temporary", async () => {
    const { client } = setup(() => new Response(new ReadableStream({
      start(controller) {
        controller.error(new TypeError("terminated", { cause: { code: "UND_ERR_SOCKET" } }));
      },
    }), { status: 201 }));
    await expect(client.createPayment(input)).rejects.toMatchObject({ code: "PAYMENT_UNAVAILABLE" });
  });

  it("correlates a downstream failure without logging its response or credentials", async () => {
    const logger = { info: vi.fn(), warn: vi.fn() };
    const requestId = randomUUID();
    const { client, fetchImpl } = setup(() =>
      reply(403, { message: "private downstream message" }, false), { logger });
    await expect(withRequestId(requestId, () =>
      client.createPayment(input, { operation: "payment.create.manual", retryCount: 2 }),
    )).rejects.toMatchObject({ code: "PAYMENT_CONFIGURATION_ERROR" });
    expect(fetchImpl.mock.calls[0][1].headers["X-Request-Id"]).toBe(requestId);
    expect(logger.warn).toHaveBeenCalledExactlyOnceWith({
      requestId,
      bookingId: input.bookingRef,
      paymentAttemptId: input.attemptRef,
      operation: "payment.create.manual",
      outcome: "failed",
      httpStatus: 403,
      errorCode: "PAYMENT_CONFIGURATION_ERROR",
      durationMs: expect.any(Number),
      retryCount: 2,
    }, "Payment downstream request");
    expect(logger.info).not.toHaveBeenCalled();
  });

  it("times out and aborts the HTTP request", async () => {
    const { client } = setup(
      (_url, { signal }) =>
        new Promise((_resolve, reject) => {
          signal.throwIfAborted();

          signal.addEventListener(
            "abort",
            () => reject(signal.reason),
            { once: true },
          );
        }),
      { timeoutMs: 30 },
    );

    await expect(
      client.createPayment(input),
    ).rejects.toMatchObject({
      code: "PAYMENT_TIMEOUT",
    });
  });

  it("does not send a request when already aborted", async () => {
    const { client, fetchImpl } = setup(() =>
      reply(201, { data: {} }),
    );

    const controller = new AbortController();
    controller.abort();

    await expect(
      client.createPayment(input, {
        signal: controller.signal,
      }),
    ).rejects.toMatchObject({
      code: "PAYMENT_ABORTED",
    });

    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("rejects a zero-price payment before HTTP", async () => {
    const { client, fetchImpl } = setup(() =>
      reply(201, { data: {} }),
    );

    await expect(
      client.createPayment({
        ...input,
        amountVnd: 0,
      }),
    ).rejects.toThrow();

    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it.each([
    {
      PAYMENT_BASE_URL:
        "http://remote.example.test/api/v1",
    },
    {
      PAYMENT_BASE_URL:
        "https://payment.example.test/api/v1?token=secret",
    },
    {
      PAYMENT_BASE_URL:
        "https://payment.example.test/other",
    },
    {
      CORE_TO_PAYMENT_API_KEY: "short",
    },
    {
      CORE_SERVICE_PRIVATE_KEY: "not-a-key",
    },
    { DOWNSTREAM_TIMEOUT_MS: "" },
    { DOWNSTREAM_TIMEOUT_MS: "30001" },
  ])(
    "fails closed on invalid configuration %j",
    (patch) => {
      expect(() =>
        createPaymentClient({
          env: {
            ...env,
            ...patch,
          },
        }),
      ).toThrow();
    },
  );
});
