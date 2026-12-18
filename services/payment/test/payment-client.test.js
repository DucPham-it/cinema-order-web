import { generateKeyPairSync, randomBytes, randomUUID } from "node:crypto";
import { expect, it, vi } from "vitest";
import { createPaymentClient } from "../../api/src/modules/booking/payment-client.js";

const env = {
  PAYMENT_BASE_URL: "http://127.0.0.1:3001/api/v1",
  CORE_TO_PAYMENT_API_KEY: randomBytes(32).toString("hex"),
  CORE_SERVICE_PRIVATE_KEY: generateKeyPairSync("ed25519").privateKey.export({ type: "pkcs8", format: "pem" }),
};

const booking = {
  attemptRef: randomUUID(), bookingRef: randomUUID(), amountVnd: 95_000,
  currency: "VND", expiresAt: new Date(Date.now() + 60_000).toISOString(),
};
const paymentId = randomUUID();
const reply = (status, data) => Response.json({ success: true, statusCode: status, data }, { status });

it("does not bind a Payment id to another Booking reference", async () => {
  const client = createPaymentClient({ env, fetchImpl: async () => reply(201, {
    ...booking, bookingRef: randomUUID(), id: paymentId, status: "pending",
  }) });
  await expect(client.createPayment(booking)).rejects.toMatchObject({ status: 502, code: "PAYMENT_INVALID_RESPONSE" });
});

it("does not treat Payment outages as an accepted simulation", async () => {
  const fetchImpl = vi.fn().mockResolvedValueOnce(reply(500, null)).mockRejectedValueOnce(new Error("timeout"));
  const client = createPaymentClient({ env, fetchImpl });
  await expect(client.simulatePayment({ paymentId, outcome: "succeeded" })).rejects.toMatchObject({ status: 503 });
  await expect(client.simulatePayment({ paymentId, outcome: "succeeded" })).rejects.toMatchObject({ status: 503 });
  expect(fetchImpl.mock.calls[0][1]).toMatchObject({ redirect: "error", signal: expect.any(AbortSignal) });
});

it("sends only the refund contract and refuses a different reference in the response", async () => {
  const refund = { refundRef: randomUUID(), amountVnd: 95_000, reason: "booking_cancellation" };
  const fetchImpl = vi.fn(async () => reply(202, { refundId: randomUUID(), refundRef: randomUUID(), status: "pending" }));
  const client = createPaymentClient({ env, fetchImpl });
  await expect(client.createRefund({ ...refund, bookingRef: booking.bookingRef, paymentId })).rejects.toMatchObject({ status: 502, code: "PAYMENT_INVALID_RESPONSE" });
  expect(JSON.parse(fetchImpl.mock.calls[0][1].body)).toEqual(refund);
});
