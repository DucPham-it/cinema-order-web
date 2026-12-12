import { describe, it, expect } from "vitest";

import {
  notificationMetadata,
  sameNotification,
  deliveryDecision,
  deliveryFailurePatch,
  MAX_ATTEMPTS,
  RETRY_DELAYS_MS,
  REPLAY_WINDOW_MS,
} from "../src/modules/jobs/delivery-policy.js";

const NOW = Date.parse("2026-01-01T00:00:00Z");

const input = {
  template: "ticket_issued",
  recipient: "linh@example.test",

  data: {
    bookingId:
      "00000000-0000-4000-8000-000000000012",

    bookingCode: "A".repeat(43),

    tickets: [
      { seatLabel: "A2", qrToken: "K7M9Q3XA" },
      { seatLabel: "A1", qrToken: "ABCDEFGH" },
    ],
  },
};

const job = (overrides = {}) => ({
  template: input.template,
  recipient: input.recipient,
  data: notificationMetadata(input),
  status: "pending",
  attempts: 0,
  created_at: new Date(NOW),
  next_attempt_at: new Date(NOW),
  ...overrides,
});

describe("Notification dedup and retry policy", () => {
  it("stores only non-credential metadata in original seat order", () => {
    expect(notificationMetadata(input)).toEqual({
      bookingId: input.data.bookingId,
      seatLabels: ["A2", "A1"],
    });

    for (
      const template of [
        "verify_email",
        "reset_password",
      ]
    ) {
      expect(
        notificationMetadata({
          template,
          data: {
            actionUrl: "https://example.test",
          },
        }),
      ).toEqual({});
    }
  });

  it("does not compare bookingCode or qrToken", () => {
    const changed = structuredClone(input);

    changed.data.bookingCode = "B".repeat(43);
    changed.data.tickets[0].qrToken = "ABCDEFGH";

    expect(
      sameNotification(job(), changed),
    ).toBe(true);
  });

  it("does not compare actionUrl", () => {
    const request = {
      template: "verify_email",
      recipient: input.recipient,

      data: {
        actionUrl:
          "https://example.test/verify?token=new",
      },
    };

    expect(
      sameNotification(
        job({
          template: "verify_email",
          data: {},
        }),
        request,
      ),
    ).toBe(true);
  });

  it("rejects changed metadata and legacy records", () => {
    const mismatches = [
      { recipient: "other@example.test" },
      { template: "verify_email" },

      {
        data: {
          bookingId: "other",
          seatLabels: ["A2", "A1"],
        },
      },

      {
        data: {
          bookingId: input.data.bookingId,
          seatLabels: ["A1", "A2"],
        },
      },

      {
        data: {
          requestHash: "legacy",
        },
      },
    ];

    for (const overrides of mismatches) {
      expect(
        sameNotification(job(overrides), input),
      ).toBe(false);
    }
  });

  it("allows four attempts with 5/30/120 second backoff", () => {
    const row = job();
    let time = NOW;

    expect(MAX_ATTEMPTS).toBe(4);

    for (let attempt = 1; attempt <= 4; attempt++) {
      expect(
        deliveryDecision(row, time),
      ).toBe("send");

      row.status = "processing";
      row.attempts++;

      Object.assign(
        row,
        deliveryFailurePatch(row, time),
      );

      if (attempt < 4) {
        expect(
          row.next_attempt_at.getTime() - time,
        ).toBe(RETRY_DELAYS_MS[attempt - 1]);

        expect(
          deliveryDecision(row, time),
        ).toBe("waiting");

        time = row.next_attempt_at.getTime();
      }
    }

    expect(row.status).toBe("failed");
    expect(row.attempts).toBe(4);

    expect(
      deliveryDecision(row, time),
    ).toBe("exhausted");
  });

  it("does not reclaim processing after 120 seconds", () => {
    expect(
      deliveryDecision(
        job({
          status: "processing",
          attempts: 1,
        }),
        NOW + 121_000,
      ),
    ).toBe("processing");
  });

  it("stops pending jobs at the 23-hour boundary", () => {
    expect(
      deliveryDecision(
        job(),
        NOW + REPLAY_WINDOW_MS,
      ),
    ).toBe("exhausted");
  });

  it("does not reopen failed jobs or resend sent jobs", () => {
    expect(
      deliveryDecision(
        job({ status: "failed" }),
        NOW,
      ),
    ).toBe("exhausted");

    expect(
      deliveryDecision(
        job({ status: "sent" }),
        NOW + REPLAY_WINDOW_MS,
      ),
    ).toBe("sent");
  });
});