import axios from "axios";

export function createApiClient({ adapter } = {}) {
  const baseURL = import.meta.env.VITE_API_BASE_URL || "/api/v1";
  const api = axios.create({ baseURL, timeout: 8000, ...(adapter ? { adapter } : {}) });
  const sessionApi = axios.create({ baseURL, withCredentials: true, timeout: 8000, ...(adapter ? { adapter } : {}) });
  let accessToken = null;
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
  function clearSession() { generation += 1; setAccessToken(null); }

  async function login(credentials) {
    clearSession();
    const started = revision;
    const { data } = await writeSession(() => {
      if (started !== revision) throw new axios.CanceledError("Login cancelled before dispatch");
      return sessionApi.post("/auth/login", credentials);
    });
    if (started !== revision) throw new axios.CanceledError("Session changed during login");
    setAccessToken(data.data.accessToken);
    return data.data.user;
  }

  async function logout() {
    clearSession();
    await writeSession(() => sessionApi.post("/auth/logout"));
  }

  function restoreSession() {
    if (!refreshInFlight) {
      const started = revision;
      refreshInFlight = writeSession(() => started === revision ? sessionApi.post("/auth/refresh") : null)
        .then(response => {
          if (!response || started !== revision) return null;
          setAccessToken(response.data.data.accessToken);
          return accessToken;
        })
        .catch(error => {
          // A guest's initial refresh or a stale response must not clear a newer session.
          if (started === revision && accessToken && error.response?.status === 401) {
            clearSession();
            for (const notify of expiryListeners) notify();
          }
          throw error;
        })
        .finally(() => { refreshInFlight = null; });
    }
    return refreshInFlight;
  }

  api.interceptors.request.use(config => {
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
    config.retried = true;
    const token = config.sessionRevision !== revision ? accessToken : await restoreSession();
    // Login/logout may have happened while the refresh request was in flight.
    if (!token || config.sessionGeneration !== generation) throw error;
    config.headers.set("Authorization", `Bearer ${token}`);
    return api.request(config);
  });
  return { api, login, logout, restoreSession, clearSession, onSessionExpired };
}

export const { api, login, logout, restoreSession, clearSession, onSessionExpired } = createApiClient();
