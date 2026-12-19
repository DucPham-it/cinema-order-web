export const logoutIntentKey = "cinema.pendingLogout";

let memoryIntent = null;
let storageBlocked = false;

export function readLogoutIntent() {
  if (storageBlocked) return memoryIntent;
  try {
    return localStorage.getItem(logoutIntentKey) ?? sessionStorage.getItem(logoutIntentKey);
  } catch {
    return memoryIntent;
  }
}

export function beginLogout() {
  const intent = readLogoutIntent() ?? crypto.randomUUID();
  memoryIntent = intent;
  try {
    localStorage.setItem(logoutIntentKey, intent);
  } catch {
    storageBlocked = true;
  }
  clearLegacyIntent();
  return intent;
}

export function finishLogout(intent) {
  if (!intent || readLogoutIntent() !== intent) return;
  memoryIntent = null;
  try {
    localStorage.removeItem(logoutIntentKey);
  } catch {
    storageBlocked = true;
  }
  clearLegacyIntent();
}

function clearLegacyIntent() {
  try { sessionStorage.removeItem(logoutIntentKey); } catch { /* Storage may be disabled. */ }
}
