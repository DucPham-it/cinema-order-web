import { AppError } from "../../../../../packages/server/http.js";

export const PAYMENT_CREATE_CLAIM_SECONDS = 45;
export const PAYMENT_MANUAL_COOLDOWN_SECONDS = 30;
export const PAYMENT_MANUAL_MAX_RETRIES = 3;

const transientCodes = new Set([
  "PAYMENT_UNAVAILABLE",
  "PAYMENT_TIMEOUT",
  "PAYMENT_ABORTED",
]);

const terminalErrors = {
  BOOKING_NOT_PAYABLE: [409, "Đơn không ở trạng thái có thể thanh toán"],
  PAYMENT_CONFLICT: [409, "Giao dịch thanh toán không khớp với đơn đặt vé."],
  PAYMENT_CONFIGURATION_ERROR: [502, "Không thể kết nối dịch vụ thanh toán. Vui lòng liên hệ hỗ trợ."],
  PAYMENT_INVALID_REQUEST: [502, "Không thể gửi yêu cầu thanh toán. Vui lòng liên hệ hỗ trợ."],
  PAYMENT_INVALID_RESPONSE: [502, "Không thể xác minh phản hồi thanh toán. Vui lòng liên hệ hỗ trợ."],
};

export function canRetryPaymentCreate(code) {
  return transientCodes.has(code);
}

export function paymentCreateErrorCode({ status, code }) {
  if (status === 409) {
    return ["PAYMENT_EXPIRED", "BOOKING_NOT_PAYABLE"].includes(code)
      ? "BOOKING_NOT_PAYABLE"
      : "PAYMENT_CONFLICT";
  }
  if ([401, 403, 404].includes(status)) return "PAYMENT_CONFIGURATION_ERROR";
  if ([400, 413, 415, 422].includes(status)) return "PAYMENT_INVALID_REQUEST";
  if (canRetryPaymentCreate(code) || Object.hasOwn(terminalErrors, code)) return code;
  if ([408, 429, 500, 502, 503, 504].includes(status)) return "PAYMENT_UNAVAILABLE";
  return "PAYMENT_INVALID_RESPONSE";
}

export function paymentCreatePublicError(code) {
  if (canRetryPaymentCreate(code)) {
    return new AppError(503, "PAYMENT_UNAVAILABLE", "Dịch vụ thanh toán tạm thời không khả dụng. Vui lòng thử lại sau.");
  }
  const knownCode = Object.hasOwn(terminalErrors, code) ? code : "PAYMENT_INVALID_RESPONSE";
  return new AppError(terminalErrors[knownCode][0], knownCode, terminalErrors[knownCode][1]);
}

export function isPayableBooking(booking, dbNow) {
  return booking?.status === "pending_payment" &&
    booking.totalVnd > 0 && Date.parse(booking.expiresAt) > dbNow.getTime();
}

export async function sendPaymentCreate(paymentClient, payload, options) {
  if (!paymentClient) return { code: "PAYMENT_CONFIGURATION_ERROR" };
  const { attemptRef, bookingRef, amountVnd, currency = "VND", expiresAt } = payload;
  try {
    const response = await paymentClient.createPayment({
      attemptRef, bookingRef, amountVnd, currency, expiresAt,
    }, options);
    if (response.status === 201 && response.data?.paymentId) {
      return { paymentId: response.data.paymentId };
    }
    return { code: paymentCreateErrorCode({ status: response.status, code: response.error?.code }) };
  } catch (error) {
    return { code: paymentCreateErrorCode(error) };
  }
}

export async function finishPaymentCreate(repository, job, result, { retryInWorker, nextAttemptAt } = {}) {
  const { showtimeId, bookingRef, attemptRef } = job.payload;
  return repository.withLockedShowtime(showtimeId, async ({ trx, dbNow }) => {
    await repository.expireStaleForShowtime(trx, showtimeId, dbNow);
    const booking = await repository.lockBookingById(trx, bookingRef);
    const attempt = await repository.lockPaymentAttemptById(trx, attemptRef);
    let { code } = result;
    const { paymentId } = result;
    if (!isPayableBooking(booking, dbNow)) {
      code = "BOOKING_NOT_PAYABLE";
    } else if (!attempt || attempt.bookingId !== bookingRef ||
        (paymentId && attempt.externalPaymentId && attempt.externalPaymentId !== paymentId)) {
      code = "PAYMENT_CONFLICT";
    }

    const retry = retryInWorker && canRetryPaymentCreate(code);
    const updated = await repository.finishPaymentCreate(trx, job.id, job.claimUntil, {
      status: retry ? "pending" : code ? "failed" : "sent",
      code,
      nextAttemptAt: retry ? nextAttemptAt : undefined,
    });
    if (code === "BOOKING_NOT_PAYABLE") return { code };
    if (!updated) return {};
    if (code) return { code, retry };

    if (!attempt.externalPaymentId) {
      await repository.updatePaymentAttempt(trx, attemptRef, { external_payment_id: paymentId });
    }
    return { paymentId };
  });
}
