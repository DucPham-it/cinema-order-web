
import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { testOrigin } from "./readiness.js";

const API = "/api/v1";
const MAILPIT = "http://127.0.0.1:8026";

test.setTimeout(90_000);

function waitForPost(page, path) {
  return page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === `${API}${path}` &&
      response.request().method() === "POST",
  );
}

async function findVerificationLink(request, email) {
  let messageId;

  await expect.poll(
    async () => {
      const response = await request.get(
        `${MAILPIT}/api/v1/search`,
        {
          params: { query: `to:${email}` },
        },
      );

      expect(response.status()).toBe(200);

      const body = await response.json();

      const message = body.messages?.find(
        (item) =>
          item.Subject === "Xác thực email Cinema" &&
          item.To?.some(
            (recipient) => recipient.Address === email,
          ),
      );

      messageId = message?.ID;

      return Boolean(messageId);
    },
    {
      timeout: 30_000,
      intervals: [500, 1000, 2000],
    },
  ).toBe(true);

  const response = await request.get(
    `${MAILPIT}/api/v1/message/${encodeURIComponent(messageId)}`,
  );

  expect(response.status()).toBe(200);

  const message = await response.json();

  const link = message.Text?.match(
    /https?:\/\/[^\s<>]+\/verify-email\?token=[^\s<>]+/,
  )?.[0];

  if (!link) {
    throw new Error("Verification link missing from email");
  }

  const url = new URL(link);

  expect(url.origin).toBe(testOrigin);
  expect(url.pathname).toBe("/verify-email");
  expect(Boolean(url.searchParams.get("token"))).toBe(true);

  return url;
}

async function submitLogin(page, email, password) {
  await page.getByLabel("Email", { exact: true }).fill(email);

  await page.getByLabel("Mật khẩu", { exact: true })
    .fill(password);

  const response = waitForPost(page, "/auth/login");

  await page.getByRole("button", {
    name: "Đăng nhập",
    exact: true,
  }).click();

  return response;
}

test(
  "W3-N1-AC13: Customer registers, verifies email, logs in, refreshes and logs out",
  async ({ page, request, context }) => {
    const email = `n1-${randomUUID()}@example.test`;
    const password = `Aa1!${randomUUID()}`;
    const fullName = "N1 E2E Customer";

    // 1. Register through the real SPA.
    await page.goto("/register");

    await page.getByLabel("Họ tên", { exact: true })
      .fill(fullName);

    await page.getByLabel("Email", { exact: true })
      .fill(email);

    await page.getByLabel("Mật khẩu", { exact: true })
      .fill(password);

    const registered = waitForPost(page, "/auth/register");

    await page.getByRole("button", {
      name: "Xác nhận",
      exact: true,
    }).click();

    expect((await registered).status()).toBe(202);

    await expect(page.getByRole("status"))
      .toContainText("Kiểm tra email");

    // 2. Unverified Customer cannot log in.
    await page.goto("/login");

    const unverified = await submitLogin(
      page,
      email,
      password,
    );

    expect(unverified.status()).toBe(403);

    expect((await unverified.json()).error.code)
      .toBe("ACCOUNT_NOT_ACTIVE");

    await expect(page.getByRole("alert")).toBeVisible();

    // 3. Read the actual verification email from Mailpit.
    const verificationUrl = await findVerificationLink(
      request,
      email,
    );

    // 4. Verify the account through the SPA.
    await page.goto(verificationUrl.href);

    const verified = waitForPost(
      page,
      "/auth/email-verifications",
    );

    await page.getByRole("button", {
      name: "Xác nhận",
      exact: true,
    }).click();

    expect((await verified).status()).toBe(200);

    await expect(page.getByRole("status"))
      .toContainText("Email đã xác thực");

    
// W3-N1-AC13: Verification token cannot be reused.
await page.goto(verificationUrl.href);

const replayed = waitForPost(
  page,
  "/auth/email-verifications",
);

await page.getByRole("button", {
  name: "Xác nhận",
  exact: true,
}).click();

const replayResponse = await replayed;

expect(replayResponse.status()).toBe(409);

expect((await replayResponse.json()).error.code)
  .toBe("TOKEN_INVALID_OR_EXPIRED");

await expect(page.getByRole("alert")).toBeVisible();


    // 5. Invalid credentials are rejected.
    await page.goto("/login");

    const invalid = await submitLogin(
      page,
      email,
      "WrongPassword!123",
    );

    expect(invalid.status()).toBe(401);

    expect((await invalid.json()).error.code)
      .toBe("INVALID_CREDENTIALS");

    await expect(page.getByRole("alert")).toBeVisible();

    // 6. Verified Customer can log in.
    const loggedIn = await submitLogin(
      page,
      email,
      password,
    );

    expect(loggedIn.status()).toBe(200);

    const { data } = await loggedIn.json();

    expect(data.user).toMatchObject({
      email,
      fullName,
      role: "customer",
      emailVerified: true,
    });

    expect(Boolean(data.accessToken)).toBe(true);

    expect(data).not.toHaveProperty("refreshToken");
    expect(data.user).not.toHaveProperty("password");
    expect(data.user).not.toHaveProperty("passwordHash");
    expect(data.user).not.toHaveProperty("password_hash");


    // W3-N1-AC13: Customer cannot access operational APIs.
    const headers = {
    Authorization: `Bearer ${data.accessToken}`,
    };

    const adminDenied = await request.get(
    `${API}/admin/users`,
    { headers },
    );

    expect(adminDenied.status()).toBe(403);

    const operationsDenied = await request.get(
    `${API}/operations/showtimes`,
    { headers },
    );

    expect(operationsDenied.status()).toBe(403);

    // Customer can still access their own profile.
    const profile = await request.get(
    `${API}/me`,
    { headers },
    );

    expect(profile.status()).toBe(200);

    expect((await profile.json()).data).toMatchObject({
    id: data.user.id,
    email,
    role: "customer",
    emailVerified: true,
    });


    await expect(page.getByRole("button", {
      name: "Đăng xuất",
      exact: true,
    })).toBeVisible();

    // 7. Inspect refresh cookie attributes.
    const cookies = await context.cookies();

    const refreshCookie = cookies.find(
      (cookie) => cookie.name === "refresh_token",
    );

    expect(Boolean(refreshCookie)).toBe(true);
    expect(refreshCookie.httpOnly).toBe(true);
    expect(refreshCookie.secure).toBe(true);
    expect(refreshCookie.sameSite).toBe("Strict");
    expect(refreshCookie.path).toBe("/api/v1/auth");

    // 8. Reload must restore the session through refresh.
    const refreshed = waitForPost(page, "/auth/refresh");

    await page.reload();

    expect((await refreshed).status()).toBe(200);

    await expect(page.getByRole("button", {
      name: "Đăng xuất",
      exact: true,
    })).toBeVisible();

    // 9. Logout through the real SPA.
    const loggedOut = waitForPost(page, "/auth/logout");

    await page.getByRole("button", {
      name: "Đăng xuất",
      exact: true,
    }).click();

    expect((await loggedOut).status()).toBe(200);

    await expect(page.getByRole("button", {
      name: "Đăng xuất",
      exact: true,
    })).toHaveCount(0);

    expect(
      (await context.cookies()).some(
        (cookie) => cookie.name === "refresh_token",
      ),
    ).toBe(false);

    // 10. Refresh without a valid session must fail.
    const denied = await context.request.post(
      `${API}/auth/refresh`,
      {
        headers: { Origin: testOrigin },
      },
    );

    expect(denied.status()).toBe(401);
  },
);
