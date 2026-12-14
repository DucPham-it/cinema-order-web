const pending = new Map();

// Core runs one process. Coordinate resend and delivery without holding a DB connection over HTTP.
export async function withEmailAction(email, operation) {
  const previous = pending.get(email);
  const { promise, resolve } = Promise.withResolvers();
  pending.set(email, promise);
  try {
    await previous;
    return await operation();
  } finally {
    if (pending.get(email) === promise) pending.delete(email);
    resolve();
  }
}
