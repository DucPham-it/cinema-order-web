import { createContext, useContext, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { clearSession, login, logout, restoreSession, onSessionExpired } from "../api/client.js";

const SessionContext = createContext(null);
const BookingContext = createContext(null);

export function bookingReducer(state, action) {
  if (action.type === "confirmed") return { hold: action.hold };
  // A PATCH can commit even if its response is lost. Keep the retry data
  // across navigation, but never expose an unverified version to Checkout.
  if (action.type === "changingSeats" && state.hold === action.hold) {
    return { hold: null, change: { hold: action.hold, seatIds: action.seatIds } };
  }
  if (action.type === "expired" && (state.hold ?? state.change?.hold) === action.hold) return { hold: null };
  if (action.type === "booked" && state.hold === action.hold) return { hold: null };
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
  // A hold can outlive the SeatMap route. Recheck the absolute deadline when
  // a background tab resumes, and ignore timers belonging to an older hold.
  const hold = booking.hold ?? booking.change?.hold;
  useEffect(() => {
    if (!hold) return;
    const deadline = Date.parse(hold.expiresAt);
    let timer;
    function checkExpiry() {
      clearTimeout(timer);
      const delay = deadline - Date.now();
      if (delay > 0) timer = setTimeout(checkExpiry, Math.min(delay, 2147483647));
      else dispatch({ type: "expired", hold });
    }
    checkExpiry();
    window.addEventListener("focus", checkExpiry);
    document.addEventListener("visibilitychange", checkExpiry);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("focus", checkExpiry);
      document.removeEventListener("visibilitychange", checkExpiry);
    };
  }, [hold]);

  const guestId = useRef(null);
  function guestSession() {
    if (!guestId.current) guestId.current = crypto.randomUUID();
    return guestId.current;
  }
  function advanceSession() {
    guestId.current = null;
    sessionEpoch.current += 1;
    setSessionVersion(sessionEpoch.current);
  }
  function resetSessionState() {
    advanceSession();
    setUser(null); setReady(true); dispatch({ type: "clear" }); queryClient.clear();
  }
  function forgetSession() { clearSession(); resetSessionState(); }
  function restore() {
    if (!restoreFlight.current) {
      const epoch = sessionEpoch.current;
      restoreFlight.current = (async () => {
        const profile = await restoreSession();
        if (!profile || epoch !== sessionEpoch.current) return null;
        setUser(profile);
        return profile;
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
    user, ready, guestSession, version: sessionVersion,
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
