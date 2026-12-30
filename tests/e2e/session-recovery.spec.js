import { test, expect } from "@playwright/test";
import { example, openAccountMenu, respond, signIn } from "./helpers.js";

test("Customer stays signed out after reloading and can retry logout from the UI", async ({ page, context }) => {
  const logoutEndpoint = "**/api/v1/auth/logout";
  let refreshRequests = 0;
  await page.route("**/api/v1/auth/refresh", async route => {
    refreshRequests += 1;
    const cookie = await route.request().headerValue("cookie");
    const status = cookie?.includes("refresh_token=active-session") ? 200 : 401;
    await route.fulfill({ status, json: example("/auth/refresh", "post", status) });
  });
  await respond(page, "**/api/v1/me", "/me", "get", 200);
  await page.route(logoutEndpoint, route => route.abort("internetdisconnected"), { times: 1 });
  await signIn(page, "customer");
  const logout = (await openAccountMenu(page)).getByRole("button", { name: "Đăng xuất", exact: true });
  await expect(logout).toBeVisible();
  await context.addCookies([{
    name: "refresh_token", value: "active-session", domain: new URL(page.url()).hostname,
    path: "/api/v1/auth", httpOnly: true, sameSite: "Strict",
  }]);

  const failed = page.waitForEvent("requestfailed", {
    predicate: request => request.url().endsWith("/auth/logout"), timeout: 5000,
  });
  await logout.click();
  expect((await failed).failure()?.errorText).toContain("ERR_INTERNET_DISCONNECTED");
  await expect(page.getByRole("alert")).toContainText("chưa xác nhận đăng xuất");
  await expect(page.getByRole("button", { name: "Menu tài khoản" })).toHaveCount(0);

  const refreshesBeforeReload = refreshRequests;
  await page.reload();
  const retry = page.getByRole("button", { name: "Thử lại đăng xuất" });
  await expect(retry).toBeVisible();
  await expect(page.getByRole("button", { name: "Menu tài khoản" })).toHaveCount(0);
  expect(refreshRequests).toBe(refreshesBeforeReload);

  await page.route(logoutEndpoint, route => route.fulfill({
    json: example("/auth/logout", "post", 200),
    headers: { "Set-Cookie": "refresh_token=; Max-Age=0; Path=/api/v1/auth; HttpOnly; SameSite=Strict" },
  }));
  const result = page.waitForResponse(response => response.url().endsWith("/auth/logout"));
  await retry.click();
  expect((await result).status()).toBe(200);
  await expect(page.getByText("Đang đăng xuất…", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("alert").filter({ hasText: "chưa xác nhận đăng xuất" })).toHaveCount(0);

  const refresh = page.waitForResponse(response => response.url().endsWith("/auth/refresh"));
  await page.reload();
  expect((await refresh).status()).toBe(401);
  await expect(page.getByRole("link", { name: "Đăng nhập", exact: true })).toBeVisible();
  await expect(retry).toHaveCount(0);
});

test("Customer can retry logout after reload when localStorage writes run out of quota", async ({ page, context }) => {
  const key = "cinema.pendingLogout";
  const logoutEndpoint = "**/api/v1/auth/logout";
  const validCookie = "active-session";
  let refreshRequests = 0;

  await page.addInitScript(() => {
    const setItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (this === window.localStorage) throw new DOMException("Storage is full", "QuotaExceededError");
      return setItem.call(this, key, value);
    };
  });
  await page.route("**/api/v1/auth/refresh", async route => {
    refreshRequests += 1;
    const cookie = await route.request().headerValue("cookie");
    const status = cookie?.includes(`refresh_token=${validCookie}`) ? 200 : 401;
    await route.fulfill({ status, json: example("/auth/refresh", "post", status) });
  });
  await respond(page, "**/api/v1/me", "/me", "get", 200);
  await page.route(logoutEndpoint, route => route.abort("internetdisconnected"), { times: 1 });
  await signIn(page, "customer");
  await context.addCookies([{
    name: "refresh_token", value: validCookie, domain: new URL(page.url()).hostname,
    path: "/api/v1/auth", httpOnly: true, sameSite: "Strict",
  }]);

  const failed = page.waitForEvent("requestfailed", { predicate: request => request.url().endsWith("/auth/logout") });
  await (await openAccountMenu(page)).getByRole("button", { name: "Đăng xuất", exact: true }).click();
  expect((await failed).failure()?.errorText).toContain("ERR_INTERNET_DISCONNECTED");
  const retry = page.getByRole("button", { name: "Thử lại đăng xuất" });
  await expect(retry).toBeVisible();
  const readIntent = () => page.evaluate(name => sessionStorage.getItem(name), key);
  const pending = await readIntent();
  expect(pending).toMatch(/^[0-9a-f-]{36}$/);
  expect(await page.evaluate(name => localStorage.getItem(name), key)).toBeNull();
  expect(await context.cookies()).toContainEqual(expect.objectContaining({ name: "refresh_token", value: validCookie }));

  const refreshesBeforeReload = refreshRequests;
  await page.reload();
  await expect(retry).toBeVisible();
  await expect(page.getByRole("link", { name: "Đăng nhập", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Menu tài khoản" })).toHaveCount(0);
  expect(refreshRequests).toBe(refreshesBeforeReload);
  expect(await readIntent()).toBe(pending);

  await page.route(logoutEndpoint, async route => {
    expect(await route.request().headerValue("cookie")).toContain(`refresh_token=${validCookie}`);
    await route.fulfill({
      json: example("/auth/logout", "post", 200),
      headers: { "Set-Cookie": "refresh_token=; Max-Age=0; Path=/api/v1/auth; HttpOnly; SameSite=Strict" },
    });
  });
  const result = page.waitForResponse(response => response.url().endsWith("/auth/logout"));
  await retry.click();
  expect((await result).status()).toBe(200);
  await expect.poll(readIntent).toBeNull();
  await expect(retry).toHaveCount(0);
  expect((await context.cookies()).some(cookie => cookie.name === "refresh_token")).toBe(false);
});

test("Pending logout is shared across tabs and an unauthenticated retry completes it", async ({ page, context, browser, baseURL }) => {
  await respond(page, "**/api/v1/auth/refresh", "/auth/refresh", "post", 401);
  await signIn(page, "customer");
  const logout = (await openAccountMenu(page)).getByRole("button", { name: "Đăng xuất", exact: true });
  await expect(logout).toBeVisible();
  await context.addCookies([{
    name: "refresh_token", value: "active-session", domain: new URL(page.url()).hostname,
    path: "/api/v1/auth", httpOnly: true, sameSite: "Strict",
  }]);

  const otherTab = await context.newPage();
  await respond(otherTab, "**/api/v1/auth/refresh", "/auth/refresh", "post", 200);
  await respond(otherTab, "**/api/v1/me", "/me", "get", 200);
  await otherTab.goto("/login");
  await expect(otherTab.getByRole("button", { name: "Menu tài khoản" })).toBeVisible();

  const logoutEndpoint = "**/api/v1/auth/logout";
  await page.route(logoutEndpoint, route => route.abort("internetdisconnected"), { times: 1 });
  await logout.click();
  const retry = page.getByRole("button", { name: "Thử lại đăng xuất" });
  const otherRetry = otherTab.getByRole("button", { name: "Thử lại đăng xuất" });
  await expect(retry).toBeVisible();
  await expect(otherRetry).toBeVisible();
  await expect(otherTab.getByRole("button", { name: "Menu tài khoản" })).toHaveCount(0);

  const reopened = await browser.newContext({ baseURL, storageState: await context.storageState() });
  try {
    const reopenedTab = await reopened.newPage();
    let refreshRequests = 0;
    await reopenedTab.route("**/api/v1/auth/refresh", route => {
      refreshRequests += 1;
      return route.fulfill({ json: example("/auth/refresh", "post", 200) });
    });
    await respond(reopenedTab, "**/api/v1/me", "/me", "get", 200);
    await reopenedTab.goto("/login");
    await expect(reopenedTab.getByRole("button", { name: "Thử lại đăng xuất" })).toBeVisible();
    await expect(reopenedTab.getByRole("button", { name: "Menu tài khoản" })).toHaveCount(0);
    expect(refreshRequests).toBe(0);
  } finally {
    await reopened.close();
  }

  for (const [status, code] of [[403, "FORBIDDEN"], [503, "SERVICE_UNAVAILABLE"], [401, "INVALID_CREDENTIALS"]]) {
    await page.route(logoutEndpoint, route => route.fulfill({ status, json: { error: { code } } }), { times: 1 });
    const response = page.waitForResponse(result => result.url().endsWith("/auth/logout"));
    await retry.click();
    expect((await response).status()).toBe(status);
    await expect(retry).toBeVisible();
  }

  await context.clearCookies({ name: "refresh_token" });
  await respond(page, logoutEndpoint, "/auth/logout", "post", 401);
  const response = page.waitForResponse(result => result.url().endsWith("/auth/logout"));
  await retry.click();
  expect((await response).status()).toBe(401);
  await expect(retry).toHaveCount(0);
  await expect(otherRetry).toHaveCount(0);
  await expect(page.getByRole("alert").filter({ hasText: "chưa xác nhận đăng xuất" })).toHaveCount(0);
  await expect(otherTab.getByRole("button", { name: "Menu tài khoản" })).toHaveCount(0);
});

test("Customer remains signed in when two tabs refresh together", async ({ page, context }) => {
  const other = await context.newPage();
  const tabs = [page, other];
  const initialToken = "initial-session";
  let latestCookie = `refresh_token=${initialToken}`;
  let revoked = false;
  let rotations = 0;
  let finishFirstRefresh;
  const secondRequest = new Promise(resolve => { finishFirstRefresh = resolve; });

  await context.route("**/api/v1/auth/refresh", async route => {
    const cookie = (await route.request().headerValue("cookie"))?.split(/;\s*/)
      .find(pair => pair.startsWith("refresh_token="));
    if (cookie && cookie !== latestCookie) {
      revoked = true;
      finishFirstRefresh();
    }
    if (!cookie || revoked) {
      return route.fulfill({ status: 401, json: example("/auth/refresh", "post", 401) });
    }

    const nextCookie = `refresh_token=rotated-${++rotations}`;
    latestCookie = nextCookie;
    // Allow the other tab to send the original cookie before the first response arrives.
    // The timeout also permits clients that serialize refresh requests across tabs.
    if (rotations === 1) {
      let timeout;
      await Promise.race([secondRequest, new Promise(resolve => { timeout = setTimeout(resolve, 2000); })]);
      clearTimeout(timeout);
    }
    return route.fulfill({
      json: example("/auth/refresh", "post", 200),
      headers: { "Set-Cookie": `${nextCookie}; Path=/api/v1/auth; HttpOnly; SameSite=Strict` },
    });
  });

  for (const tab of tabs) {
    await respond(tab, "**/api/v1/me", "/me", "get", 200);
    await tab.goto("/login");
    await expect(tab.getByRole("link", { name: "Đăng nhập", exact: true })).toBeVisible();
  }
  await context.addCookies([{
    name: "refresh_token", value: initialToken, domain: new URL(page.url()).hostname,
    path: "/api/v1/auth", httpOnly: true, sameSite: "Strict",
  }]);
  await Promise.all(tabs.map(tab => tab.reload()));
  const signedIn = await Promise.all(tabs.map(async tab => {
    const account = tab.getByRole("button", { name: "Menu tài khoản" });
    const login = tab.getByRole("banner").getByRole("link", { name: "Đăng nhập", exact: true });
    await expect(account.or(login)).toBeVisible();
    return account.isVisible();
  }));
  expect({ signedIn, revoked }).toEqual({ signedIn: [true, true], revoked: false });
});

test("mock shared cookie from tab B cannot replay tab A's password change", async ({ page, context }) => {
  const other = await context.newPage();
  const secondId = "00000000-0000-4000-8000-000000000002";
  for (const [tab, account] of [[page, "A"], [other, "B"]]) {
    await respond(tab, "**/api/v1/auth/refresh", "/auth/refresh", "post", 401);
    await tab.route("**/api/v1/auth/login", route => {
      const body = example("/auth/login", "post", 200);
      body.data.accessToken = "token-" + account;
      if (account === "B") body.data.user.id = secondId;
      return route.fulfill({ json: body, headers: { "Set-Cookie": "refresh_token=" + account + "; Path=/api/v1/auth; HttpOnly; SameSite=Strict" } });
    });
    await tab.goto("/login");
    await tab.getByLabel("Email", { exact: true }).fill(account + "@example.test");
    await tab.getByLabel("Mật khẩu", { exact: true }).fill("demo-pass-123");
    await tab.getByRole("button", { name: "Đăng nhập", exact: true }).click();
    await tab.waitForURL(url => url.pathname !== "/login");
    await (await openAccountMenu(tab)).getByRole("link", { name: "Đổi mật khẩu" }).click();
    await expect(tab.getByLabel("Mật khẩu hiện tại")).toBeVisible();
  }

  const writes = [];
  const checks = [];
  await page.route("**/api/v1/me/password", route => {
    writes.push(route.request().headers().authorization);
    const body = example("/me/password", "put", 401);
    body.error.code = "UNAUTHENTICATED";
    return route.fulfill({ status: 401, json: body });
  });
  await page.route("**/api/v1/auth/refresh", async route => {
    expect(await route.request().headerValue("cookie")).toContain("refresh_token=B");
    const body = example("/auth/refresh", "post", 200);
    body.data.accessToken = "token-B";
    await route.fulfill({ json: body });
  });
  await page.route("**/api/v1/me", route => {
    checks.push(route.request().headers().authorization);
    const body = example("/me", "get", 200);
    body.data.id = secondId;
    return route.fulfill({ json: body });
  });
  await page.getByLabel("Mật khẩu hiện tại").fill("demo-pass-123");
  await page.getByLabel("Mật khẩu mới", { exact: true }).fill("demo-next-456");
  const confirm = page.getByLabel("Xác nhận mật khẩu mới", { exact: true });
  if (await confirm.count()) await confirm.fill("demo-next-456");
  await page.getByRole("button", { name: "Xác nhận" }).click();
  await expect(page).toHaveURL(/\/login$/);
  expect(checks).toEqual(["Bearer token-B"]);
  expect(writes).toEqual(["Bearer token-A"]);
  await expect(page.getByRole("button", { name: "Menu tài khoản" })).toHaveCount(0);
  await expect(other.getByLabel("Mật khẩu hiện tại")).toBeVisible();
  expect(await context.cookies()).toContainEqual(expect.objectContaining({ name: "refresh_token", value: "B" }));
});


for (const mode of ["normal", "blocked storage", "stale fallback cookie"]) {
  test(
    `A cannot retry logout against B after offline logout and quota failure (${mode})`,
    async ({ page, context }) => {
      const other = await context.newPage();

      const key = "cinema.pendingLogout";

      const logout = tab =>
        tab.getByRole("button", {
          name: "Đăng xuất",
          exact: true,
        });

      const retry = page.getByRole("button", {
        name: "Thử lại đăng xuất",
      });

      const accountMenu = other.getByRole("button", {
        name: "Menu tài khoản",
      });

      const idB = "00000000-0000-4000-8000-000000000002";

      const cookie = value =>
        "refresh_token=" + value +
        "; Path=/api/v1/auth; HttpOnly; SameSite=Strict";

      const attempts = [];
      const identities = [];

      // Simulate localStorage quota failure in tab A.
      await page.addInitScript(scenario => {
        const original = Storage.prototype.setItem;

        Storage.prototype.setItem = function (name, value) {
          if (this === localStorage) {
            throw new DOMException(
              "Full",
              "QuotaExceededError"
            );
          }

          return original.call(this, name, value);
        };

        if (scenario === "stale fallback cookie") {
          // Keep A's cookie snapshot visible while B's storage event is delivered.
          const cookie = Object.getOwnPropertyDescriptor(Document.prototype, "cookie");
          const snapshot = cookie.get.call(document);
          if (snapshot.includes("cinemaLoginVersion=")) {
            Object.defineProperty(document, "cookie", {
              get: () => snapshot,
              set: value => cookie.set.call(document, value),
            });
          }
        }
        if (scenario === "blocked storage") {
          window.addEventListener(
            "storage",
            event => event.stopImmediatePropagation(),
            true
          );
        }
      }, mode);

      for (const [tab, account] of [
        [page, "A"],
        [other, "B"],
      ]) {
        await tab.route(
          "**/api/v1/auth/login",
          route => {
            const body = example("/auth/login", "post", 200);

            body.data.accessToken = "token-" + account;

            if (account === "B") {
              body.data.user.id = idB;
            }

            return route.fulfill({
              json: body,
              headers: {
                "Set-Cookie": cookie(account),
              },
            });
          }
        );

        await tab.route(
          "**/api/v1/auth/refresh",
          async route => {
            const header =
              await route.request().headerValue("cookie");

            const owner = header?.match(
              /(?:^|;\s*)refresh_token=([AB])(?:;|$)/
            )?.[1];

            if (!owner) {
              return route.fulfill({
                status: 401,
                json: example("/auth/refresh", "post", 401),
              });
            }

            const body = example(
              "/auth/refresh",
              "post",
              200
            );

            body.data.accessToken = "token-" + owner;

            return route.fulfill({ json: body });
          }
        );

        await tab.route("**/api/v1/me", route => {
          const auth = route.request().headers().authorization;

          identities.push(auth);

          const body = example("/me", "get", 200);

          if (auth === "Bearer token-B") {
            body.data.id = idB;
          }

          return route.fulfill({ json: body });
        });

        await tab.route(
          "**/api/v1/auth/logout",
          async route => {
            if (tab === page) {
              attempts.push(
                await route.request().headerValue("cookie")
              );

              if (attempts.length === 1) {
                return route.abort("internetdisconnected");
              }
            }

            return route.fulfill({
              json: example("/auth/logout", "post", 200),
              headers: {
                "Set-Cookie": cookie("") + "; Max-Age=0",
              },
            });
          }
        );
      }

      async function enter(tab, account) {
        await tab.goto("/login");

        await tab.getByLabel("Email", {
          exact: true,
        }).fill(account + "@example.test");

        await tab.getByLabel("Mật khẩu", {
          exact: true,
        }).fill("demo-pass-123");

        await tab.getByRole("button", {
          name: "Đăng nhập",
          exact: true,
        }).click();

        await tab.waitForURL(url => url.pathname !== "/login");
        await expect(tab.getByRole("button", { name: "Menu tài khoản" })).toBeVisible();
      }

      // Tab A logs in and fails to log out.
      await enter(page, "A");

      await openAccountMenu(page);
      await logout(page).click();

      await expect(retry).toBeVisible();

      await page.reload();

      await expect(retry).toBeVisible();

      const pending = () =>
        page.evaluate(
          k => sessionStorage.getItem(k),
          key
        );

      expect(await pending()).toBeTruthy();

      // Tab B restores account A.
      await other.goto("/login");

      await expect(accountMenu).toBeVisible();

      expect(identities.at(-1)).toBe("Bearer token-A");

      // Tab B logs out and signs in as account B.
      const signedOut = other.waitForResponse(r => r.url().endsWith("/auth/logout"));
      await openAccountMenu(other);
      await logout(other).click();
      expect((await signedOut).status()).toBe(200);

      await expect.poll(() =>
        other.evaluate(
          k => localStorage.getItem(k),
          key
        )
      ).toBeNull();

      await expect(
        other.getByRole("link", {
          name: "Đăng nhập",
          exact: true,
        })
      ).toBeVisible();

      await enter(other, "B");

      // Retry even when tab A missed the storage event.
      if (mode === "blocked storage") {
        await retry.click();
      }

      await expect(retry).toHaveCount(0);

      await expect.poll(pending).toBeNull();

      // Only the original failed logout request is allowed.
      expect(attempts).toEqual([
        expect.stringContaining("refresh_token=A"),
      ]);

      // Account B's refresh cookie must survive.
      expect(await context.cookies()).toContainEqual(
        expect.objectContaining({
          name: "refresh_token",
          value: "B",
        })
      );

      identities.length = 0;

      // Account B must remain authenticated after reload.
      await other.reload();

      await expect(accountMenu).toBeVisible();

      expect(identities.at(-1)).toBe("Bearer token-B");
    }
  );
}
