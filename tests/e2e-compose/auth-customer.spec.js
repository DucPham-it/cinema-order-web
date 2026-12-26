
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



async function findVerificationLink(
  request,
  email,
  type = "verify",
) {
  const subject = type === "reset"
    ? "Đặt lại mật khẩu Cinema"
    : "Xác thực email Cinema";

  const path = type === "reset"
    ? "/reset-password"
    : "/verify-email";

  let messageId;

  await expect.poll(async () => {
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
        item.Subject === subject &&
        item.To?.some(
          (recipient) => recipient.Address === email,
        ),
    );

    messageId = message?.ID;

    return Boolean(messageId);
  }, {
    timeout: 30_000,
    intervals: [500, 1000, 2000],
  }).toBe(true);

  const response = await request.get(
    `${MAILPIT}/api/v1/message/${encodeURIComponent(messageId)}`,
  );

  expect(response.status()).toBe(200);

  const message = await response.json();

  const link = message.Text?.match(
    new RegExp(
      `https?://[^\\s<>]+${path}\\?token=[^\\s<>]+`,
    ),
  )?.[0];

  if (!link) {
    throw new Error("Action link missing from email");
  }

  const url = new URL(link);

  expect(url.origin).toBe(testOrigin);
  expect(url.pathname).toBe(path);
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


test(
  "W3-N1-AC04: Customer profile and password reset UI",
  async ({ page, request, context }) => {
    const email = `n1-profile-${randomUUID()}@example.test`;
    const password = `Aa1!${randomUUID()}`;
    const newPassword = `Bb2!${randomUUID()}`;

    const fullName = "N1 Profile Customer";
    const updatedName = "N1 Updated Customer";
    const phone = "0901234567";

    // 1. Prepare an isolated verified Customer.
    const registered = await request.post(
      `${API}/auth/register`,
      {
        headers: { Origin: testOrigin },
        data: { email, password, fullName },
      },
    );

    expect(registered.status()).toBe(202);

    const verificationUrl = await findVerificationLink(
      request,
      email,
    );

    const verified = await request.post(
      `${API}/auth/email-verifications`,
      {
        headers: { Origin: testOrigin },
        data: {
          token: verificationUrl.searchParams.get("token"),
        },
      },
    );

    expect(verified.status()).toBe(200);

    // 2. Login.
    await page.goto("/login");

    const loggedIn = await submitLogin(
      page,
      email,
      password,
    );

    expect(loggedIn.status()).toBe(200);

    const { data: session } = await loggedIn.json();

    await expect(page.getByRole("button", {
      name: "Đăng xuất",
      exact: true,
    })).toBeVisible();

    // 3. Profile loads from the real /me API.
    await page.goto("/profile");

    await expect(page.getByLabel("Họ và tên", {
      exact: true,
    })).toHaveValue(fullName);

    // 4. Invalid phone shows a validation error.
    await page.getByLabel("Số điện thoại", {
      exact: true,
    }).fill("abc");

    await page.getByRole("button", {
      name: "Lưu thay đổi",
      exact: true,
    }).click();

    await expect(page.getByText(
      "Số điện thoại không hợp lệ.",
      { exact: true },
    )).toBeVisible();

    // 5. Update the profile successfully.
    await page.getByLabel("Họ và tên", {
      exact: true,
    }).fill(updatedName);

    await page.getByLabel("Số điện thoại", {
      exact: true,
    }).fill(phone);

    const pendingUpdate = page.waitForResponse(
      response =>
        new URL(response.url()).pathname === `${API}/me` &&
        response.request().method() === "PUT",
    );

    await page.getByRole("button", {
      name: "Lưu thay đổi",
      exact: true,
    }).click();

    const updated = await pendingUpdate;

    expect(updated.status()).toBe(200);

    expect((await updated.json()).data).toMatchObject({
      email,
      fullName: updatedName,
      phone,
      role: "customer",
    });

    await expect(page.getByRole("status"))
      .toContainText("Đã lưu hồ sơ.");

    // 6. Capture the current refresh session.
    const cookie = (await context.cookies()).find(
      item => item.name === "refresh_token",
    );

    expect(Boolean(cookie)).toBe(true);

    const refreshed = await request.post(
      `${API}/auth/refresh`,
      {
        headers: {
          Origin: testOrigin,
          Cookie: `${cookie.name}=${cookie.value}`,
        },
      },
    );

    expect(refreshed.status()).toBe(200);

    const currentSession = (await refreshed.json()).data;

    const currentCookie = (await request.storageState())
      .cookies.find(item => item.name === "refresh_token");

    expect(Boolean(currentCookie)).toBe(true);

    // 7. Request a real password reset email.
    await page.goto("/forgot-password");

    await page.getByLabel("Email", {
      exact: true,
    }).fill(email);

    const pendingResetEmail = waitForPost(
      page,
      "/auth/password-reset-requests",
    );

    await page.getByRole("button", {
      name: "Xác nhận",
      exact: true,
    }).click();

    expect((await pendingResetEmail).status()).toBe(202);

    const resetUrl = await findVerificationLink(
      request,
      email,
      "reset",
    );

    // 8. Reset password through UI.
    await page.goto(resetUrl.href);

    await page.getByLabel("Mật khẩu mới", {
      exact: true,
    }).fill(newPassword);

    const pendingReset = waitForPost(
      page,
      "/auth/password-resets",
    );

    await page.getByRole("button", {
      name: "Xác nhận",
      exact: true,
    }).click();

    expect((await pendingReset).status()).toBe(200);

    await expect(page.getByRole("status"))
      .toContainText("Đã đặt lại mật khẩu");

    // 9. The reset link cannot be reused.
    await page.goto(resetUrl.href);

    await page.getByLabel("Mật khẩu mới", {
      exact: true,
    }).fill(newPassword);

    const pendingReplay = waitForPost(
      page,
      "/auth/password-resets",
    );

    await page.getByRole("button", {
      name: "Xác nhận",
      exact: true,
    }).click();

    const replay = await pendingReplay;

    expect(replay.status()).toBe(409);

    expect((await replay.json()).error.code)
      .toBe("TOKEN_INVALID_OR_EXPIRED");

    await expect(page.getByRole("alert")).toBeVisible();

    // 10. Previous access and refresh credentials fail.
    const oldAccess = await request.get(
      `${API}/me`,
      {
        headers: {
          Authorization: `Bearer ${currentSession.accessToken}`,
        },
      },
    );

    expect(oldAccess.status()).toBe(401);

    const oldRefresh = await request.post(
      `${API}/auth/refresh`,
      {
        headers: {
          Origin: testOrigin,
          Cookie: `${currentCookie.name}=${currentCookie.value}`,
        },
      },
    );

    expect(oldRefresh.status()).toBe(401);

    // 11. Old password fails; new password works.
    await page.goto("/login");

    const denied = await submitLogin(
      page,
      email,
      password,
    );

    expect(denied.status()).toBe(401);

    await expect(page.getByRole("alert")).toBeVisible();

    const newLogin = await submitLogin(
      page,
      email,
      newPassword,
    );

    expect(newLogin.status()).toBe(200);

    const { data: newSession } = await newLogin.json();

    expect(newSession.user).toMatchObject({
      id: session.user.id,
      email,
      role: "customer",
      fullName: updatedName,
      phone,
      emailVerified: true,
    });
  },
);

test(
  "W3-N1-AC04: Checkout autofill, Guest isolation and booking ownership",
  async ({ page, request }) => {
    const email = process.env.W3_E2E_CUSTOMER_EMAIL;
    const otherEmail = process.env.W3_E2E_OTHER_EMAIL;
    const password = process.env.W3_SEED_PASSWORD;
    const showtimeId = process.env.W3_E2E_FREE_SHOWTIME_ID;

    expect(Boolean(
      email && otherEmail && password && showtimeId,
    )).toBe(true);

    const fullName = "N1 Checkout Customer";
    const phone = "0901234567";

    // 1. Find an available seat for a Guest booking.
    const stock = await request.get(
      `${API}/showtimes/${showtimeId}/seats`,
    );

    expect(stock.status()).toBe(200);

    const seats = (await stock.json()).data.seats;

    const guestSeat = seats.find(
      seat => seat.label === "A1",
    );

    expect(guestSeat?.status).toBe("available");

    // 2. Guest creates a booking with the Customer's email.
    const held = await request.post(
      `${API}/showtimes/${showtimeId}/holds`,
      {
        headers: {
          "Idempotency-Key": randomUUID(),
          "X-Guest-Session": randomUUID(),
        },
        data: {
          seatIds: [guestSeat.id],
        },
      },
    );

    expect(held.status()).toBe(201);

    const { data: hold } = await held.json();

    const guestCreated = await request.post(
      `${API}/bookings`,
      {
        headers: {
          "X-Hold-Token": hold.holdToken,
        },
        data: {
          holdId: hold.id,
          holdVersion: hold.version,
          combos: [],
          contact: {
            name: "Guest with same email",
            email,
            phone,
          },
        },
      },
    );

    expect(guestCreated.status()).toBe(201);

    const guestBooking = (await guestCreated.json()).data;

    expect(guestBooking).toMatchObject({
      status: "confirmed",
      paymentRequired: false,
    });

    // 3. Customer logs in.
    await page.goto("/login");

    const loggedIn = await submitLogin(
      page,
      email,
      password,
    );

    expect(loggedIn.status()).toBe(200);

    const { data: session } = await loggedIn.json();

    const headers = {
      Authorization: `Bearer ${session.accessToken}`,
    };

    await expect(page.getByRole("button", {
      name: "Đăng xuất",
      exact: true,
    })).toBeVisible();

    // 4. Guest booking must not appear in Customer history.
    const history = await request.get(
      `${API}/me/bookings?pageSize=100`,
      { headers },
    );

    expect(history.status()).toBe(200);

    expect(
      (await history.json()).data.items.some(
        item => item.id === guestBooking.id,
      ),
    ).toBe(false);

    const guestDenied = await request.get(
      `${API}/bookings/${guestBooking.id}`,
      { headers },
    );

    expect(guestDenied.status()).toBe(404);

    // 5. Update Customer profile via the real API.
    const updated = await request.put(
      `${API}/me`,
      {
        headers,
        data: { fullName, phone },
      },
    );

    expect(updated.status()).toBe(200);

    // 6. Reload SPA session and load profile through /me.
    const pendingProfile = page.waitForResponse(
      response =>
        new URL(response.url()).pathname === `${API}/me` &&
        response.request().method() === "GET" &&
        response.status() === 200,
    );

    await page.goto(`/showtimes/${showtimeId}/seats`);

    const profile = await pendingProfile;

    expect((await profile.json()).data).toMatchObject({
      fullName,
      email,
      phone,
    });

    // 7. Hold a different seat through the UI.
    await page.getByRole("button", {
      name: "A4",
      exact: true,
    }).click();

    const pendingHold = page.waitForResponse(
      response =>
        response.request().method() === "POST" &&
        response.url().endsWith("/holds"),
    );

    await page.getByRole("button", {
      name: "Giữ ghế",
      exact: true,
    }).click();

    expect((await pendingHold).status()).toBe(201);

    await page.getByRole("link", {
      name: "Tiếp tục đặt vé",
    }).click();

    await page.getByRole("button", { name: "Bỏ qua bắp nước" }).click();
    // 8. Checkout must autofill from the profile.
    await expect(page.getByLabel("Họ tên", {
      exact: true,
    })).toHaveValue(fullName);

    await expect(page.getByLabel("Email", {
      exact: true,
    })).toHaveValue(email);

    await expect(page.getByLabel("Số điện thoại", {
      exact: true,
    })).toHaveValue(phone);

    // 9. Create a Customer-owned free booking.
    const pendingBooking = waitForPost(
      page,
      "/bookings",
    );

    await page.getByRole("button", {
      name: "Xác nhận đặt vé",
      exact: true,
    }).click();

    const created = await pendingBooking;

    expect(created.status()).toBe(201);

    const customerBooking = (await created.json()).data;

    expect(customerBooking).toMatchObject({
      status: "confirmed",
      paymentRequired: false,
    });

    // 10. Customer history contains only the owned booking.
    const finalHistory = await request.get(
      `${API}/me/bookings?pageSize=100`,
      { headers },
    );

    expect(finalHistory.status()).toBe(200);

    const items = (await finalHistory.json()).data.items;

    expect(items.some(
      item => item.id === customerBooking.id,
    )).toBe(true);

    expect(items.some(
      item => item.id === guestBooking.id,
    )).toBe(false);

    // 11. The owner can read their booking.
    const owned = await request.get(
      `${API}/bookings/${customerBooking.id}`,
      { headers },
    );

    expect(owned.status()).toBe(200);

    // 12. Another Customer cannot read the booking.
    const otherLogin = await request.post(
      `${API}/auth/login`,
      {
        data: {
          email: otherEmail,
          password,
        },
      },
    );

    expect(otherLogin.status()).toBe(200);

    const otherToken =
      (await otherLogin.json()).data.accessToken;

    const denied = await request.get(
      `${API}/bookings/${customerBooking.id}`,
      {
        headers: {
          Authorization: `Bearer ${otherToken}`,
        },
      },
    );

    expect(denied.status()).toBe(404);
  },
);
