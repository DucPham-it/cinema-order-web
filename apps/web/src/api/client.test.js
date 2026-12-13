import { it, expect, vi } from "vitest";
import axios from "axios";
import { createApiClient } from "./client.js";

const passwordPaths = ["/me/password", "/admin/users/74ee9029-f5c3-84f1-213f-c09add4bf262/password"];
it.each(passwordPaths)("INVALID_CREDENTIALS never triggers refresh or retry for %s", async path => {
  const adapter = vi.fn(async config => { throw new axios.AxiosError("Invalid", "ERR_BAD_REQUEST", config, null, { status: 401, data: { error: { code: "INVALID_CREDENTIALS" } } }); });
  const { api } = createApiClient({ adapter });
  await expect(api.put(path, { newPassword: "demo-pass-123" })).rejects.toMatchObject({ response: { status: 401 } });
  expect(adapter).toHaveBeenCalledTimes(1);
});

const response = (config, data = {}) => ({ status: 200, statusText: "OK", headers: {}, config, data });
const unauthorized = config => new axios.AxiosError("Unauthorized", "ERR_BAD_REQUEST", config, null, { status: 401, data: { error: { code: "UNAUTHENTICATED" } }, config });
const deferred = () => { let resolve; const promise = new Promise(done => { resolve = done; }); return { promise, resolve }; };

it.each(passwordPaths)("expired access token refreshes and retries %s once", async path => {
  const calls = [];
  const { api } = createApiClient({ adapter: async config => {
    calls.push(config.url);
    if (config.url === "/auth/refresh") return response(config, { data: { accessToken: "new" } });
    if (!config.retried) throw unauthorized(config);
    expect(config.headers.get("Authorization")).toBe("Bearer new");
    expect(JSON.parse(config.data)).toEqual({ newPassword: "demo-next-pass" });
    return response(config);
  } });
  await api.put(path, { newPassword: "demo-next-pass" });
  expect(calls).toEqual([path, "/auth/refresh", path]);
});

it("a second 401 on the retried password request stops the loop", async () => {
  const adapter = vi.fn(async config => {
    if (config.url === "/auth/refresh") return response(config, { data: { accessToken: "fresh" } });
    throw unauthorized(config);
  });
  await expect(createApiClient({ adapter }).api.put("/me/password", {})).rejects.toMatchObject({ response: { status: 401 } });
  expect(adapter).toHaveBeenCalledTimes(3);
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
    if (config.url === "/auth/login") return response(config, { data: { accessToken: JSON.parse(config.data).token, user: {} } });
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
  const client = createApiClient({ adapter: async config => {
    if (config.url === "/auth/refresh") { refreshes++; await refresh.promise; return response(config, { data: { accessToken: "fresh" } }); }
    if (!config.retried) throw unauthorized(config);
    expect(config.headers.get("Authorization")).toBe("Bearer fresh");
    return response(config);
  } });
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
    if (config.url === "/auth/login") return response(config, { data: { accessToken: "expired", user: {} } });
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
    if (config.url === "/auth/login") { await delayed.promise; return response(config, { data: { accessToken: "stale", user: {} } }); }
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
    if (config.url === "/auth/login") { await delayed.promise; return response(config, { data: { accessToken: "stale", user: {} } }); }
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
