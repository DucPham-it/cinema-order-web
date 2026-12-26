import { it, expect, vi } from "vitest";
import axios from "axios";
import { createApiClient } from "./client.js";

const passwordPaths = ["/me/password", "/admin/users/74ee9029-f5c3-84f1-213f-c09add4bf262/password"];
it.each(passwordPaths)("INVALID_CREDENTIALS never triggers refresh or retry for %s", async path => {
  const adapter = vi.fn(async config => { throw new axios.AxiosError("Invalid", "ERR_BAD_REQUEST", config, null, { status: 401, data: { error: { code: "INVALID_CREDENTIALS" } } }); });
  // An anonymous client never refreshes, even if the INVALID_CREDENTIALS guard regresses.
  const { api } = await signedInClient(adapter);
  await expect(api.put(path, { newPassword: "demo-pass-123" })).rejects.toMatchObject({ response: { status: 401 } });
  expect(adapter).toHaveBeenCalledTimes(1);
});

const response = (config, data = {}) => ({ status: 200, statusText: "OK", headers: {}, config, data });
const unauthorized = config => new axios.AxiosError("Unauthorized", "ERR_BAD_REQUEST", config, null, { status: 401, data: { error: { code: "UNAUTHENTICATED" } }, config });

it("keeps API and credentialed session requests relative to the configured Core base", async () => {
  const adapter = vi.fn(async config => response(config, { data: { accessToken: "demo", user: { id: "A" } } }));
  const { api, login } = createApiClient({ adapter });
  await login({});
  await api.get("/movies");
  const [session, catalog] = adapter.mock.calls.map(([config]) => config);
  expect(session).toMatchObject({ url: "/auth/login", withCredentials: true, allowAbsoluteUrls: false });
  expect(catalog).toMatchObject({ url: "/movies", baseURL: session.baseURL, allowAbsoluteUrls: false });
  const base = new URL(session.baseURL, "https://cinema.example");
  const resolved = new URL(api.getUri({ url: "https://other.example/movies" }), base);
  expect(resolved.origin).toBe(base.origin);
  expect(resolved.pathname.startsWith(base.pathname.replace(/\/$/, "") + "/")).toBe(true);
});

const deferred = () => { let resolve; const promise = new Promise(done => { resolve = done; }); return { promise, resolve }; };

async function signedInClient(adapter) {
  const client = createApiClient({ adapter: async config => {
    if (config.url === "/auth/login") return response(config, { data: { accessToken: "expired", user: { id: "A" } } });
    return adapter(config);
  } });
  await client.login({});
  return client;
}

it.each(passwordPaths)("expired access token refreshes and retries %s once", async path => {
  const calls = [];
  const { api } = await signedInClient(async config => {
    calls.push(config.url);
    if (config.url === "/auth/refresh") return response(config, { data: { accessToken: "new" } });
    if (config.url === "/me") {
      expect(config.headers.get("Authorization")).toBe("Bearer new");
      return response(config, { data: { id: "A" } });
    }
    if (!config.retried) throw unauthorized(config);
    expect(config.headers.get("Authorization")).toBe("Bearer new");
    expect(JSON.parse(config.data)).toEqual({ newPassword: "demo-next-pass" });
    return response(config);
  });
  await api.put(path, { newPassword: "demo-next-pass" });
  expect(calls).toEqual([path, "/auth/refresh", "/me", path]);
});

it("a second 401 on the retried password request stops the loop", async () => {
  const adapter = vi.fn(async config => {
    if (config.url === "/auth/refresh") return response(config, { data: { accessToken: "fresh" } });
    if (config.url === "/me") return response(config, { data: { id: "A" } });
    throw unauthorized(config);
  });
  const client = await signedInClient(adapter);
  await expect(client.api.put("/me/password", {})).rejects.toMatchObject({ response: { status: 401 } });
  expect(adapter).toHaveBeenCalledTimes(4);
});

it("guest refresh and a stale refresh 401 never expire the next account", async () => {
  const delayed = deferred();
  const expired = vi.fn();
  let refreshes = 0;
  const client = createApiClient({ adapter: async config => {
    if (config.url === "/auth/refresh") {
      if (++refreshes === 2) await delayed.promise;
      throw unauthorized(config);
    }
    if (config.url === "/auth/login") return response(config, { data: { accessToken: JSON.parse(config.data).token, user: { id: "A" } } });
    return response(config);
  } });
  client.onSessionExpired(expired);
  await expect(client.restoreSession()).rejects.toMatchObject({ response: { status: 401 } });
  await client.login({ token: "first" });
  const stale = client.restoreSession().catch(error => error);
  await vi.waitFor(() => expect(refreshes).toBe(2));
  const login = client.login({ token: "second" });
  delayed.resolve();
  expect((await stale).response.status).toBe(401);
  await login;
  expect(expired).not.toHaveBeenCalled();
  expect((await client.api.get("/me")).config.headers.get("Authorization")).toBe("Bearer second");
});

it("concurrent expired-token requests share one refresh", async () => {
  let refreshes = 0;
  const refresh = deferred();
  const client = await signedInClient(async config => {
    if (config.url === "/auth/refresh") { refreshes++; await refresh.promise; return response(config, { data: { accessToken: "fresh" } }); }
    if (config.url === "/me") return response(config, { data: { id: "A" } });
    if (!config.retried) throw unauthorized(config);
    expect(config.headers.get("Authorization")).toBe("Bearer fresh");
    return response(config);
  });
  const first = client.api.get("/first");
  const second = client.api.get("/second");
  await vi.waitFor(() => expect(refreshes).toBe(1));
  refresh.resolve();
  await Promise.all([first, second]);
  expect(refreshes).toBe(1);
});

it("a rejected shared refresh expires the active session once and clears its token", async () => {
  const expired = vi.fn();
  const client = createApiClient({ adapter: async config => {
    if (config.url === "/auth/login") return response(config, { data: { accessToken: "expired", user: { id: "A" } } });
    if (config.url === "/probe") return response(config);
    throw unauthorized(config);
  } });
  client.onSessionExpired(expired);
  await client.login({});
  const results = await Promise.allSettled([client.api.get("/me"), client.api.get("/private")]);
  expect(results.map(r => r.status)).toEqual(["rejected", "rejected"]);
  expect(expired).toHaveBeenCalledTimes(1);
  expect((await client.api.get("/probe")).config.headers.get("Authorization")).toBeUndefined();
});

it("an old 401 never retries a mutation under the next account", async () => {
  const delayed = deferred();
  let mutations = 0;
  const client = createApiClient({ adapter: async config => {
    if (config.url === "/auth/login") return response(config, { data: { accessToken: "next-account", user: { id: "next" } } });
    mutations++;
    await delayed.promise;
    throw unauthorized(config);
  } });
  const mutation = client.api.post("/admin/users", {}).catch(error => error);
  await vi.waitFor(() => expect(mutations).toBe(1));
  await client.login({});
  delayed.resolve();
  expect((await mutation).response.status).toBe(401);
  expect(mutations).toBe(1);
});

it("an old successful response is discarded after logout", async () => {
  const delayed = deferred();
  const adapter = vi.fn(async config => { await delayed.promise; return response(config, { private: true }); });
  const client = createApiClient({ adapter });
  const read = client.api.get("/me").catch(error => error);
  await vi.waitFor(() => expect(adapter).toHaveBeenCalledTimes(1));
  client.clearSession(); delayed.resolve();
  expect(axios.isCancel(await read)).toBe(true);
});

it("late login cannot restore a session explicitly cleared while it was pending", async () => {
  const delayed = deferred();
  const client = createApiClient({ adapter: async config => {
    if (config.url === "/auth/login") { await delayed.promise; return response(config, { data: { accessToken: "stale", user: { id: "A" } } }); }
    expect(config.headers.get("Authorization")).toBeUndefined();
    return response(config);
  } });
  const login = client.login({}).catch(error => error);
  client.clearSession(); delayed.resolve();
  expect(axios.isCancel(await login)).toBe(true);
  await client.api.get("/probe");
});

it("new login waits for an older refresh cookie response", async () => {
  const delayed = deferred();
  const calls = [];
  const client = createApiClient({ adapter: async config => {
    calls.push(config.url);
    if (config.url === "/auth/refresh") { await delayed.promise; return response(config, { data: { accessToken: "old" } }); }
    return response(config, { data: { accessToken: "new", user: { id: "new" } } });
  } });
  const restore = client.restoreSession();
  await vi.waitFor(() => expect(calls).toEqual(["/auth/refresh"]));
  const login = client.login({});
  await Promise.resolve();
  expect(calls).toEqual(["/auth/refresh"]);
  delayed.resolve();
  expect(await restore).toBeNull();
  expect(await login).toEqual({ id: "new" });
  expect(calls).toEqual(["/auth/refresh", "/auth/login"]);
});

it("logout revokes the cookie after an already-dispatched login finishes", async () => {
  const delayed = deferred();
  const calls = [];
  const client = createApiClient({ adapter: async config => {
    calls.push(config.url);
    if (config.url === "/auth/login") { await delayed.promise; return response(config, { data: { accessToken: "stale", user: { id: "A" } } }); }
    return response(config);
  } });
  const login = client.login({}).catch(error => error);
  await vi.waitFor(() => expect(calls).toEqual(["/auth/login"]));
  const logout = client.logout();
  await Promise.resolve();
  expect(calls).toEqual(["/auth/login"]);
  delayed.resolve();
  expect(axios.isCancel(await login)).toBe(true);
  await logout;
  expect(calls).toEqual(["/auth/login", "/auth/logout"]);
});

it.each([
  { readsBlocked: false, writesBlocked: true },
  { readsBlocked: true, writesBlocked: true },
  { readsBlocked: true, writesBlocked: false },
])("keeps a failed logout across reload (localStorage reads blocked: $readsBlocked, writes blocked: $writesBlocked)", async ({ readsBlocked, writesBlocked }) => {
  const key = "cinema.pendingLogout";
  const local = localStorage;
  const { getItem, setItem } = Storage.prototype;
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(function (name) {
    if (readsBlocked && this === local) throw new DOMException("Storage is disabled", "SecurityError");
    return getItem.call(this, name);
  });
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (name, value) {
    if (writesBlocked && this === local) throw new DOMException("Storage is full", "QuotaExceededError");
    setItem.call(this, name, value);
  });
  try {
    vi.resetModules();
    const { createApiClient: createBeforeReload } = await import("./client.js");
    const beforeReload = createBeforeReload({ adapter: async () => { throw new Error("Offline"); } });
    await expect(beforeReload.logout()).rejects.toThrow("Offline");
    expect(sessionStorage.getItem(key)).toBeTruthy();

    vi.resetModules();
    const { createApiClient: createAfterReload } = await import("./client.js");
    const adapter = vi.fn(async config => response(config));
    const afterReload = createAfterReload({ adapter });
    await expect(afterReload.restoreSession()).resolves.toBeNull();
    expect(adapter).not.toHaveBeenCalled();

    await afterReload.logout({ retry: true });
    expect(adapter).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ url: "/auth/logout" }));
    expect(sessionStorage.getItem(key)).toBeNull();
  } finally {
    sessionStorage.removeItem(key);
  }
});

it("uses RAM when neither storage can persist a logout intent", async () => {
  const offline = new Error("Offline");
  const adapter = vi.fn(async () => { throw offline; });
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new DOMException("Storage is full", "QuotaExceededError");
  });
  vi.resetModules();
  const { createApiClient: createClient } = await import("./client.js");
  const client = createClient({ adapter });
  await expect(client.logout()).rejects.toBe(offline);
  await expect(client.restoreSession()).resolves.toBeNull();
  expect(adapter).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ url: "/auth/logout" }));
  adapter.mockImplementationOnce(async config => response(config));
  await client.logout({ retry: true });
  expect(adapter).toHaveBeenCalledTimes(2);
  await expect(client.restoreSession()).rejects.toBe(offline);
  expect(adapter).toHaveBeenLastCalledWith(expect.objectContaining({ url: "/auth/refresh" }));
});

it("preserves a pending logout until login returns a valid session", async () => {
  vi.resetModules();
  const { createApiClient: createClient } = await import("./client.js");
  const { logoutIntentKey } = await import("./logout-intent.js");
  const adapter = vi.fn()
    .mockRejectedValueOnce(new Error("Offline"))
    .mockImplementationOnce(async config => response(config, { data: { user: { id: "A" } } }))
    .mockImplementationOnce(async config => response(config, { data: { accessToken: "new", user: { id: "A" } } }));
  const client = createClient({ adapter });
  try {
    await expect(client.logout()).rejects.toThrow("Offline");
    const pending = localStorage.getItem(logoutIntentKey);
    expect(pending).toBeTruthy();
    await expect(client.login({})).rejects.toThrow("Invalid login session");
    expect(localStorage.getItem(logoutIntentKey)).toBe(pending);
    await expect(client.login({})).resolves.toEqual({ id: "A" });
    expect(localStorage.getItem(logoutIntentKey)).toBeNull();
  } finally {
    localStorage.removeItem(logoutIntentKey);
  }
});

it("clears only the confirmed logout intent when another tab publishes a new one", async () => {
  vi.resetModules();
  const { beginLogout, finishLogout, logoutIntentKey, readLogoutIntent } = await import("./logout-intent.js");
  const local = localStorage;
  const { setItem } = Storage.prototype;
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (name, value) {
    if (this === local) throw new DOMException("Storage is full", "QuotaExceededError");
    setItem.call(this, name, value);
  });
  try {
    const pending = beginLogout();
    expect(sessionStorage.getItem(logoutIntentKey)).toBe(pending);
    setItem.call(local, logoutIntentKey, "other-tab-intent");
    expect(readLogoutIntent()).toBe("other-tab-intent");
    finishLogout(pending);
    expect(readLogoutIntent()).toBe("other-tab-intent");
    expect(sessionStorage.getItem(logoutIntentKey)).toBeNull();
  } finally {
    localStorage.removeItem(logoutIntentKey);
    sessionStorage.removeItem(logoutIntentKey);
  }
});

it.each(["different account", "missing ID", "profile rejected"])("blocks both pending writes when refresh returns %s", async scenario => {
  const expired = vi.fn();
  const writes = [];
  const client = await signedInClient(async config => {
    if (config.url === "/auth/refresh") return response(config, { data: { accessToken: "candidate" } });
    if (config.url === "/me" && config.method === "get") {
      expect(config.headers.get("Authorization")).toBe("Bearer candidate");
      if (scenario === "profile rejected") throw unauthorized(config);
      return response(config, { data: scenario === "missing ID" ? {} : { id: "B" } });
    }
    if (config.url === "/probe") return response(config);
    writes.push(config.headers.get("Authorization"));
    throw unauthorized(config);
  });
  client.onSessionExpired(expired);
  const results = await Promise.allSettled([client.api.put("/me", {}), client.api.put("/me/password", {})]);
  expect(results.map(r => r.status)).toEqual(["rejected", "rejected"]);
  expect(writes).toEqual(["Bearer expired", "Bearer expired"]);
  expect(expired).toHaveBeenCalledTimes(1);
  expect((await client.api.get("/probe")).config.headers.get("Authorization")).toBeUndefined();
});

it("pins the account restored at startup before allowing later retries", async () => {
  let refreshes = 0;
  let writes = 0;
  const client = createApiClient({ adapter: async config => {
    if (config.url === "/auth/refresh") return response(config, { data: { accessToken: ++refreshes === 1 ? "A" : "B" } });
    if (config.url === "/me") return response(config, { data: { id: config.headers.get("Authorization").slice(7) } });
    writes++;
    throw unauthorized(config);
  } });
  expect(await client.restoreSession()).toEqual({ id: "A" });
  await expect(client.api.post("/admin/users", {})).rejects.toMatchObject({ code: "ERR_CANCELED" });
  expect(writes).toBe(1);
});

it("a late identity check cannot overwrite or clear a newer login", async () => {
  const delayed = deferred();
  const checking = deferred();
  const expired = vi.fn();
  const client = createApiClient({ adapter: async config => {
    if (config.url === "/auth/login") {
      const { id } = JSON.parse(config.data);
      return response(config, { data: { accessToken: id, user: { id } } });
    }
    if (config.url === "/auth/refresh") return response(config, { data: { accessToken: "B" } });
    if (config.url === "/me") { checking.resolve(); await delayed.promise; return response(config, { data: { id: "B" } }); }
    return response(config);
  } });
  client.onSessionExpired(expired);
  await client.login({ id: "A" });
  const stale = client.restoreSession();
  await checking.promise;
  await client.login({ id: "C" });
  delayed.resolve();
  expect(await stale).toBeNull();
  expect(expired).not.toHaveBeenCalled();
  expect((await client.api.get("/probe")).config.headers.get("Authorization")).toBe("Bearer C");
});

it("does not replay a guest write using another tab's cookie", async () => {
  const adapter = vi.fn(async config => { throw unauthorized(config); });
  await expect(createApiClient({ adapter }).api.post("/private", {})).rejects.toMatchObject({ response: { status: 401 } });
  expect(adapter).toHaveBeenCalledTimes(1);
});

it("a stale fallback must not send a retry for a newer shared login", async () => {
  vi.resetModules();
  const { publishLogin, beginLogout, readLogoutIntent, loginVersionKey } = await import("./logout-intent.js");
  const { createApiClient } = await import("./client.js");
  const original = Storage.prototype.setItem;
  const previous = crypto.randomUUID();
  localStorage.setItem(loginVersionKey, previous);
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (key, value) {
    if (this === localStorage) throw new DOMException("Full", "QuotaExceededError");
    return original.call(this, key, value);
  });
  try {
    publishLogin();
    const pending = beginLogout();
    expect(readLogoutIntent()).toBe(pending);
    // B published through localStorage, but A can still see its own fallback cookie.
    original.call(localStorage, loginVersionKey, crypto.randomUUID());
    const adapter = vi.fn(async config => response(config));
    await createApiClient({ adapter }).logout({ retry: true });
    expect(adapter).not.toHaveBeenCalled();
    expect(readLogoutIntent()).toBeNull();
    expect(sessionStorage.getItem("cinema.pendingLogout")).toBeNull();
  } finally {
    localStorage.removeItem(loginVersionKey);
    sessionStorage.clear();
    document.cookie = "cinemaLoginVersion=; Path=/; Max-Age=0";
  }
});

it("login still completes when both cookie writes and shared storage writes throw", async () => {
  vi.resetModules();
  const { publishLogin } = await import("./logout-intent.js");
  const denied = () => { throw new DOMException("Disabled", "SecurityError"); };
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(denied);
  vi.spyOn(document, "cookie", "set").mockImplementation(denied);
  expect(() => publishLogin()).not.toThrow();
});

it("preserves the check-in body and idempotency header on a single authenticated retry", async () => {
  const attempts = [];
  const client = await signedInClient(async config => {
    if (config.url === "/auth/refresh") return response(config, { data: { accessToken: "fresh" } });
    if (config.url === "/me") return response(config, { data: { id: "A" } });
    attempts.push([config.method, config.data, config.headers.get("Idempotency-Key"), config.headers.get("Authorization")]);
    if (!config.retried) throw unauthorized(config);
    return response(config);
  });
  const body = { qrToken: " k7m9 - q3xa " };
  await client.api.post("/ticket-check-ins", body, { headers: { "Idempotency-Key": "local-attempt" } });
  expect(attempts).toEqual(["expired", "fresh"].map(token =>
    ["post", JSON.stringify(body), "local-attempt", "Bearer " + token]));
});

it.each([422, 429])("does not refresh or replay an authenticated check-in after HTTP %s", async status => {
  const adapter = vi.fn(async config => {
    throw new axios.AxiosError("Rejected", "ERR_BAD_REQUEST", config, null, { status, config });
  });
  const client = await signedInClient(adapter);
  await expect(client.api.post("/ticket-check-ins", { qrToken: "K7M9-Q3XA" })).rejects.toMatchObject({ response: { status } });
  expect(adapter).toHaveBeenCalledTimes(1);
});
