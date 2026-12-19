export const logoutIntentKey = "cinema.pendingLogout";

let memoryIntent = null;

export function readLogoutIntent() {
  return readStorageIntent("localStorage") ?? readStorageIntent("sessionStorage") ?? memoryIntent;
}

function readStorageIntent(storageName) {
  try {
    return globalThis[storageName].getItem(logoutIntentKey);
  } catch {
    return undefined;
  }
}

function storeIntent(storageName, intent) {
  // A marker is only useful after a reload if the storage can also be read.
  if (readStorageIntent(storageName) === undefined) return false;
  try {
    globalThis[storageName].setItem(logoutIntentKey, intent);
    return true;
  } catch {
    return false;
  }
}

export function beginLogout() {
  const intent = readLogoutIntent() ?? crypto.randomUUID();
  if (storeIntent("localStorage", intent)) {
    removeStorageIntent("sessionStorage", intent);
    memoryIntent = null;
  } else {
    memoryIntent = storeIntent("sessionStorage", intent) ? null : intent;
  }
  return intent;
}

export function finishLogout(intent) {
  if (!intent) return;
  removeStorageIntent("localStorage", intent);
  removeStorageIntent("sessionStorage", intent);
  if (memoryIntent === intent) memoryIntent = null;
}

function removeStorageIntent(storageName, intent) {
  if (readStorageIntent(storageName) !== intent) return;
  try { globalThis[storageName].removeItem(logoutIntentKey); } catch { /* Storage may be disabled. */ }
}
