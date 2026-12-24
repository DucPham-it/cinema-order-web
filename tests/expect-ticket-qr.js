import { expect } from "@playwright/test";
import { expectCanonicalTicket, expectDecodedTicket } from "./ticket-assertions.js";
import jsQR from "jsqr";

export async function expectTicketQr(page, token) {
  expectCanonicalTicket(token);
  const image = page.getByRole("img", { name: "Mã QR soát vé" });
  await expect(image).toBeVisible();
  const { pixels, width, height } = await image.evaluate(async img => {
    await img.decode();
    const canvas = document.createElement("canvas");
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(img, 0, 0);
    const { data, width, height } = ctx.getImageData(0, 0, canvas.width, canvas.height);
    return { pixels: Array.from(data), width, height };
  });
  const decoded = jsQR(new Uint8ClampedArray(pixels), width, height)?.data;
  expectDecodedTicket(decoded, token);
}
