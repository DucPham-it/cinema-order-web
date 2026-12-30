import { createPrivateKey, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { SignJWT } from "jose";
import {
  paymentCreate, paymentDto, paymentParams, refundCreate, refundDto,
  simulationCreate, simulationDto,
} from "../../../../../packages/contracts/schemas/payment.js";
import { AppError } from "../../../../../packages/server/http.js";
import { currentRequestId } from "../../../../../packages/server/request-context.js";

import { paymentCreateErrorCode } from "./payment-create.js";

const interruptedResponseCodes = new Set([
  "ECONNRESET",
  "EPIPE",
  "ETIMEDOUT",
  "UND_ERR_BODY_TIMEOUT",
  "UND_ERR_SOCKET",
]);

function invalidResponse() {
  return new AppError(
    502,
    "PAYMENT_INVALID_RESPONSE",
    "Invalid Payment response",
  );
}

function parseResponse(schema, value) {
  const result = schema.safeParse(value);

  if (!result.success) {
    throw invalidResponse();
  }

  return result.data;
}

export function createPaymentClient({
  env = process.env,
  fetchImpl = fetch,
  timeoutMs = Number(env.DOWNSTREAM_TIMEOUT_MS ?? 15_000),
  logger,
} = {}) {
  if (typeof fetchImpl !== "function") {
    throw new TypeError("fetchImpl is required");
  }

  if (
    !Number.isInteger(timeoutMs) ||
    timeoutMs < 1 ||
    timeoutMs > 30_000
  ) {
    throw new TypeError(
      "timeoutMs must be an integer from 1 to 30000",
    );
  }

  let base;

  try {
    base = new URL(env.PAYMENT_BASE_URL);
  } catch {
    throw new Error("Invalid PAYMENT_BASE_URL");
  }

  // HTTP is restricted to loopback and the Payment Docker service name.
  const localHosts = new Set([
    "localhost",
    "127.0.0.1",
    "[::1]",
    "payment",
  ]);

  const path = base.pathname.replace(/\/+$/, "");

  if (
    (
      base.protocol !== "https:" &&
      !(
        base.protocol === "http:" &&
        env.NODE_ENV !== "production" &&
        localHosts.has(base.hostname)
      )
    ) ||
    base.username ||
    base.password ||
    base.search ||
    base.hash ||
    !["", "/api/v1"].includes(path)
  ) {
    throw new Error("Invalid PAYMENT_BASE_URL");
  }

  const endpoint = `${base.origin}/api/v1/internal/payments`;

  const apiKey = env.CORE_TO_PAYMENT_API_KEY;

  if (
    typeof apiKey !== "string" ||
    !/^[\x21-\x7E]{32,512}$/.test(apiKey)
  ) {
    throw new Error("Invalid CORE_TO_PAYMENT_API_KEY");
  }

  const issuer = env.SERVICE_TOKEN_ISSUER ?? "cinema-services";

  if (
    typeof issuer !== "string" ||
    !issuer.trim() ||
    issuer !== issuer.trim()
  ) {
    throw new Error("Invalid SERVICE_TOKEN_ISSUER");
  }

  let privateKey;

  try {
    const pem =
      env.CORE_SERVICE_PRIVATE_KEY ||
      (
        env.CORE_SERVICE_PRIVATE_KEY_FILE &&
        readFileSync(env.CORE_SERVICE_PRIVATE_KEY_FILE, "utf8")
      );

    if (!pem) {
      throw new Error("Missing key");
    }

    privateKey = createPrivateKey(
      pem.replaceAll("\\n", "\n"),
    );

    if (privateKey.asymmetricKeyType !== "ed25519") {
      throw new Error("Invalid key type");
    }
  } catch {
    throw new Error(
      "Set a valid Ed25519 CORE_SERVICE_PRIVATE_KEY or key file",
    );
  }

  async function post({
    suffix = "",
    scope,
    body,
    status,
    idempotencyKey,
    signal,
    requestId = currentRequestId() ?? randomUUID(),
    onStatus,
  }) {
    const deadline = AbortSignal.timeout(timeoutMs);

    const requestSignal = signal
      ? AbortSignal.any([signal, deadline])
      : deadline;

    // Signing failures are configuration errors, separate from fetch failures.
    let signing = true;
    try {
      requestSignal.throwIfAborted();

      const seconds = Math.floor(Date.now() / 1000);

      const token = await new SignJWT({ scope })
        .setProtectedHeader({
          alg: "EdDSA",
          typ: "JWT",
        })
        .setIssuer(issuer)
        .setAudience("cinema-payment")
        .setIssuedAt(seconds)
        .setExpirationTime(seconds + 60)
        .sign(privateKey);

      signing = false;
      requestSignal.throwIfAborted();
      const response = await fetchImpl(
        `${endpoint}${suffix}`,
        {
          method: "POST",
          redirect: scope === "payments:create" ? "manual" : "error",
          signal: requestSignal,
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
            Authorization: `Bearer ${token}`,
            "X-API-Key": apiKey,
            "X-Request-Id": requestId,
            ...(
              idempotencyKey
                ? { "Idempotency-Key": idempotencyKey }
                : {}
            ),
          },
          body: JSON.stringify(body),
        },
      );

      onStatus?.(response.status);
      if (response.status !== status && response.status !== 409) {
        await response.body?.cancel().catch(() => {});
        const code = scope === "payments:create"
          ? paymentCreateErrorCode({ status: response.status })
          : "PAYMENT_UNAVAILABLE";
        throw new AppError(scope === "payments:create" ? response.status : 503, code, "Payment request failed");
      }

      let envelope;

      try {
        envelope = await response.json();
      } catch (error) {
        if (requestSignal.aborted || interruptedResponseCodes.has(error.cause?.code ?? error.code)) {
          throw error;
        }

        throw invalidResponse();
      }

      if (envelope?.statusCode !== response.status) {
        throw invalidResponse();
      }

      // Preserve 409 for Booking's existing conflict/terminal handling.
      if (response.status === 409) {
        const code = envelope.error?.code;

        if (
          envelope.success !== false ||
          typeof code !== "string" ||
          !/^[A-Z][A-Z0-9_]{0,99}$/.test(code)
        ) {
          throw invalidResponse();
        }

        return {
          status: 409,
          data: null,
          error: { code },
        };
      }

      if (envelope.success !== true) {
        throw invalidResponse();
      }

      return {
        status: response.status,
        data: envelope.data,
      };
    } catch (error) {
      if (error instanceof AppError) {
        throw error;
      }

      if (signal?.aborted) {
        throw new AppError(
          503,
          "PAYMENT_ABORTED",
          "Payment request aborted",
        );
      }

      if (deadline.aborted) {
        throw new AppError(
          503,
          "PAYMENT_TIMEOUT",
          "Payment request timed out",
        );
      }

      if (signing) {
        throw new AppError(502, "PAYMENT_CONFIGURATION_ERROR", "Payment service configuration error");
      }

      throw new AppError(
        503,
        "PAYMENT_UNAVAILABLE",
        "Payment service unavailable",
      );
    }
  }

  return Object.freeze({
    async createPayment(input, { signal, operation = "payment.create", retryCount = 0 } = {}) {
      const requestId = currentRequestId() ?? randomUUID();
      const started = performance.now();
      let httpStatus = null;
      let errorCode = null;
      let body;
      try {
        const parsed = paymentCreate.safeParse(input);
        if (!parsed.success) {
          throw new AppError(502, "PAYMENT_INVALID_REQUEST", "Invalid Payment request");
        }
        body = parsed.data;
        const result = await post({
          scope: "payments:create",
          body,
          status: 201,
          idempotencyKey: body.attemptRef,
          signal,
          requestId,
          onStatus: value => { httpStatus = value; },
        });
        if (result.status === 409) {
          errorCode = paymentCreateErrorCode({ status: 409, code: result.error.code });
          return result;
        }

        const data = parseResponse(paymentDto, result.data);
        if (
          data.attemptRef !== body.attemptRef ||
          data.bookingRef !== body.bookingRef ||
          data.amountVnd !== body.amountVnd ||
          data.currency !== body.currency ||
          Date.parse(data.expiresAt) !== Date.parse(body.expiresAt)
        ) {
          throw invalidResponse();
        }

        // Payment DTO uses id; Booking expects data.paymentId.
        return { status: result.status, data: { ...data, paymentId: data.id } };
      } catch (error) {
        errorCode = paymentCreateErrorCode(error);
        throw error;
      } finally {
        logger?.[errorCode ? "warn" : "info"]({
          requestId,
          bookingId: body?.bookingRef,
          paymentAttemptId: body?.attemptRef,
          operation,
          outcome: errorCode ? "failed" : "succeeded",
          httpStatus,
          errorCode,
          durationMs: Math.round(performance.now() - started),
          retryCount,
        }, "Payment downstream request");
      }
    },

    async simulatePayment(
      { paymentId, outcome },
      { signal } = {},
    ) {
      const id = paymentParams.parse({ paymentId }).paymentId;
      const body = simulationCreate.parse({ outcome });

      const result = await post({
        suffix: `/${id}/simulations`,
        scope: "payments:simulate",
        body,
        status: 202,
        signal,
      });

      if (result.status === 409) {
        return result;
      }

      const data = parseResponse(
        simulationDto,
        result.data,
      );

      if (data.id !== id) {
        throw invalidResponse();
      }

      return {
        status: result.status,
        data: {
          ...data,
          paymentId: data.id,
        },
      };
    },

    async createRefund(
      { paymentId, refundRef, amountVnd, reason },
      { signal } = {},
    ) {
      const id = paymentParams.parse({ paymentId }).paymentId;

      // bookingRef is deliberately NOT sent:
      // Payment validates a strict body.
      const body = refundCreate.parse({
        refundRef,
        amountVnd,
        reason,
      });

      const result = await post({
        suffix: `/${id}/refunds`,
        scope: "payments:refund",
        body,
        status: 202,
        idempotencyKey: body.refundRef,
        signal,
      });

      if (result.status === 409) {
        return result;
      }

      const data = parseResponse(
        refundDto,
        result.data,
      );

      if (data.refundRef !== body.refundRef) {
        throw invalidResponse();
      }

      return {
        status: result.status,
        data,
      };
    },
  });
}
