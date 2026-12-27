import { expect } from "@playwright/test";

export async function simulatePayment(page, outcome = "succeeded") {
  const chooseOutcome = page.getByRole("button", {
    name: outcome === "succeeded" ? "Thanh toán thành công" : "Thanh toán thất bại",
  });
  const check = page.getByRole("button", { name: "Kiểm tra giao dịch" });
  const created = page.waitForResponse(response =>
    response.request().method() === "POST" && response.url().endsWith("/payments"));
  const simulated = page.waitForResponse(response =>
    response.request().method() === "POST" && response.url().endsWith("/simulations"));
  await chooseOutcome.click();
  if ((await created).status() === 202) {
    await expect(check).toBeVisible();
    await expect.poll(async () => {
      if (await chooseOutcome.isVisible() && await chooseOutcome.isEnabled()) return true;
      if (await check.isVisible() && await check.isEnabled()) await check.click();
      return false;
    }, { timeout: 15000, intervals: [1000, 2000, 3000] }).toBe(true);
    await chooseOutcome.click();
  }
  expect((await simulated).status()).toBe(202);
}
