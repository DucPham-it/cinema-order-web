
import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { testOrigin } from "./readiness.js";

const API = "/api/v1";
const ADMIN_EMAIL = "admin@cinema.example";

test.setTimeout(90_000);

function waitForResponse(page, method, path) {
  return page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === `${API}${path}` &&
      response.request().method() === method,
  );
}

async function login(page, email, password) {
  await page.goto("/login");

  await page.getByLabel("Email", { exact: true }).fill(email);

  await page.getByLabel("Mật khẩu", { exact: true })
    .fill(password);

  const pending = waitForResponse(page, "POST", "/auth/login");

  await page.getByRole("button", {
    name: "Đăng nhập",
    exact: true,
  }).click();

  const response = await pending;

  expect(response.status()).toBe(200);

  await expect(page.getByRole("button", {
    name: "Menu tài khoản",
    exact: true,
  })).toBeVisible();

  return (await response.json()).data;
}

async function logout(page) {
  await page.getByRole("button", { name: "Menu tài khoản", exact: true }).click();
  const pending = waitForResponse(
    page,
    "POST",
    "/auth/logout",
  );

  await page.getByRole("button", {
    name: "Đăng xuất",
    exact: true,
  }).click();

  expect((await pending).status()).toBe(200);
}

function authHeaders(accessToken) {
  return {
    Authorization: `Bearer ${accessToken}`,
    Origin: testOrigin,
  };
}

test(
  "W3-N1-AC14: Admin provisions Staff and Manager with direct login and cinema scope",
  async ({ page, browser, request, baseURL }) => {
    const adminPassword = process.env.W3_SEED_PASSWORD;

    expect(Boolean(adminPassword),
      "Set W3_SEED_PASSWORD before running AC14",
    ).toBe(true);

    const suffix = randomUUID();

    const initialPassword = `Aa1!${randomUUID()}`;

    // 1. Admin logs in through the real SPA.
    const admin = await login(
      page,
      ADMIN_EMAIL,
      adminPassword,
    );

    expect(admin.user.role).toBe("admin");

    const adminHeaders = authHeaders(admin.accessToken);

    // 2. Load real cinema fixtures.
    const cinemasResponse = await request.get(
      `${API}/cinemas?pageSize=100`,
    );

    expect(cinemasResponse.status()).toBe(200);

    const cinemas = (await cinemasResponse.json())
      .data.items;

    expect(cinemas.length).toBeGreaterThanOrEqual(2);

    const cinemaId = cinemas[0].id;
    const otherCinemaId = cinemas[1].id;

    const accounts = [
      {
        email: `n1-staff-${suffix}@example.test`,
        fullName: "N1 E2E Staff",
        role: "staff",
        cinemaId,
        password: initialPassword,
      },
      {
        email: `n1-manager-${suffix}@example.test`,
        fullName: "N1 E2E Manager",
        role: "manager",
        cinemaId,
        password: initialPassword,
      },
    ];

    const createdUsers = [];

    // 3. Admin creates Staff and Manager through UI.
    for (const account of accounts) {
      await page.goto("/admin/users/new");

      await page.getByLabel("Email", { exact: true })
        .fill(account.email);

      await page.getByLabel("Họ tên", { exact: true })
        .fill(account.fullName);

      await page.getByLabel("Vai trò", { exact: true })
        .selectOption(account.role);

      await page.getByLabel("Rạp", { exact: true })
        .selectOption(account.cinemaId);

      await page.getByLabel("Mật khẩu ban đầu", {
        exact: true,
      }).fill(account.password);

      const pending = waitForResponse(
        page,
        "POST",
        "/admin/users",
      );

      await page.getByRole("button", {
        name: "Tạo tài khoản",
        exact: true,
      }).click();

      const response = await pending;

      expect(response.status()).toBe(201);

      const { data } = await response.json();

      expect(data).toMatchObject({
        email: account.email,
        fullName: account.fullName,
        role: account.role,
        cinemaId,
        disabled: false,
        emailVerified: false,
      });

      expect(data).not.toHaveProperty("password");
      expect(data).not.toHaveProperty("passwordHash");
      expect(data).not.toHaveProperty("password_hash");
      expect(data).not.toHaveProperty("refreshToken");

      await expect(page.getByRole("status"))
        .toContainText("Đã tạo tài khoản");

      createdUsers.push({ ...account, id: data.id });
    }

    // 4. Admin provisioning negative cases.
    async function createWith(overrides, status) {
      const response = await request.post(
        `${API}/admin/users`,
        {
          headers: adminHeaders,
          data: { ...accounts[0], ...overrides },
        },
      );

      expect(response.status()).toBe(status);

      return response.json();
    }

    const duplicate = await createWith({}, 409);

    expect(duplicate.error.code)
      .toBe("EMAIL_ALREADY_EXISTS");

    await createWith({
      email: `invalid-role-${suffix}@example.test`,
      role: "admin",
    }, 422);

    await createWith({
      email: `invalid-password-${suffix}@example.test`,
      password: "123",
    }, 422);

    await createWith({
      email: `invalid-cinema-${suffix}@example.test`,
      cinemaId: null,
    }, 422);

    await createWith({
      email: `unknown-cinema-${suffix}@example.test`,
      cinemaId: randomUUID(),
    }, 404);

    // 5. Admin logs out.
    await logout(page);

    // 6. Staff and Manager log in independently.
    for (const user of createdUsers) {
      const context = await browser.newContext({
        baseURL,
        serviceWorkers: "block",
      });

      try {
        const employeePage = await context.newPage();

        const session = await login(
          employeePage,
          user.email,
          user.password,
        );

        expect(session.user).toMatchObject({
          id: user.id,
          role: user.role,
          cinemaId,
          emailVerified: false,
          disabled: false,
        });

        await expect(employeePage)
          .toHaveURL(/\/operations\/check-in$/);

        // 7. Refresh restores the employee session.
        const pendingRefresh = waitForResponse(
          employeePage,
          "POST",
          "/auth/refresh",
        );

        await employeePage.reload();

        const refreshed = await pendingRefresh;

        expect(refreshed.status()).toBe(200);

        const { data } = await refreshed.json();

        const headers = authHeaders(data.accessToken);

        // 8. Verify role and cinema scope.
        const me = await request.get(
          `${API}/me`,
          { headers },
        );

        expect(me.status()).toBe(200);

        expect((await me.json()).data).toMatchObject({
          id: user.id,
          role: user.role,
          cinemaId,
          emailVerified: false,
        });

        const ownScope = await request.get(
          `${API}/operations/showtimes?cinemaId=${cinemaId}`,
          { headers },
        );

        expect(ownScope.status()).toBe(200);

        const { data: showtimes } = await ownScope.json();

        expect(Array.isArray(showtimes.items)).toBe(true);

        expect(
          showtimes.items.every(
            (item) => item.cinemaId === cinemaId,
          ),
        ).toBe(true);

        const otherScope = await request.get(
          `${API}/operations/showtimes?cinemaId=${otherCinemaId}`,
          { headers },
        );

        expect(otherScope.status()).toBe(403);

        // 9. Non-admin cannot provision other employees.
        const denied = await request.post(
          `${API}/admin/users`,
          {
            headers,
            data: {
              ...accounts[0],
              email: `denied-${randomUUID()}@example.test`,
            },
          },
        );

        expect(denied.status()).toBe(403);

        await logout(employeePage);

      } finally {
        await context.close();
      }
    }
  },
);



test(
  "W3-N1-AC14: Staff password lifecycle and session revocation",
  async ({ page, browser, request, baseURL }) => {
    const adminPassword = process.env.W3_SEED_PASSWORD;

    const email = `n1-staff-${randomUUID()}@example.test`;

    const initialPassword = `Aa1!${randomUUID()}`;
    const changedPassword = `Bb2!${randomUUID()}`;
    const resetPassword = `Cc3!${randomUUID()}`;
    const disabledPassword = `Dd4!${randomUUID()}`;

    // 1. Admin login.
    const admin = await login(
      page,
      ADMIN_EMAIL,
      adminPassword,
    );

    const adminHeaders = authHeaders(admin.accessToken);

    const cinemasResponse = await request.get(
      `${API}/cinemas?pageSize=100`,
    );

    expect(cinemasResponse.status()).toBe(200);

    const cinemas = (await cinemasResponse.json())
      .data.items;

    expect(cinemas.length).toBeGreaterThan(0);

    const cinemaId = cinemas[0].id;

    // 2. Create an isolated Staff account.
    const created = await request.post(
      `${API}/admin/users`,
      {
        headers: adminHeaders,
        data: {
          email,
          fullName: "N1 Password E2E",
          role: "staff",
          cinemaId,
          password: initialPassword,
        },
      },
    );

    expect(created.status()).toBe(201);

    const { data: staff } = await created.json();

    expect(staff).toMatchObject({
      email,
      role: "staff",
      cinemaId,
      disabled: false,
      emailVerified: false,
    });

    const context = await browser.newContext({
      baseURL,
      serviceWorkers: "block",
    });

    try {
      const employeePage = await context.newPage();

      async function getRefreshCookie() {
        const cookie = (await context.cookies()).find(
          (item) => item.name === "refresh_token",
        );

        expect(Boolean(cookie)).toBe(true);

        return `${cookie.name}=${cookie.value}`;
      }

      async function assertRevoked(accessToken, cookie) {
        const oldAccess = await request.get(
          `${API}/me`,
          {
            headers: authHeaders(accessToken),
          },
        );

        expect(oldAccess.status()).toBe(401);

        const oldRefresh = await request.post(
          `${API}/auth/refresh`,
          {
            headers: {
              Origin: testOrigin,
              Cookie: cookie,
            },
          },
        );

        expect(oldRefresh.status()).toBe(401);
      }

      async function assertLoginDenied(
        password,
        status,
        code,
      ) {
        await employeePage.goto("/login");

        await employeePage.getByLabel(
          "Email",
          { exact: true },
        ).fill(email);

        await employeePage.getByLabel(
          "Mật khẩu",
          { exact: true },
        ).fill(password);

        const pending = waitForResponse(
          employeePage,
          "POST",
          "/auth/login",
        );

        await employeePage.getByRole("button", {
          name: "Đăng nhập",
          exact: true,
        }).click();

        const response = await pending;

        expect(response.status()).toBe(status);
        expect((await response.json()).error.code)
          .toBe(code);

        await expect(employeePage.getByRole("alert"))
          .toBeVisible();
      }

      // 3. Staff logs in with the initial password.
      const initialSession = await login(
        employeePage,
        email,
        initialPassword,
      );

      const initialCookie = await getRefreshCookie();

      // 4. Staff changes password through the SPA.
      await employeePage.goto("/account/password");

      await employeePage.getByLabel(
        "Mật khẩu hiện tại",
        { exact: true },
      ).fill(initialPassword);

      await employeePage.getByLabel(
        "Mật khẩu mới",
        { exact: true },
      ).fill(changedPassword);

      const pendingChange = waitForResponse(
        employeePage,
        "PUT",
        "/me/password",
      );

      await employeePage.getByRole("button", {
        name: "Xác nhận",
        exact: true,
      }).click();

      const changed = await pendingChange;

      expect(changed.status()).toBe(200);

      expect((await changed.json()).data)
        .toEqual({ updated: true });

      await expect(employeePage)
        .toHaveURL(/\/login$/);

      // 5. All previous credentials must be revoked.
      await assertRevoked(
        initialSession.accessToken,
        initialCookie,
      );

      await assertLoginDenied(
        initialPassword,
        401,
        "INVALID_CREDENTIALS",
      );

      const changedSession = await login(
        employeePage,
        email,
        changedPassword,
      );

      const changedCookie = await getRefreshCookie();

      // 6. Admin resets Staff password through the SPA.
      await page.goto("/admin/users/password");

      await page.getByLabel(
        "ID nhân viên",
        { exact: true },
      ).fill(staff.id);

      await page.getByLabel(
        "Mật khẩu mới",
        { exact: true },
      ).fill(resetPassword);

      const pendingReset = waitForResponse(
        page,
        "PUT",
        `/admin/users/${staff.id}/password`,
      );

      await page.getByRole("button", {
        name: "Xác nhận",
        exact: true,
      }).click();

      const reset = await pendingReset;

      expect(reset.status()).toBe(200);

      expect((await reset.json()).data)
        .toEqual({ updated: true });

      await expect(page.getByRole("status"))
        .toContainText("Đã đặt lại mật khẩu");

      // 7. Reset revokes the Staff's previous session.
      await assertRevoked(
        changedSession.accessToken,
        changedCookie,
      );

      await assertLoginDenied(
        changedPassword,
        401,
        "INVALID_CREDENTIALS",
      );

      const resetSession = await login(
        employeePage,
        email,
        resetPassword,
      );

      expect(resetSession.user).toMatchObject({
        id: staff.id,
        role: "staff",
        cinemaId,
        disabled: false,
        emailVerified: false,
      });

      const resetCookie = await getRefreshCookie();

      // 8. Admin disables the Staff account.
      const locked = await request.put(
        `${API}/admin/users/${staff.id}/access`,
        {
          headers: adminHeaders,
          data: {
            role: "staff",
            cinemaId,
            disabled: true,
          },
        },
      );

      expect(locked.status()).toBe(200);

      expect((await locked.json()).data).toMatchObject({
        id: staff.id,
        role: "staff",
        cinemaId,
        disabled: true,
      });

      await assertRevoked(
        resetSession.accessToken,
        resetCookie,
      );

      // 9. Resetting a disabled Staff must not unlock it.
      const resetDisabled = await request.put(
        `${API}/admin/users/${staff.id}/password`,
        {
          headers: adminHeaders,
          data: {
            newPassword: disabledPassword,
          },
        },
      );

      expect(resetDisabled.status()).toBe(200);

      await assertLoginDenied(
        disabledPassword,
        403,
        "ACCOUNT_NOT_ACTIVE",
      );

      // 10. Verify role, scope and disabled remain unchanged.
      const users = await request.get(
        `${API}/admin/users?role=staff&cinemaId=${cinemaId}&pageSize=100`,
        {
          headers: adminHeaders,
        },
      );

      expect(users.status()).toBe(200);

      const currentStaff = (await users.json())
        .data.items.find((item) => item.id === staff.id);

      expect(currentStaff).toMatchObject({
        id: staff.id,
        role: "staff",
        cinemaId,
        disabled: true,
        emailVerified: false,
      });

      // 11. Admin's session remains active.
      const adminMe = await request.get(
        `${API}/me`,
        { headers: adminHeaders },
      );

      expect(adminMe.status()).toBe(200);

      expect((await adminMe.json()).data.role)
        .toBe("admin");

      // 12. Staff provisioning/reset sends no activation email.
      const mail = await request.get(
        "http://127.0.0.1:8026/api/v1/search",
        {
          params: { query: `to:${email}` },
        },
      );

      expect(mail.status()).toBe(200);
      expect((await mail.json()).messages).toHaveLength(0);

    } finally {
      await context.close();
    }
  },
);
