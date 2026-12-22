import { describe, expect, it } from "vitest";
import { readWebhookConfig } from "../src/modules/webhooks/config.js";

describe("Payment webhook configuration", () => {
  it.each(["", "/", "/api/v1", "/api/v1/"])("normalizes the Core origin with suffix %s", suffix => {
    expect(readWebhookConfig({
      NODE_ENV: "production", CORE_BASE_URL: "https://core.example.test" + suffix, DOWNSTREAM_TIMEOUT_MS: "4200",
    })).toEqual({ url: "https://core.example.test/api/v1/internal/payment-events", timeoutMs: 4200 });
  });

  it.each([undefined, "http://api:3000", "https://user@core.test", "https://core.test/other",
    "https://core.test/?debug=1", "https://core.test/#fragment", "invalid"])("rejects an invalid production endpoint", origin => {
    expect(() => readWebhookConfig({ NODE_ENV: "production", CORE_BASE_URL: origin })).toThrow("CORE_BASE_URL");
  });

  it.each(["", "0", "-1", "1.5", "NaN", "30001"])("rejects an invalid timeout of %s", timeout => {
    expect(() => readWebhookConfig({ DOWNSTREAM_TIMEOUT_MS: timeout })).toThrow("DOWNSTREAM_TIMEOUT_MS");
  });
});
