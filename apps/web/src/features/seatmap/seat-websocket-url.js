export function parseSeatWebSocketUrl(value, { secure = false } = {}) {
  if (!/^wss?:\/\/[^/?#@\\\s]+\/ws\/seats$/i.test(value ?? "")) return null;
  try {
    const url = new URL(value);
    if (secure && url.protocol !== "wss:") return null;
    if (url.pathname !== "/ws/seats") return null;
    return url;
  } catch {
    return null;
  }
}
