import { isDeepStrictEqual } from "node:util";

export const MAX_ATTEMPTS = 4;

export const RETRY_DELAYS_MS = Object.freeze([
  5_000,
  30_000,
  120_000,
]);

export const REPLAY_WINDOW_MS = 23 * 60 * 60 * 1000;

// input must already have passed notificationRequestSchema.parse().
export function notificationMetadata(input) {
  if (input.template === "ticket_issued") {
    return {
      bookingId: input.data.bookingId,
      seatLabels: input.data.tickets.map(
        (ticket) => ticket.seatLabel,
      ),
    };
  }

  if (
    ["verify_email", "reset_password"].includes(input.template)
  ) {
    return {};
  }

  throw new TypeError("Unknown notification template");
}

export function sameNotification(row, input) {
  return (
    row.template === input.template &&
    typeof row.recipient === "string" &&
    row.recipient.trim().toLowerCase() === input.recipient &&
    isDeepStrictEqual(
      row.data,
      notificationMetadata(input),
    )
  );
}

function timestamp(value) {
  const result =
    value instanceof Date
      ? value.getTime()
      : Date.parse(value);

  if (!Number.isFinite(result)) {
    throw new TypeError("Invalid notification timestamp");
  }

  return result;
}

export function deliveryDecision(row, now) {
  if (
    !Number.isFinite(now) ||
    !Number.isInteger(row.attempts) ||
    row.attempts < 0
  ) {
    throw new TypeError("Invalid notification retry state");
  }

  if (row.status === "sent") return "sent";

  // No lease expiry: never reclaim in-flight work
  // while the current process is still running.
  if (row.status === "processing") return "processing";

  if (row.status === "failed") return "exhausted";

  if (row.status !== "pending") {
    throw new TypeError("Invalid notification status");
  }

  if (
    row.attempts >= MAX_ATTEMPTS ||
    now >= timestamp(row.created_at) + REPLAY_WINDOW_MS
  ) {
    return "exhausted";
  }

  return now < timestamp(row.next_attempt_at)
    ? "waiting"
    : "send";
}

export function deliveryFailurePatch(row, now) {
  if (
    !Number.isFinite(now) ||
    !Number.isInteger(row.attempts) ||
    row.attempts < 1
  ) {
    throw new TypeError("Invalid notification attempt count");
  }

  const delay = RETRY_DELAYS_MS[row.attempts - 1];

  const canRetry =
    delay !== undefined &&
    now + delay <
      timestamp(row.created_at) + REPLAY_WINDOW_MS;

  return {
    status: canRetry ? "pending" : "failed",

    next_attempt_at: new Date(
      canRetry ? now + delay : now,
    ),

    last_error_code: "MAIL_DELIVERY_FAILED",
  };
}