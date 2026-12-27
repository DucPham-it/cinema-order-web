const localCoreOrigin = "http://localhost:3000";
const apiPrefix = "/api/v1";
const eventPath = "/internal/payment-events";
export const defaultWebhookTimeoutMs = 15_000;
const maxWebhookTimeoutMs = 30_000;

export function readWebhookConfig(env) {
  const origin = env.CORE_BASE_URL ?? localCoreOrigin;
  if (!URL.canParse(origin)) throw new Error("Invalid CORE_BASE_URL");
  const base = new URL(origin);
  const path = base.pathname.replace(/\/+$/, "");
  const allowHttp = env.NODE_ENV !== "production" && base.protocol === "http:";
  if ((!allowHttp && base.protocol !== "https:") || base.username || base.password ||
      base.search || base.hash || (path && path !== apiPrefix)) {
    throw new Error("Invalid CORE_BASE_URL");
  }

  const timeoutMs = Number(env.DOWNSTREAM_TIMEOUT_MS ?? defaultWebhookTimeoutMs);
  if (!Number.isInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > maxWebhookTimeoutMs) {
    throw new Error(`DOWNSTREAM_TIMEOUT_MS must be an integer from 1 to ${maxWebhookTimeoutMs}`);
  }
  return { url: base.origin + apiPrefix + eventPath, timeoutMs };
}
