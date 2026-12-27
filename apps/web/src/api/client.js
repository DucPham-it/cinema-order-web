import axios from "axios";
import {
  beginLogout,
  finishLogout,
  publishLogin,
  readLogoutIntent,
} from "./logout-intent.js";
export function createApiClient({ adapter } = {}) {
  const baseURL = import.meta.env.VITE_API_BASE_URL || "/api/v1";
  // Both clients use Core endpoints relative to the configured API base.
  const options = { baseURL, allowAbsoluteUrls: false, timeout: 25000, ...(adapter ? { adapter } : {}) };
  const api = axios.create(options);
  const sessionApi = axios.create({ ...options, withCredentials: true });
  let accessToken = null;
  let userId = null;
  let refreshInFlight = null;
  let revision = 0;
  let generation = 0;
  let sessionWrites = Promise.resolve();
  const expiryListeners = new Set();

  function onSessionExpired(listener) {
    expiryListeners.add(listener);
    return () => expiryListeners.delete(listener);
  }

  // Set-Cookie applies independently of our in-memory guards. Wait for each
  // response before another tab can send a request with the shared cookie.
  function writeSession(action) {
    const result = sessionWrites.then(() => {
      const locks = globalThis.navigator?.locks;
      return locks ? locks.request("cinema-auth-cookie", action) : action();
    });
    sessionWrites = result.catch(() => {});
    return result;
  }

  function setAccessToken(token) { accessToken = token; revision += 1; }
  function clearSession() {
    generation += 1;
    userId = null;
    refreshInFlight = null;
    setAccessToken(null);
  }

  function expireSession() {
    clearSession();
    for (const notify of expiryListeners) notify();
  }

  async function login(credentials, method="password") {
    clearSession();
    const started = revision;
    const pendingLogout = readLogoutIntent();
    function loginIsCurrent() {
      const currentLogout = readLogoutIntent();
      return started === revision && (!currentLogout || currentLogout === pendingLogout);
    }
    const { accessToken: token, user } = await writeSession(async () => {
      if (!loginIsCurrent()) throw new axios.CanceledError("Login cancelled before dispatch");
      const endpoint =
        method === "google"
          ? "/auth/google"
          : "/auth/login";

      const { data } = await sessionApi.post(
        endpoint,
        credentials,
      );
      if (!loginIsCurrent()) throw new axios.CanceledError("Session changed during login");
      const session = data?.data;
      if (typeof session?.accessToken !== "string" || !session.accessToken || !session.user?.id) {
        throw new Error("Invalid login session");
      }
      publishLogin();
      finishLogout(pendingLogout);
      return session;
    });
    if (started !== revision || readLogoutIntent()) throw new axios.CanceledError("Session changed during login");
    userId = user.id;
    setAccessToken(token);
    return user;
  }

  async function logout({ retry = false } = {}) {
  clearSession();

  const intent = retry
    ? readLogoutIntent()
    : beginLogout();

  if (!intent) return;

  await writeSession(async () => {
    // Recheck after acquiring the cross-tab Web Lock.
    if (readLogoutIntent() !== intent) return;

    try {
      await sessionApi.post("/auth/logout");
    } catch (error) {
      if (
        error.response?.status !== 401 ||
        error.response?.data?.error?.code !== "UNAUTHENTICATED"
      ) {
        throw error;
      }
    }

    finishLogout(intent);
  });
}

  function restoreSession() {
    if (readLogoutIntent()) return Promise.resolve(null);
    if (refreshInFlight) return refreshInFlight;
    const started = revision;
    const expectedId = userId;
    const flight = writeSession(() => started === revision && !readLogoutIntent() ? sessionApi.post("/auth/refresh") : null)
      .then(async response => {
        if (!response || started !== revision) return null;
        // Cookies are shared across tabs. Keep the candidate token private until
        // /me confirms who owns it, bypassing the normal 401 retry interceptor.
        const token = response.data?.data?.accessToken;
        let profile;
        try {
          if (typeof token !== "string" || !token) throw new Error("Missing access token");
          const { data } = await sessionApi.get("/me", { headers: { Authorization: `Bearer ${token}` } });
          profile = data?.data;
        } catch (error) {
          if (started === revision && accessToken) expireSession();
          throw error;
        }
        if (started !== revision || readLogoutIntent()) return null;
        if (!profile?.id || (accessToken && profile.id !== expectedId)) {
          if (accessToken) expireSession();
          throw new axios.CanceledError("Refresh identity mismatch");
        }
        userId = profile.id;
        setAccessToken(token);
        return profile;
      }, error => {
        if (started === revision && accessToken && error.response?.status === 401) expireSession();
        throw error;
      })
      .finally(() => { if (refreshInFlight === flight) refreshInFlight = null; });
    refreshInFlight = flight;
    return flight;
  }

  api.interceptors.request.use(config => {
    if (config.retried && config.sessionGeneration !== generation) throw new axios.CanceledError("Session changed before retry");
    config.sessionUserId = userId;
    if (accessToken && !config.skipAuth) config.headers.set("Authorization", `Bearer ${accessToken}`);
    config.sessionRevision = revision;
    config.sessionGeneration = generation;
    return config;
  });
  api.interceptors.response.use(response => {
    if (!response.config.skipAuth && response.config.sessionGeneration !== generation) throw new axios.CanceledError("Response belongs to an old session");
    return response;
  }, async error => {
    const config = error.config;
    if (!config || config.skipAuth || config.skipRefresh || config.retried || config.sessionGeneration !== generation || error.response?.status !== 401 || error.response?.data?.error?.code === "INVALID_CREDENTIALS") throw error;
    // A guest request must never acquire another tab's identity via refresh.
    if (!config.sessionUserId || config.sessionUserId !== userId) throw error;
    if (config.sessionRevision === revision) await restoreSession();
    if (!accessToken || config.sessionGeneration !== generation) throw error;
    config.retried = true;
    return api.request(config);
  });
  return { api, login, logout, restoreSession, clearSession, onSessionExpired };
}

export const { api, login, logout, restoreSession, clearSession, onSessionExpired } = createApiClient();
