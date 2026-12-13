import axios from "axios";

export function createApiClient({ adapter } = {}) {
  const baseURL = import.meta.env.VITE_API_BASE_URL || "/api/v1";
  const api = axios.create({ baseURL, timeout: 8000, ...(adapter ? { adapter } : {}) });
  const sessionApi = axios.create({ baseURL, withCredentials: true, timeout: 8000, ...(adapter ? { adapter } : {}) });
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

  // Browser Set-Cookie applies independently of our RAM guards. Serialize these
  // requests so an older refresh/login cannot overwrite the next session cookie.
  function writeSession(action) {
    const result = sessionWrites.then(action);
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

  async function login(credentials) {
    clearSession();
    const started = revision;
    const { data } = await writeSession(() => {
      if (started !== revision) throw new axios.CanceledError("Login cancelled before dispatch");
      return sessionApi.post("/auth/login", credentials);
    });
    if (started !== revision) throw new axios.CanceledError("Session changed during login");
    userId = data.data.user.id;
    setAccessToken(data.data.accessToken);
    return data.data.user;
  }

  async function logout() {
    clearSession();
    await writeSession(() => sessionApi.post("/auth/logout"));
  }

  function restoreSession() {
    if (refreshInFlight) return refreshInFlight;
    const started = revision;
    const expectedId = userId;
    const flight = writeSession(() => started === revision ? sessionApi.post("/auth/refresh") : null)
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
        if (started !== revision) return null;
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
