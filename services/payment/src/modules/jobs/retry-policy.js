// DB-06: one initial attempt and three retries, shared by refunds and webhook delivery.
export const retryDelaysMs = Object.freeze([5_000, 30_000, 120_000]);
export const maxDeliveryAttempts = retryDelaysMs.length + 1;
