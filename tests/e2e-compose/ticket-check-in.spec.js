import { expect, test } from "@playwright/test";

test("staff can paste a ticket and the real API enforces scope and one-time use", async ({ browser, baseURL }) => {
  test.skip(process.env.E2E_OPERATIONS_ENABLED !== "1", "Enable with a fresh operations fixture and the Core mount");
  const code = process.env.E2E_CHECK_IN_CODE;
  const password = process.env.TEST_SEED_PASSWORD;
  expect(code?.length).toBe(8);
  expect(password?.length).toBeGreaterThanOrEqual(8);
  const raw = ` ${code.slice(0, 4).toLowerCase()} - ${code.slice(4).toLowerCase()} `;

  async function checkInAs(email, statuses) {
    const context = await browser.newContext({ baseURL, serviceWorkers: "block" });
    try {
      const page = await context.newPage();
      await page.goto("/login");
      await page.getByLabel("Email", { exact: true }).fill(email);
      await page.getByLabel("Mật khẩu", { exact: true }).fill(password);
      await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
      await page.waitForURL((url) => url.pathname !== "/login");
      if (email === "staff@cinema.example") {
        await page.goto("/operations/showtimes");
        const row = page.getByRole("row").filter({ hasText: "Đang chiếu" });
        await row.getByRole("button", { name: "Khán giả" }).click();
        const panel = page.locator("section").filter({ has: page.getByRole("heading", { name: /Danh sách khán giả/ }) }).last();
        await expect(panel.getByRole("cell", { name: /\*+/ }).first()).toBeVisible();
      }
      if (!page.url().endsWith("/operations/check-in")) {
        await page.getByRole("link", { name: "Soát vé", exact: true }).click();
      }
      for (const status of statuses) {
        await page.getByLabel("Mã vé", { exact: true }).fill(raw);
        const responsePromise = page.waitForResponse((r) => r.url().endsWith("/api/v1/ticket-check-ins") && r.request().method() === "POST");
        await page.getByRole("button", { name: "Kiểm tra vé" }).click();
        const response = await responsePromise;
        expect(response.status()).toBe(status);
        if (status === 201) await expect(page.getByRole("status")).toContainText("Soát vé thành công");
        else if (status === 409) {
          await expect(page.getByRole("alert")).toHaveText("Vé đã được soát. Không thể soát lại.");
        } else if (status === 429) {
          expect((await response.json()).error.code).toBe("RATE_LIMITED");
          await expect(page.getByRole("alert")).toHaveText("Bạn thao tác quá nhiều. Vui lòng thử lại sau.");
          await expect(page.getByLabel("Mã vé", { exact: true })).toHaveValue(raw);
        } else {
          await expect(page.getByRole("alert")).toBeVisible();
          // Core counts this 404 and four malformed requests against this Staff account.
          const authorization = await response.request().headerValue("authorization");
          expect(authorization).toMatch(/^Bearer /);
          for (let i = 0; i < 4; i++) {
            const invalid = await page.request.post("/api/v1/ticket-check-ins", {
              headers: { authorization }, data: { qrToken: "short" },
            });
            expect(invalid.status()).toBe(422);
            expect((await invalid.json()).error.code).toBe("VALIDATION_ERROR");
          }
        }
      }
    } finally {
      await context.close();
    }
  }

  await checkInAs("staff02@cinema.example", [404, 429]);
  await checkInAs("staff@cinema.example", [201, 409]);
  await checkInAs("manager@cinema.example", [409]);
  await checkInAs("admin@cinema.example", [409]);
});
