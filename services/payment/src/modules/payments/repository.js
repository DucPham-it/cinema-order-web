import { randomUUID } from "node:crypto";
import { paymentEvent } from "../../../../../packages/contracts/schemas/payment.js";

export const paymentTable = (client, table) => client.withSchema("cinema_payment").table(table);
export const retryDelays = [5000, 30_000, 120_000];
export const maxAttempts = retryDelays.length + 1;

export async function enqueueEvent(trx, payment, type, time, refund) {
  const event = paymentEvent.parse({
    eventId: randomUUID(),
    paymentId: payment.id,
    attemptRef: payment.attempt_ref,
    bookingRef: payment.booking_ref,
    amountVnd: Number(payment.amount_vnd),
    currency: payment.currency,
    occurredAt: new Date(time).toISOString(),
    type,
    ...(refund && { refundId: refund.id, refundRef: refund.refund_ref, reason: refund.reason }),
  });
  await paymentTable(trx, "webhook_deliveries").insert({
    event_id: event.eventId, payment_id: payment.id, body: event, next_attempt_at: new Date(time),
  });
}

export function paymentToDto(row) {
  return {
    id: row.id, attemptRef: row.attempt_ref, bookingRef: row.booking_ref,
    amountVnd: Number(row.amount_vnd), currency: row.currency, status: row.status,
    expiresAt: row.expires_at.toISOString(),
  };
}
