import { createContext, useContext, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { clearSession, login, logout, restoreSession, onSessionExpired, api } from "../api/client.js";

const SessionContext = createContext(null);
const BookingContext = createContext(null);

export function bookingReducer(state, action) {
  if (action.type === "confirmed") return { ...state, hold: action.hold };
  if (action.type === "clear") return { hold: null };
  return state;
}

export function AppProviders({ children }) {
  const [queryClient] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 15_000, refetchOnWindowFocus: false } } }));
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);
  const sessionEpoch = useRef(0);
  const [sessionVersion, setSessionVersion] = useState(0);
  const restoreFlight = useRef(null);
  const [booking, dispatch] = useReducer(bookingReducer, { hold: null });
  function advanceSession() { sessionEpoch.current += 1; setSessionVersion(sessionEpoch.current); }
  function resetSessionState() {
    advanceSession();
    setUser(null); setReady(true); dispatch({ type: "clear" }); queryClient.clear();
  }
  function forgetSession() { clearSession(); resetSessionState(); }
  function restore() {
    if (!restoreFlight.current) {
      const epoch = sessionEpoch.current;
      restoreFlight.current = (async () => {
        const token = await restoreSession();
        if (!token || epoch !== sessionEpoch.current) return null;
        const { data } = await api.get("/me", { skipRefresh: true });
        if (epoch === sessionEpoch.current) setUser(data.data);
        return data.data;
      })().finally(() => { restoreFlight.current = null; });
    }
    return restoreFlight.current;
  }
  useEffect(() => {
    const unsubscribe = onSessionExpired(resetSessionState);
    let active = true;
    const epoch = sessionEpoch.current;
    restore().catch(() => { if (active && epoch === sessionEpoch.current) { clearSession(); setUser(null); } })
      .finally(() => { if (active && epoch === sessionEpoch.current) setReady(true); });
    return () => { active = false; unsubscribe(); };
  }, []);
  const session = useMemo(() => ({
    user, ready, version: sessionVersion,
    isCurrent: version => version === sessionEpoch.current,
    async signIn(values) {
      advanceSession();
      const epoch = sessionEpoch.current;
      queryClient.clear(); dispatch({ type: "clear" }); setUser(null); setReady(false);
      try {
        const next = await login(values);
        if (epoch !== sessionEpoch.current) throw new Error("Session changed");
        setUser(next); return next;
      } finally { if (epoch === sessionEpoch.current) setReady(true); }
    },
    async signOut() { forgetSession(); await logout(); },
    restore,
    updateUser: setUser,
    forgetSession,
  }), [user, ready, queryClient, sessionVersion]);
  return <QueryClientProvider client={queryClient}><SessionContext.Provider value={session}>
    <BookingContext.Provider value={{ ...booking, dispatch }}>{children}</BookingContext.Provider>
  </SessionContext.Provider></QueryClientProvider>;
}

export const useSession = () => useContext(SessionContext);
export const useBooking = () => useContext(BookingContext);
export const roleHome = role => role === "admin" ? "/admin/users/new" : ["staff", "manager"].includes(role) ? "/operations/check-in" : "/";
