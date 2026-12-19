import { paymentTable } from "./repository.js";

// Seed captured payments using the Core fixture's actual booking expiry and attempt identity.
// A rerun must never reset a payment that the refund worker has already processed.
export async function seedCapturedPayments(trx, { bookings, paymentAttempts }) {
  const expiryByBookingId = new Map(bookings.map(booking => [booking.id, booking.expires_at]));
  const captured = paymentAttempts.filter(attempt => attempt.status === "succeeded");
  if (!captured.length) return;
  const rows = captured.map(attempt => {
    const expiresAt = expiryByBookingId.get(attempt.booking_id);
    if (!attempt.external_payment_id || !expiresAt) {
      throw new Error("Captured payment seed requires matching Core payment and booking identities");
    }
    return {
      id: attempt.external_payment_id,
      booking_ref: attempt.booking_id,
      attempt_ref: attempt.id,
      amount_vnd: attempt.amount_vnd,
      currency: "VND",
      status: "succeeded",
      created_at: attempt.created_at,
      outcome_at: attempt.created_at,
      expires_at: expiresAt,
    };
  });
  await paymentTable(trx, "payments").insert(rows).onConflict("id").ignore();
}
