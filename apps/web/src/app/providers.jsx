import { createContext, useContext, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { clearSession, login, logout, restoreSession, onSessionExpired } from "../api/client.js";
import { forgetCheckout } from "../features/checkout/checkout-recovery.js";
import {
  loginVersionKey,
  logoutIntentKey,
  readLogoutIntent,
} from "../api/logout-intent.js";

const SessionContext = createContext(null);
const BookingContext = createContext(null);
const emptyBooking = { hold: null };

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

function showtimeBookingsReducer(bookings, action) {
  if (action.type === "clear") return new Map();
  if (!action.hold) return bookings;
  const showtimeId = action.hold.showtimeId;
  const previous = bookings.get(showtimeId) ?? emptyBooking;
  const next = bookingReducer(previous, action);
  if (next === previous) return bookings;
  const updated = new Map(bookings);
  if (next.hold || next.change) updated.set(showtimeId, next);
  else updated.delete(showtimeId);
  return updated;
}

export function AppProviders({ children }) {
  const [queryClient] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 15_000, refetchOnWindowFocus: false } } }));
  const [user, setUser] = useState(null);
  const [profileAvatars, setProfileAvatars] = useState(() => new Map());
  const [ready, setReady] = useState(false);
  const [logoutStatus, setLogoutStatus] = useState(() => readLogoutIntent() ? "failed" : "idle");
  const [logoutRedirect, setLogoutRedirect] = useState(null);
  const loginLogoutIntent = useRef(null);
  const sessionEpoch = useRef(0);
  const [sessionVersion, setSessionVersion] = useState(0);
  const restoreFlight = useRef(null);
  const [bookings, dispatch] = useReducer(showtimeBookingsReducer, new Map());
  // A hold can outlive the SeatMap route. Recheck the absolute deadline when
  // a background tab resumes, and ignore timers belonging to an older hold.
  useEffect(() => {
    if (!bookings.size) return;
    let timer;
    function checkExpiry() {
      clearTimeout(timer);
      const now = Date.now();
      let nextDeadline = Infinity;
      for (const entry of bookings.values()) {
        const hold = entry.hold ?? entry.change.hold;
        const deadline = Date.parse(hold.expiresAt);
        if (deadline > now) nextDeadline = Math.min(nextDeadline, deadline);
        else dispatch({ type: "expired", hold });
      }
      if (Number.isFinite(nextDeadline)) timer = setTimeout(checkExpiry, Math.min(nextDeadline - now, 2147483647));
    }
    checkExpiry();
    window.addEventListener("focus", checkExpiry);
    document.addEventListener("visibilitychange", checkExpiry);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("focus", checkExpiry);
      document.removeEventListener("visibilitychange", checkExpiry);
    };
  }, [bookings]);

  const guestId = useRef(null);
  function guestSession() {
    if (!guestId.current) guestId.current = crypto.randomUUID();
    return guestId.current;
  }
  function advanceSession() {
    forgetCheckout();
    guestId.current = null;
    sessionEpoch.current += 1;
    setSessionVersion(sessionEpoch.current);
    setLogoutStatus(status => status === "pending" ? "failed" : status);
  }
  function resetSessionState() {
    advanceSession();
    setUser(null); setReady(true); dispatch({ type: "clear" }); queryClient.clear();
  }
  function forgetSession() { clearSession(); resetSessionState(); }
  function restore() {
    if (logoutStatus !== "idle") return Promise.resolve(null);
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
    function syncLogout(event) {
    // Another tab successfully logged in.
    if (event.key === loginVersionKey) {
      if (!readLogoutIntent()) {
        setLogoutStatus("idle");
      }

      return;
    }

    if (event.key !== logoutIntentKey && event.key !== null) {
      return;
    }

    if (
      event.newValue &&
      event.newValue !== loginLogoutIntent.current
    ) {
      forgetSession();
    }

    const pending = readLogoutIntent();

    setLogoutStatus(status =>
      pending
        ? (status === "pending" ? status : "failed")
        : "idle"
    );
  }
    window.addEventListener("storage", syncLogout);
    let active = true;
    const epoch = sessionEpoch.current;
    restore().catch(() => { if (active && epoch === sessionEpoch.current) { clearSession(); setUser(null); } })
      .finally(() => { if (active && epoch === sessionEpoch.current) setReady(true); });
    return () => {
      active = false;
      unsubscribe();
      window.removeEventListener("storage", syncLogout);
    };
  }, []);
  const session = useMemo(() => ({
    user, ready, logoutStatus, logoutRedirect, guestSession, version: sessionVersion,
    profileAvatar: profileAvatars.get(user?.id) ?? "",
    updateProfileAvatar(src) {
      if (!user?.id || sessionVersion !== sessionEpoch.current) return;
      setProfileAvatars(previous => {
        const next = new Map(previous);
        if (src) next.set(user.id, src);
        else next.delete(user.id);
        return next;
      });
    },
    isCurrent: version => version === sessionEpoch.current,
    clearLogoutRedirect: () => setLogoutRedirect(null),
    async signIn(values, method="password") {
      setLogoutRedirect(null);
      loginLogoutIntent.current = readLogoutIntent();
      advanceSession();
      const epoch = sessionEpoch.current;
      queryClient.clear(); dispatch({ type: "clear" }); setUser(null); setReady(false);
      try {
        const next = method === "google"
          ? await login(values, "google")
          : await login(values);
        if (epoch !== sessionEpoch.current) throw new Error("Session changed");
        setLogoutStatus("idle");
        setUser(next); return next;
      } finally { if (epoch === sessionEpoch.current) setReady(true); }
    },
    async signOut() {
      if (!ready || logoutStatus === "pending") return;
      if (user) {
        setLogoutRedirect("/");
        resetSessionState();
      }
      const epoch = sessionEpoch.current;
      setLogoutStatus("pending");
      try {
        await logout({ retry: !user });
      } catch {
        // An unconfirmed request leaves the intent available to retry.
      }
      if (epoch === sessionEpoch.current) setLogoutStatus(readLogoutIntent() ? "failed" : "idle");
    },
    restore,
    updateUser: setUser,
    forgetSession,
  }), [user, ready, logoutStatus, logoutRedirect, queryClient, sessionVersion, profileAvatars]);
  return <QueryClientProvider client={queryClient}><SessionContext.Provider value={session}>
    <BookingContext.Provider value={{ bookings, dispatch }}>{children}</BookingContext.Provider>
  </SessionContext.Provider></QueryClientProvider>;
}

export const useSession = () => useContext(SessionContext);
export function useBooking(showtimeId) {
  const { bookings, dispatch } = useContext(BookingContext);
  const entry = showtimeId === undefined && bookings.size === 1
    ? bookings.values().next().value : bookings.get(showtimeId);
  return { ...(entry ?? emptyBooking), dispatch };
}
export const roleHome = role => role === "admin" ? "/operations/showtimes" : ["staff", "manager"].includes(role) ? "/operations/check-in" : "/";
