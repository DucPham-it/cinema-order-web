import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { parseSeatWebSocketUrl } from "./seat-websocket-url.js";

const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const MAX_INITIAL_FAILURES = 5;

function isSeatUpdate(data, roomId) {
  if (typeof data !== "string") return false;
  try {
    const event = JSON.parse(data);
    return event?.type === "seats.updated" && event.showtimeId === roomId &&
      Object.keys(event).length === 2;
  } catch {
    return false;
  }
}

export function useSeatWebSocket(showtimeId) {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState("polling");

  useEffect(() => {
    setStatus("polling");
    if (import.meta.env.VITE_DATA_SOURCE === "mock" || typeof WebSocket !== "function" ||
        !uuid.test(showtimeId ?? "")) return;
    const url = parseSeatWebSocketUrl(import.meta.env.VITE_SEAT_WS_URL, {
      secure: import.meta.env.PROD || window.location.protocol === "https:",
    });
    if (!url) return;

    const roomId = showtimeId.toLowerCase();
    url.searchParams.set("showtimeId", roomId);
    const query = { queryKey: ["seatmap", showtimeId], exact: true };
    let disposed = false;
    let socket;
    let reconnectTimer;
    let refreshTimer;
    let delay = 1000;
    let dirty = false;
    let refreshing = false;

    let initialFailures = 0;
    let everConnected = false;

    function scheduleRefresh() {
      dirty = true;
      if (refreshing || refreshTimer != null) return;
      refreshTimer = setTimeout(async () => {
        refreshTimer = null;
        refreshing = true;
        dirty = false;
        try {
          // Discard a request that started before the commit, even on the first load.
          await queryClient.cancelQueries(query);
          if (!disposed) await queryClient.invalidateQueries(query);
        } finally {
          refreshing = false;
          if (!disposed && dirty) scheduleRefresh();
        }
      }, 100);
    }

    function retry() {
      if (disposed) return;

      if (!everConnected) {
        initialFailures += 1;

        if (initialFailures >= MAX_INITIAL_FAILURES) {
          setStatus("polling");
          return;
        }
      }

      setStatus("reconnecting");
      reconnectTimer = setTimeout(connect, delay);
      delay = Math.min(delay * 2, 30_000);
    }

    function connect() {
      if (disposed) return;
      let current;
      try {
        current = new WebSocket(url.href);
      } catch {
        retry();
        return;
      }
      socket = current;
      const isCurrent = () => !disposed && socket === current;
      current.onopen = () => {
        if (!isCurrent()) return;

        everConnected = true;
        initialFailures = 0;
        delay = 1000;

        setStatus("live");
        scheduleRefresh();
      };
      current.onmessage = ({ data }) => {
        if (isCurrent() && isSeatUpdate(data, roomId)) scheduleRefresh();
      };
      current.onerror = () => {
        if (isCurrent()) setStatus("reconnecting");
      };
      current.onclose = () => {
        if (!isCurrent()) return;
        socket = null;
        retry();
      };
    }

    // Strict Mode can clean up the first effect before dialing.
    reconnectTimer = setTimeout(connect, 0);
    return () => {
      disposed = true;
      clearTimeout(reconnectTimer);
      clearTimeout(refreshTimer);
      if (socket) {
        socket.onopen = socket.onmessage = socket.onerror = socket.onclose = null;
        socket.close();
      }
    };
  }, [queryClient, showtimeId]);

  return status;
}
