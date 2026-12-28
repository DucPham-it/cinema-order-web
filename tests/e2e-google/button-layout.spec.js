import { expect, test } from "@playwright/test";

// Exercise the real React SDK adapter in Chromium. Google controls when the
// regular button is replaced by an iframe for a returning account.
const sdk = `
  window.google = { accounts: { id: {
    initialize() {},
    renderButton(container, options) {
      const preview = document.createElement("button");
      preview.textContent = options.text;
      preview.style.cssText = "display:block;height:40px;width:" + (options.width ?? 210) + "px";
      container.replaceChildren(preview);
      window.addEventListener("google-layout:personalize", () => {
        const frame = document.createElement("iframe");
        frame.title = "Personalized Google button fixture";
        frame.src = "https://accounts.google.com/gsi/button?hl=" + options.locale;
        frame.style.cssText = "display:block;border:0;margin:-2px -10px;height:48px;width:" + ((options.width ?? 340) + 20) + "px";
        container.replaceChildren(frame);
      }, { once: true });
    }
  } } };
`;

async function expectFits(wrap, content) {
  await expect(content).toBeVisible();
  const bounds = await wrap.boundingBox();
  const box = await content.boundingBox();
  expect(box.x).toBeGreaterThanOrEqual(bounds.x - 1);
  expect(box.x + box.width).toBeLessThanOrEqual(bounds.x + bounds.width + 1);
  expect(box.y).toBeGreaterThanOrEqual(bounds.y - 1);
  expect(box.y + box.height).toBeLessThanOrEqual(bounds.y + bounds.height + 1);
  expect(await content.evaluate(el => el.closest(".auth-panel").scrollWidth <= el.closest(".auth-panel").clientWidth + 1)).toBe(true);
}

for (const route of ["login", "register"]) {
  for (const width of [360, 768, 1280]) {
    for (const language of ["vi", "en"]) {
      for (const theme of ["light", "dark"]) {
        test(`${route} Google button fits at ${width}px in ${language}/${theme}`, async ({ page }, testInfo) => {
          await page.setViewportSize({ width, height: 850 });
          await page.addInitScript(({ language, theme }) => {
            localStorage.setItem("starlight-language", language);
            localStorage.setItem("starlight-theme", theme);
          }, { language, theme });
          await page.route("**/api/v1/auth/refresh", request => request.fulfill({ status: 401, json: {} }));
          await page.route("**/api/v1/auth/google/challenge", request => request.fulfill({
            json: { data: { nonce: "a".repeat(64), expiresIn: 300 } },
          }));
          await page.route(`https://accounts.google.com/gsi/client?hl=${language}`, request => request.fulfill({
            contentType: "text/javascript", body: sdk,
          }));
          await page.route(`https://accounts.google.com/gsi/button?hl=${language}`, request => request.fulfill({
            contentType: "text/html",
            body: '<meta charset="utf-8"><button style="box-sizing:border-box;position:absolute;inset:0;width:100%;height:100%">Returning account · fixture</button>',
          }));

          await page.goto(`/${route}`);
          await expect(page.locator("html")).toHaveAttribute("lang", language);
          await expect(page.locator(theme === "dark" ? "html[data-theme=dark]" : "html:not([data-theme])")).toBeAttached();
          const wrap = page.locator(".google-auth-button-wrap");
          const preview = wrap.getByRole("button", { name: route === "login" ? "signin_with" : "signup_with" });
          await expectFits(wrap, preview);
          const form = page.locator(".auth-panel form");
          const formBounds = await form.boundingBox();

          await page.evaluate(() => window.dispatchEvent(new Event("google-layout:personalize")));
          const frame = wrap.locator("iframe");
          await expect(frame.contentFrame().getByRole("button")).toHaveText("Returning account · fixture");
          await expectFits(wrap, frame);
          expect(await frame.evaluate(el => el.parentElement.clientHeight)).toBeGreaterThanOrEqual(44);
          expect(await page.locator("html").evaluate(el => el.scrollWidth)).toBeLessThanOrEqual(width);
          expect(await form.boundingBox()).toEqual(formBounds);
          if (process.env.GOOGLE_LAYOUT_SCREENSHOTS === "1") {
            await page.locator(".auth-panel").screenshot({ path: testInfo.outputPath("personalized.png") });
          }

          const personalizedFrame = await frame.elementHandle();
          await page.setViewportSize({ width: width === 360 ? 1280 : 360, height: 850 });
          // Allow the resize observer and React effects to finish before checking
          // that the SDK's personalized iframe survived the resize.
          await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
          if (process.env.GOOGLE_LAYOUT_SCREENSHOTS === "1") {
            await page.locator(".auth-panel").screenshot({ path: testInfo.outputPath("after-resize.png") });
          }
          expect(await personalizedFrame.evaluate(el => el.isConnected)).toBe(true);
          await expectFits(wrap, frame);
        });
      }
    }
  }
}
