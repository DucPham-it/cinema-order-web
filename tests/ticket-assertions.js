import { expect } from "@playwright/test";

// Never put ticket values in a matcher, locator or diagnostic message.
export function expectCanonicalTicket(token) {
  const valid = typeof token === "string" && /^[ABCDEFGHJKMNPQRTUVWXY346789]{8}$/.test(token);
  expect(valid, "API ticket must have the canonical format").toBe(true);
}

export function expectDecodedTicket(decoded, token) {
  expect(typeof decoded === "string" && decoded === token, "QR must decode to the API ticket").toBe(true);
}

function formatted(token) {
  expectCanonicalTicket(token);
  return token.slice(0, 4) + "-" + token.slice(4);
}

export async function expectTicketText(page, token) {
  const code = formatted(token);
  const field = page.locator("li").filter({
    has: page.getByRole("button", { name: "Sao chép mã vé", exact: true }),
  }).locator("code:not(.booking-code-value):visible");
  await expect.poll(async () => {
    const values = await field.allTextContents();
    return values.length === 1 && values[0] === code;
  }, { message: "The visible ticket must match the API ticket in 4-4 format" }).toBe(true);
}

export async function expectTicketCopy(readClipboard, token) {
  const code = formatted(token);
  await expect.poll(async () => (await readClipboard()) === code,
    { message: "Clipboard must match the API ticket in 4-4 format" }).toBe(true);
}

export async function expectTicketAbsent(page, token) {
  const code = formatted(token);
  await expect.poll(async () => {
    const text = await page.locator("body").textContent();
    return text !== null && !text.includes(code) && !text.includes(token);
  }, { message: "Another account must not see the ticket code" }).toBe(true);
}
