export const logoutIntentKey = "cinema.pendingLogout";
export const loginVersionKey = "cinema.loginVersion";

const ownerKey = "cinema.pendingLogout.owner";

let memoryIntent = null;
let memoryOwner = null;

function sharedVersion() {
  try {
    return localStorage.getItem(loginVersionKey) ?? "initial";
  } catch {
    return undefined;
  }
}

function loginVersion() {
  const shared = sharedVersion();
  try {
    const fallback = document.cookie
      .split("; ")
      .find(item => item.startsWith("cinemaLoginVersion="));

    if (fallback) {
      // A storage event can arrive before this tab sees the old cookie disappear.
      // Only prefer a fallback while the shared version it superseded is unchanged.
      const [version, previous] = fallback.slice("cinemaLoginVersion=".length).split(":");
      if (shared && shared !== "initial" && previous && shared !== previous) return shared;
      return version;
    }
  } catch {
    // Cookies may be disabled.
  }
  return shared ?? "initial";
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
      const previous = sharedVersion();
      // Never copy arbitrary storage contents into a cookie.
      const baseline = /^(initial|[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12})$/i.test(previous) ? ":" + previous : "";
      document.cookie =
        "cinemaLoginVersion=" + version + baseline +
        "; Path=/; SameSite=Strict; Max-Age=31536000" +
        (location.protocol === "https:" ? "; Secure" : "");
    } catch {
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
