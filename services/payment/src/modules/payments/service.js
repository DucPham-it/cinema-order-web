import { AppError } from "../../../../../packages/server/http.js";
import { enqueueWebhookEvent, paymentTable, paymentToDto } from "./repository.js";

const conflict = (code, message) => new AppError(409, code, message);

export function createPaymentService({ db, now = Date.now }) {
  async function findExistingPayment(trx, input) {
    const matching = await paymentTable(trx, "payments").where({ attempt_ref: input.attemptRef }).first();
    if (matching) {
      const dto = paymentToDto(matching);
      if (dto.bookingRef !== input.bookingRef || dto.amountVnd !== input.amountVnd ||
          dto.currency !== input.currency || Date.parse(dto.expiresAt) !== Date.parse(input.expiresAt)) {
        throw conflict("IDEMPOTENCY_MISMATCH", "Định danh giao dịch đã dùng với dữ liệu khác");
      }
      return dto;
    }
    const booking = await paymentTable(trx, "payments").where({ booking_ref: input.bookingRef }).first();
    if (booking) throw conflict("ATTEMPT_ALREADY_EXISTS", "Đơn đã có giao dịch thanh toán");
    return null;
  }

  return {
    create(input) {
      return db.transaction(async trx => {
        if (Date.parse(input.expiresAt) <= now()) {
          const previous = await findExistingPayment(trx, input);
          if (previous) return previous;
          throw conflict("PAYMENT_EXPIRED", "Đã hết thời hạn thanh toán");
        }
        const [row] = await paymentTable(trx, "payments").insert({
          attempt_ref: input.attemptRef, booking_ref: input.bookingRef,
          amount_vnd: input.amountVnd, currency: input.currency, status: "pending", expires_at: new Date(input.expiresAt),
        }).onConflict().ignore().returning("*");
        return row ? paymentToDto(row) : findExistingPayment(trx, input);
      });
    },

    simulate(id, outcome) {
      return db.transaction(async trx => {
        const payments = () => paymentTable(trx, "payments").where({ id });
        const row = await payments().forUpdate().first();
        if (!row) throw new AppError(404, "PAYMENT_NOT_FOUND", "Không tìm thấy giao dịch");
        const accepted = { id, status: "processing" };
        if (row.status === outcome || (row.status === "refunded" && outcome === "succeeded")) return accepted;
        if (row.status !== "pending") throw conflict("PAYMENT_OUTCOME_CONFLICT", "Giao dịch đã có kết quả khác");
        const time = now();
        if (row.expires_at.getTime() <= time) throw conflict("PAYMENT_EXPIRED", "Đã hết thời hạn thanh toán");
        await payments().update({ status: outcome, outcome_at: new Date(time) });
        await enqueueWebhookEvent(trx, row, "payment." + outcome, time);
        return accepted;
      });
    },
  };
}
