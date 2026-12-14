import { describe, expect, it, vi } from "vitest";
import QRCode from "qrcode";
import { createMailSender, readMailConfig, renderMail } from "../src/modules/jobs/mail.js";

const recipient = "demo@example.test";
const production = {
  NODE_ENV: "production",
  MAIL_TRANSPORT: "resend",
  MAIL_DEMO_RECIPIENT: recipient,
  MAIL_ACTION_ORIGIN: "https://cinema.example.test",
  RESEND_API_KEY: "test-key",
};

it("sets the default provider timeout to 10 seconds", async () => {
  const timeout = vi.spyOn(AbortSignal, "timeout");
  try {
    const post = vi.fn(async () => Response.json({ id: "provider-id" }));
    const send = createMailSender(readMailConfig(production), post);
    await send({ to: recipient, subject: "Test", text: "Test" }, "stable-key");
    expect(timeout).toHaveBeenCalledWith(10_000);
    expect(post.mock.calls[0][1].signal).toBeInstanceOf(AbortSignal);
  } finally {
    timeout.mockRestore();
  }
});

describe("Customer email templates", () => {
  it.each([
    ["verify_email", "Xác thực", "24 giờ"],
    ["reset_password", "Đặt lại", "30 phút"],
  ])("renders action links and expiry for %s", async (template, title, lifetime) => {
    const actionUrl = "https://cinema.example.test/action?token=example&v=1";
    const mail = await renderMail({ template, recipient, data: { actionUrl } });
    expect(mail.subject).toContain(title);
    expect(mail.to).toBe(recipient);
    expect(mail.text).toContain(actionUrl);
    expect(mail.html).toContain('href="https://cinema.example.test/action?token=example&amp;v=1"');
    for (const content of [mail.text, mail.html]) {
      expect(content).toContain(lifetime);
      expect(content).toContain("một lần");
    }
    expect(mail.attachments).toBeUndefined();
  });

  it.each([null, "B".repeat(43)])("pairs seats with canonical PNGs and readable codes (%s)", async (bookingCode) => {
    const tickets = [
      { seatLabel: "A2", qrToken: "K7M9Q3XA" },
      { seatLabel: "A1<test>", qrToken: "ABCDEFGH" },
    ];
    const mail = await renderMail({ template: "ticket_issued", recipient, data: { bookingCode, tickets } });
    expect(mail.html).toContain("A1&lt;test&gt;");
    expect(mail.html).not.toContain("<test>");
    expect(mail.attachments).toHaveLength(2);
    for (const content of [mail.text, mail.html]) {
      expect(content).not.toContain("null");
      expect(content.includes("Mã đặt vé")).toBe(bookingCode !== null);
      if (bookingCode) expect(content).toContain(bookingCode);
      expect(content).toMatch(/A2[\s\S]*K7M9-Q3XA[\s\S]*A1[\s\S]*ABCD-EFGH/);
    }
    for (const [i, file] of mail.attachments.entries()) {
      expect(mail.html).toContain('src="cid:' + file.cid + '"');
      const expected = await QRCode.toBuffer(tickets[i].qrToken, { width: 320, errorCorrectionLevel: "M" });
      expect(file.content.equals(expected)).toBe(true);
    }
    const post = vi.fn(async () => Response.json({ id: "provider-id" }));
    const send = createMailSender(readMailConfig(production), post);
    await send(mail, "stable-key");
    const payload = JSON.parse(post.mock.calls[0][1].body);
    expect(payload.to).toEqual([recipient]);
    expect(payload.attachments.map((a) => a.content_id)).toEqual(mail.attachments.map((a) => a.cid));
    expect(payload.attachments[0].content_type).toBe("image/png");
  });

  it.each([
    { MAIL_ACTION_ORIGIN: "http://cinema.example.test" },
    { MAIL_DEMO_RECIPIENT: "" },
    { RESEND_API_KEY: "" },
    { MAIL_TRANSPORT: "smtp" },
  ])("rejects incomplete production settings (%j)", (override) => {
    expect(() => readMailConfig({ ...production, ...override })).toThrow();
  });
});
