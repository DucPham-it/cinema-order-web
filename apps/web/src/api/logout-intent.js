export const logoutIntentKey = "cinema.pendingLogout";
export const loginVersionKey = "cinema.loginVersion";

const ownerKey = "cinema.pendingLogout.owner";

let memoryIntent = null;
let memoryOwner = null;

function loginVersion() {
  try {
    const fallback = document.cookie
      .split("; ")
      .find(item => item.startsWith("cinemaLoginVersion="));

    if (fallback) {
      return fallback.slice("cinemaLoginVersion=".length);
    }
  } catch {
    // Cookies may be disabled.
  }

  try {
    return localStorage.getItem(loginVersionKey) ?? "initial";
  } catch {
    return "initial";
  }
}

export function publishLogin() {
  const version = crypto.randomUUID();

  // Remove the previous fallback before notifying other tabs.
  try {
    document.cookie =
      "cinemaLoginVersion=; Path=/; Max-Age=0; SameSite=Strict";
  } catch {
    // Cookies may be disabled.
  }

  try {
    localStorage.setItem(loginVersionKey, version);
  } catch {
    // Use a non-sensitive fallback when storage is unavailable.
    try {
      document.cookie =
        "cinemaLoginVersion=" + version +
        "; Path=/; SameSite=Strict; Max-Age=31536000" +
        (location.protocol === "https:" ? "; Secure" : "");
    } catch {s
      // Both shared storage mechanisms may be disabled.
    }
  }
}

export function readLogoutIntent() {
  const version = loginVersion();
  let privateIntent = readStorageIntent("sessionStorage");

  if (privateIntent) {
    try {
      const owner = sessionStorage.getItem(ownerKey);

      if ((owner ?? "initial") !== version) {
        removeStorageIntent("sessionStorage", privateIntent);
        privateIntent = null;
      }
    } catch {
      // Storage may be temporarily unavailable.
    }
  }

  if (memoryIntent && memoryOwner !== version) {
    memoryIntent = null;
  }

  return readStorageIntent("localStorage")
    ?? privateIntent
    ?? memoryIntent;
}

function readStorageIntent(storageName) {
  try {
    return globalThis[storageName].getItem(logoutIntentKey);
  } catch {
    return undefined;
  }
}

function storeIntent(storageName, intent) {
  // A marker is only useful after reload if storage is readable.
  if (readStorageIntent(storageName) === undefined) {
    return false;
  }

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
    memoryOwner = loginVersion();

    try {
      sessionStorage.setItem(ownerKey, memoryOwner);

      memoryIntent = storeIntent("sessionStorage", intent)
        ? null
        : intent;
    } catch {
      memoryIntent = intent;
    }
  }

  return intent;
}

export function finishLogout(intent) {
  if (!intent) return;

  removeStorageIntent("localStorage", intent);
  removeStorageIntent("sessionStorage", intent);

  if (memoryIntent === intent) {
    memoryIntent = null;
  }
}

function removeStorageIntent(storageName, intent) {
  if (readStorageIntent(storageName) !== intent) return;

  try {
    globalThis[storageName].removeItem(logoutIntentKey);

    if (storageName === "sessionStorage") {
      sessionStorage.removeItem(ownerKey);
    }
  } catch {
    // Storage may be disabled.
  }
}
