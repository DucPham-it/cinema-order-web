import { paymentEvent } from "../../../../packages/contracts/schemas/payment.js";
import { paymentTable } from "../../src/modules/payments/repository.js";

const identity = suffix => "00000000-0000-4000-8000-" + String(suffix).padStart(12, "0");

// N2 can pass this transaction its matching Core references during demo/test seeding.
export async function seedPaymentScenario(trx, {
  bookingRef = identity(12), attemptRef = identity(13), paymentId = identity(14),
  refundId = identity(15), refundRef = identity(16), amountVnd = 160_000,
  time = new Date("2026-12-20T10:03:00Z"),
} = {}) {
  await paymentTable(trx, "payments").insert({
    id: paymentId, booking_ref: bookingRef, attempt_ref: attemptRef, amount_vnd: amountVnd,
    currency: "VND", status: "refunded", created_at: time, outcome_at: time,
    expires_at: new Date(time.getTime() + 300_000),
  }).onConflict("id").ignore();
  await paymentTable(trx, "refunds").insert({
    id: refundId, refund_ref: refundRef, payment_id: paymentId, amount_vnd: amountVnd, reason: "booking_cancellation",
    status: "succeeded", created_at: time, attempts: 1, next_attempt_at: time,
  }).onConflict("id").ignore();
  const common = { paymentId, attemptRef, bookingRef, amountVnd, currency: "VND", occurredAt: time.toISOString() };
  const bodies = [
    paymentEvent.parse({ ...common, eventId: identity(17), type: "payment.succeeded" }),
    paymentEvent.parse({ ...common, eventId: identity(19), type: "refund.succeeded", refundId, refundRef, reason: "booking_cancellation" }),
  ];
  await paymentTable(trx, "webhook_deliveries").insert(bodies.map(body => ({
    payment_id: paymentId, event_id: body.eventId, body, status: "sent",
    attempts: 1, next_attempt_at: time, delivered_at: time,
  }))).onConflict("event_id").ignore();
}
