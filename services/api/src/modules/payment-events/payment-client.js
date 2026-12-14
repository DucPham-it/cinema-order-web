import { randomUUID } from "node:crypto";
import { paymentCreate, paymentDto, paymentParams, refundCreate, refundDto, simulationCreate, simulationDto } from "../../../../../packages/contracts/schemas/payment.js";
import { AppError } from "../../../../../packages/server/http.js";
import { currentRequestId } from "../../../../../packages/server/request-context.js";
import { readServiceKey, readServiceSecret, serviceToken } from "../../../../../packages/server/service-auth.js";

const unavailable = () => new AppError(503, "PAYMENT_UNAVAILABLE", "Dịch vụ thanh toán chưa sẵn sàng");

export function createPaymentClient({ env = process.env, fetchImpl = fetch, timeoutMs = 4000 } = {}) {
  const base = new URL(env.PAYMENT_BASE_URL);
  if (!["http:", "https:"].includes(base.protocol) || base.username || base.password || base.search || base.hash ||
      (env.NODE_ENV === "production" && base.protocol !== "https:")) {
    throw new Error("Invalid PAYMENT_BASE_URL");
  }
  const endpoint = base.href.replace(/\/$/, "") + "/internal/payments";
  const apiKey = readServiceSecret(env, "CORE_TO_PAYMENT_API_KEY");
  const privateKey = readServiceKey(env, "CORE_SERVICE_PRIVATE_KEY", true);
  const issuer = env.SERVICE_TOKEN_ISSUER || "cinema-services";

  async function post(suffix, scope, input, expectedStatus, schema) {
    try {
      const token = await serviceToken({
        privateKey, issuer, audience: "cinema-payment", scope, seconds: Math.floor(Date.now() / 1000),
      });
      const response = await fetchImpl(endpoint + suffix, {
        method: "POST", redirect: "error", signal: AbortSignal.timeout(timeoutMs),
        headers: {
          "Content-Type": "application/json", Authorization: "Bearer " + token, "X-API-Key": apiKey,
          "X-Request-Id": currentRequestId() ?? randomUUID(),
        },
        body: JSON.stringify(input),
      });
      if (response.status !== expectedStatus) {
        await response.body?.cancel().catch(() => {});
        if (!response.ok) return { status: response.status };
        throw unavailable();
      }
      const envelope = await response.json();
      if (envelope?.success !== true || envelope.statusCode !== response.status) throw unavailable();
      return { status: response.status, data: schema.parse(envelope.data) };
    } catch (error) {
      if (error instanceof AppError) throw error;
      throw unavailable();
    }
  }

  return {
    async createPayment(input) {
      const booking = paymentCreate.parse(input);
      const response = await post("", "payments:create", booking, 201, paymentDto);
      if (response.status !== 201) return response;
      const { id, attemptRef, bookingRef, amountVnd, currency, expiresAt } = response.data;
      if (attemptRef !== booking.attemptRef || bookingRef !== booking.bookingRef || amountVnd !== booking.amountVnd ||
          currency !== booking.currency || Date.parse(expiresAt) !== Date.parse(booking.expiresAt)) throw unavailable();
      // Booking owns attemptRef; Payment returns its separately generated id.
      return { ...response, data: { ...response.data, paymentId: id } };
    },
    async simulatePayment({ paymentId, outcome }) {
      const id = paymentParams.parse({ paymentId }).paymentId;
      const response = await post("/" + id + "/simulations", "payments:simulate", simulationCreate.parse({ outcome }), 202, simulationDto);
      if (response.status === 202 && response.data.id !== id) throw unavailable();
      if (response.status === 202 || response.status === 409) return response;
      // Booking may return processing only if the gateway has accepted the simulation.
      if (response.status === 404) throw new AppError(404, "PAYMENT_NOT_FOUND", "Không tìm thấy giao dịch");
      if (response.status === 403) throw new AppError(403, "PAYMENT_SIMULATION_UNAVAILABLE", "Không thể mô phỏng thanh toán");
      throw unavailable();
    },
    async createRefund({ paymentId, refundRef, amountVnd, reason }) {
      const id = paymentParams.parse({ paymentId }).paymentId;
      const refund = refundCreate.parse({ refundRef, amountVnd, reason });
      const response = await post("/" + id + "/refunds", "payments:refund", refund, 202, refundDto);
      if (response.status === 202 && response.data.refundRef !== refund.refundRef) throw unavailable();
      return response;
    },
  };
}
