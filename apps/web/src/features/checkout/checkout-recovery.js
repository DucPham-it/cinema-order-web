const key = "cinema.checkout";

export function rememberCheckout(entry, userId, booking) {
  try {
    sessionStorage.setItem(key, JSON.stringify({ entry, userId, id: booking.id, code: booking.bookingCode ?? null }));
  } catch {
    // Checkout can still finish in memory when browser storage is unavailable.
  }
}

export function readCheckout(entry, userId) {
  try {
    const saved = JSON.parse(sessionStorage.getItem(key));
    if (saved?.entry === entry && saved.userId === userId && typeof saved.id === "string"
      && (userId ? saved.code === null : typeof saved.code === "string" && saved.code.length > 0)) return saved;
  } catch {
    // A blocked store or an invalid entry cannot restore a checkout.
  }
  return null;
}

export function forgetCheckout() {
  try { sessionStorage.removeItem(key); } catch { /* Storage unavailable. */ }
}
