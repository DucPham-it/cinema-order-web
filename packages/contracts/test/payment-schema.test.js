import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { paymentCreate, paymentEvent, refundCreate, simulationCreate } from "../schemas/payment.js";
import { notificationRequestSchema, notificationTemplateSchema } from "../schemas/notification.js";
import { paymentModules } from "../schemas/payment.metadata.js";
import { buildSpecs } from "../registry/build.mjs";

const fixture = JSON.parse(readFileSync("packages/contracts/fixtures/payment-notification-fixtures.json"));
const event = fixture.webhooks["payment.succeeded"].body;

describe("Payment contracts", () => {
  it("validates the published payment, refund and webhook fixtures", () => {
    expect(paymentCreate.parse(fixture.createPayment.body)).toEqual(fixture.createPayment.body);
    expect(refundCreate.parse(fixture.createRefund.body)).toEqual(fixture.createRefund.body);
    for (const { body } of Object.values(fixture.webhooks)) expect(paymentEvent.parse(body)).toEqual(body);
  });

  it("validates the linked email fixtures against the current Notification contract", () => {
    const { notifications, createPayment } = fixture;
    expect(Object.keys(notifications).sort()).toEqual([...notificationTemplateSchema.options].sort());
    for (const [template, payload] of Object.entries(notifications)) {
      expect(notificationRequestSchema.parse(payload).template).toBe(template);
    }
    expect(notifications.ticket_issued.data.bookingId).toBe(createPayment.body.bookingRef);
  });

  it.each([
    { amountVnd: 0 }, { amountVnd: Number.MAX_SAFE_INTEGER + 1 }, { currency: "USD" },
    { attemptRef: "bad" }, { occurredAt: "20/12/2026" }, { type: "payment.refunded" },
    { type: "refund.succeeded" }, { refundId: event.eventId },
  ])("rejects invalid webhook fields %o", patch => {
    expect(paymentEvent.safeParse({ ...event, ...patch }).success).toBe(false);
  });

  it("rejects generic request keys, invalid refund reasons and simulation results", () => {
    expect(paymentCreate.safeParse({ ...fixture.createPayment.body, idempotencyKey: "unused" }).success).toBe(false);
    expect(refundCreate.safeParse({ ...fixture.createRefund.body, reason: "other" }).success).toBe(false);
    expect(simulationCreate.safeParse({ outcome: "pending" }).success).toBe(false);
  });

  it("exports routes for both services with baseline security and examples", () => {
    const baselines = Object.fromEntries(["payment", "core"].map(service => [service,
      JSON.parse(readFileSync("packages/contracts/baseline/openapi." + service + ".json")),
    ]));
    const modules = paymentModules(baselines);
    const output = buildSpecs(baselines, modules);
    for (const { service, routes } of modules) {
      for (const route of routes) {
        const old = baselines[service].paths[route.path].post;
        const current = output[service].paths[route.path].post;
        expect(current.security).toEqual(old.security);
        expect(current.responses[409]).toEqual(old.responses[409]);
        expect(route.body.safeParse(current.requestBody.content["application/json"].example).success).toBe(true);
      }
    }
  });
});
