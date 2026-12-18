import { AppError } from "../../../../../packages/server/http.js";
import { enqueueWebhookEvent, paymentTable } from "../payments/repository.js";
import { maxDeliveryAttempts, retryDelaysMs } from "../jobs/retry-policy.js";

const dto = row => ({ refundId: row.id, refundRef: row.refund_ref, status: row.status });
const conflict = (code, message) => new AppError(409, code, message);

export function createRefundService({ db, now = Date.now, shouldFail = () => false, log = console }) {
  return {
    request(paymentId, input) {
      return db.transaction(async trx => {
        const payment = await paymentTable(trx, "payments").where({ id: paymentId }).forUpdate().first();
        if (!payment) throw new AppError(404, "PAYMENT_NOT_FOUND", "Không tìm thấy giao dịch");

        async function previousRefund() {
          const previous = await paymentTable(trx, "refunds").where({ refund_ref: input.refundRef }).first();
          if (previous) {
            if (previous.payment_id !== paymentId || Number(previous.amount_vnd) !== input.amountVnd || previous.reason !== input.reason) {
              throw conflict("IDEMPOTENCY_MISMATCH", "Định danh hoàn tiền đã dùng với dữ liệu khác");
            }
            return dto(previous);
          }
          if (await paymentTable(trx, "refunds").where({ payment_id: paymentId }).first()) {
            throw conflict("REFUND_ALREADY_EXISTS", "Giao dịch đã có yêu cầu hoàn tiền");
          }
          return null;
        }

        const previous = await previousRefund();
        if (previous) return previous;
        if (payment.status !== "succeeded") throw conflict("REFUND_NOT_ALLOWED", "Giao dịch chưa thu tiền");
        if (Number(payment.amount_vnd) !== input.amountVnd) throw conflict("REFUND_NOT_ALLOWED", "Chỉ hỗ trợ hoàn toàn bộ số tiền");
        const [row] = await paymentTable(trx, "refunds").insert({
          payment_id: paymentId, refund_ref: input.refundRef, amount_vnd: input.amountVnd,
          reason: input.reason, status: "pending", next_attempt_at: new Date(now()),
        }).onConflict().ignore().returning("*");
        return row ? dto(row) : previousRefund();
      });
    },

    async runNext() {
      const result = await db.transaction(async trx => {
        const time = now();
        const ready = await paymentTable(trx, "refunds").where({ status: "pending" })
          .where("next_attempt_at", "<=", new Date(time)).orderBy("next_attempt_at").orderBy("id").first();
        if (!ready) return null;
        const payments = () => paymentTable(trx, "payments").where({ id: ready.payment_id });
        const payment = await payments().forUpdate().first();
        const refunds = () => paymentTable(trx, "refunds").where({ id: ready.id, status: "pending" });
        const refund = await refunds().forUpdate().first();
        if (!refund) return null;

        const exhausted = refund.attempts >= maxDeliveryAttempts;
        const fails = exhausted || shouldFail(refund);
        const attempts = exhausted ? refund.attempts : refund.attempts + 1;
        if (fails && attempts < maxDeliveryAttempts) {
          await refunds().update({
            attempts, last_error_code: "SIMULATED_REFUND_FAILURE",
            next_attempt_at: new Date(time + retryDelaysMs[attempts - 1]),
          });
          return { status: "pending" };
        }

        const status = fails ? "failed" : "succeeded";
        await refunds().update({ attempts, status, last_error_code: fails ? "SIMULATED_REFUND_FAILURE" : null });
        if (!fails) await payments().update({ status: "refunded" });
        await enqueueWebhookEvent(trx, payment, "refund." + status, time, refund);
        return { status, id: refund.id, attempts };
      });
      if (result?.status === "failed") log.warn({ refundId: result.id, attempts: result.attempts }, "Refund attempts exhausted");
      return Boolean(result);
    },
  };
}
