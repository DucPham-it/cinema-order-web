import { z } from "zod";

const uuid = z.uuid().toLowerCase();
const amountVnd = z.number().int().min(1).max(Number.MAX_SAFE_INTEGER);
const currency = z.literal("VND");
const refundReason = z.enum(["booking_cancellation", "late_payment"]);

export const paymentCreate = z.strictObject({
  attemptRef: uuid, bookingRef: uuid, amountVnd, currency,
  expiresAt: z.iso.datetime({ offset: true }),
});
export const paymentParams = z.object({ paymentId: uuid });
export const simulationCreate = z.strictObject({ outcome: z.enum(["succeeded", "failed"]) });
export const refundCreate = z.strictObject({ refundRef: uuid, amountVnd, reason: refundReason });

const eventIdentity = {
  eventId: uuid, paymentId: uuid, attemptRef: uuid, bookingRef: uuid,
  amountVnd, currency, occurredAt: z.iso.datetime({ offset: true }),
};
export const paymentEvent = z.discriminatedUnion("type", [
  z.strictObject({ ...eventIdentity, type: z.enum(["payment.succeeded", "payment.failed"]) }),
  z.strictObject({
    ...eventIdentity, type: z.enum(["refund.succeeded", "refund.failed"]),
    refundId: uuid, refundRef: uuid, reason: refundReason,
  }),
]);

export const paymentDto = paymentCreate.extend({
  id: uuid, status: z.enum(["pending", "succeeded", "failed", "refunded"]),
});
export const simulationDto = z.object({ id: uuid, status: z.literal("processing") });
export const refundDto = z.object({
  refundId: uuid, refundRef: uuid, status: z.enum(["pending", "succeeded", "failed"]),
});
export const paymentEventDto = z.object({ accepted: z.literal(true) });
