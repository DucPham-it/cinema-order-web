import { parseSeatWebSocketUrl } from "../../apps/web/src/features/seatmap/seat-websocket-url.js";

export function bundleContainsSecret(content, knownValues = [], { checkInCodes = [], seedPasswords = [] } = {}) {
  return /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----|postgres(?:ql)?:\/\/[^\s"']+:[^\s"']+@/.test(content)
    || /\b(?:ghp_[A-Za-z0-9]{36}|github_pat_[A-Za-z0-9]{60,}|sk_live_[A-Za-z0-9]{20,})\b/.test(content)
    || checkInCodes.some(code => typeof code === "string" && code.length === 8 && content.includes(code))
    || seedPasswords.some(value => typeof value === "string" && value.length >= 8 && content.includes(value))
    || knownValues.some(value => typeof value === "string" && value.length >= 12 && content.includes(value));
}

export function hasPrivateFrontendVariable(values) {
  const publicNames = [
    "VITE_API_BASE_URL",
    "VITE_DATA_SOURCE",
    "VITE_GOOGLE_CLIENT_ID",
    "VITE_SEAT_WS_URL",
    "VITE_VERCEL_IMAGE_OPTIMIZATION",
  ];

  const imageOptimization = values.VITE_VERCEL_IMAGE_OPTIMIZATION;
  return Object.keys(values).some(
    name => /^VITE_/i.test(name) && !publicNames.includes(name)
  ) || Boolean(
    values.VITE_SEAT_WS_URL &&
    !parseSeatWebSocketUrl(values.VITE_SEAT_WS_URL)
  ) || (imageOptimization !== undefined && !["true", "false"].includes(imageOptimization));
}
