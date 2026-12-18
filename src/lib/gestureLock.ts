import type { AuthSession } from "../types";
import type { GestureLockPreferenceDTO } from "../types";
import { isPageActive, subscribePageActivity } from "./pageActivity";

const UNLOCK_PREFIX = "sermo:gesture-unlocked:v1";
const LOCKED_PREFIX = "sermo:gesture-locked:v1";
const DECOY_PREFIX = "sermo:gesture-decoy:v1";
const HIDDEN_PREFIX = "sermo:gesture-hidden-since:v1";
const PREFERENCE_PREFIX = "sermo:gesture-preference:v1";
const DEVICE_TIMEOUT_PREFIX = "sermo:gesture-device-timeout:v1";
const PREFERENCE_UPDATED_EVENT = "sermo:gesture-lock-preference-updated";
const DEVICE_TIMEOUT_UPDATED_EVENT = "sermo:gesture-device-timeout-updated";
export const DEFAULT_GESTURE_LOCK_AFTER_MINUTES = 1;
export const MAX_GESTURE_LOCK_AFTER_MINUTES = 30;

function unlockKey(scope: string) {
  return `${UNLOCK_PREFIX}:${scope}`;
}

function lockedKey(scope: string) {
  return `${LOCKED_PREFIX}:${scope}`;
}

function decoyKey(scope: string) {
  return `${DECOY_PREFIX}:${scope}`;
}

function hiddenKey(scope: string) {
  return `${HIDDEN_PREFIX}:${scope}`;
}

function preferenceKey(scope: string) {
  return `${PREFERENCE_PREFIX}:${scope}`;
}

export function readCachedGestureLockPreference(scope: string | null) {
  if (!scope || typeof window === "undefined") return { found: false, preference: null };
  const raw = window.localStorage.getItem(preferenceKey(scope));
  if (raw === null) return { found: false, preference: null };
  try {
    return { found: true, preference: JSON.parse(raw) as GestureLockPreferenceDTO | null };
  } catch {
    window.localStorage.removeItem(preferenceKey(scope));
    return { found: false, preference: null };
  }
}

export function cacheGestureLockPreference(scope: string | null, preference: GestureLockPreferenceDTO | null) {
  if (!scope || typeof window === "undefined") return;
  try {
    window.localStorage.setItem(preferenceKey(scope), JSON.stringify(preference));
  } catch {
    // Storage can be unavailable in private browsing; the API remains authoritative.
  }
}

export function normalizeGestureLockAfterMinutes(value: unknown) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return DEFAULT_GESTURE_LOCK_AFTER_MINUTES;
  return Math.min(MAX_GESTURE_LOCK_AFTER_MINUTES, Math.max(1, Math.round(numeric)));
}

function toHex(buffer: ArrayBuffer) {
  return Array.from(new Uint8Array(buffer))
    .map((value) => value.toString(16).padStart(2, "0"))
    .join("");
}

function fallbackHash(value: string) {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash += (hash << 1) + (hash << 4) + (hash << 7) + (hash << 8) + (hash << 24);
  }
  return `fallback-${(hash >>> 0).toString(16)}`;
}

export function getGestureLockScope(session: AuthSession | null) {
  const spaceId = session?.user.space_id;
  const userId = session?.user.user_id;
  if (!spaceId || !userId) return null;
  return `${spaceId}:${userId}`;
}

export function isGestureLockPreferenceEnabled(preference: GestureLockPreferenceDTO | null | undefined) {
  return Boolean(preference?.enabled && preference.pattern_hash && preference.salt);
}

export function isGestureUnlocked(scope: string | null) {
  if (!scope || typeof window === "undefined") return false;
  return !isGestureLocked(scope) && window.sessionStorage.getItem(unlockKey(scope)) === "1";
}

export function isGestureLocked(scope: string | null) {
  if (!scope || typeof window === "undefined") return false;
  return window.sessionStorage.getItem(lockedKey(scope)) === "1";
}

export function isGestureAccessSuppressed(scope: string | null) {
  return isGestureLocked(scope);
}

export function markGestureLocked(scope: string | null) {
  if (!scope || typeof window === "undefined") return;
  window.sessionStorage.removeItem(unlockKey(scope));
  window.sessionStorage.setItem(lockedKey(scope), "1");
  window.sessionStorage.removeItem(hiddenKey(scope));
}

export function markGestureUnlocked(scope: string | null) {
  if (!scope || typeof window === "undefined") return;
  window.sessionStorage.removeItem(lockedKey(scope));
  window.sessionStorage.removeItem(decoyKey(scope));
  window.sessionStorage.setItem(unlockKey(scope), "1");
  window.sessionStorage.removeItem(hiddenKey(scope));
}

export function clearGestureUnlock(scope: string | null) {
  if (!scope || typeof window === "undefined") return;
  window.sessionStorage.removeItem(unlockKey(scope));
  window.sessionStorage.removeItem(lockedKey(scope));
  window.sessionStorage.removeItem(decoyKey(scope));
  window.sessionStorage.removeItem(hiddenKey(scope));
}

export function createGestureSalt() {
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    return Array.from(bytes)
      .map((value) => value.toString(16).padStart(2, "0"))
      .join("");
  }
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`;
}

export async function hashGesturePattern(pattern: string, salt: string) {
  const value = `${salt}:${pattern}`;
  if (typeof crypto !== "undefined" && crypto.subtle) {
    const encoded = new TextEncoder().encode(value);
    return toHex(await crypto.subtle.digest("SHA-256", encoded));
  }
  return fallbackHash(value);
}

// Preserve one continuous absence across reloads and local timeout changes.
// A frozen tab can miss its timer, so check the deadline before clearing it on return.
export function watchGestureAutoLock(scope: string, minutes: number, lock: () => void) {
  const key = hiddenKey(scope);
  let timer: number | undefined;
  const check = () => {
    window.clearTimeout(timer);
    const active = isPageActive();
    const now = Date.now();
    const stored = window.sessionStorage.getItem(key);
    if (stored === null && active) return;
    const since = stored === null ? now : Number(stored);
    const remaining = minutes * 60_000 - (now - since);
    if (!Number.isFinite(since) || since > now || remaining <= 0) {
      lock();
    } else if (active) {
      window.sessionStorage.removeItem(key);
    } else {
      if (stored === null) window.sessionStorage.setItem(key, String(since));
      timer = window.setTimeout(check, remaining);
    }
  };
  const unsubscribe = subscribePageActivity(check);
  window.addEventListener("pageshow", check);
  check();
  return () => {
    window.clearTimeout(timer);
    window.removeEventListener("pageshow", check);
    unsubscribe();
  };
}

function readDeviceGestureLockAfterMinutes(scope: string | null) {
  if (!scope || typeof window === "undefined") return null;
  try {
    const stored = window.localStorage.getItem(`${DEVICE_TIMEOUT_PREFIX}:${scope}`);
    return stored === null ? null : normalizeGestureLockAfterMinutes(stored);
  } catch {
    return null;
  }
}

export function getGestureLockAfterMinutes(scope: string | null, preference: GestureLockPreferenceDTO | null | undefined) {
  const stored = readDeviceGestureLockAfterMinutes(scope);
  if (stored !== null) return stored;
  return normalizeGestureLockAfterMinutes(preference?.lock_after_minutes);
}

export function setDeviceGestureLockAfterMinutes(scope: string | null, minutes: number) {
  if (!scope || typeof window === "undefined") return false;
  try {
    window.localStorage.setItem(`${DEVICE_TIMEOUT_PREFIX}:${scope}`, String(normalizeGestureLockAfterMinutes(minutes)));
  } catch {
    return false;
  }
  window.dispatchEvent(new CustomEvent(DEVICE_TIMEOUT_UPDATED_EVENT, { detail: scope }));
  return true;
}

// Preserve the previous setting once for each browser profile and account.
export function initializeDeviceGestureLockAfterMinutes(scope: string | null, preference: GestureLockPreferenceDTO | null) {
  if (!scope || !isGestureLockPreferenceEnabled(preference) || readDeviceGestureLockAfterMinutes(scope) !== null) return;
  setDeviceGestureLockAfterMinutes(scope, normalizeGestureLockAfterMinutes(preference?.lock_after_minutes));
}

export function subscribeDeviceGestureLockAfterMinutes(scope: string | null, update: () => void) {
  if (!scope || typeof window === "undefined") return () => undefined;
  const onLocal = (event: Event) => {
    if ((event as CustomEvent<string>).detail === scope) update();
  };
  const onStorage = (event: StorageEvent) => {
    if (event.storageArea === window.localStorage && (event.key === null || event.key === `${DEVICE_TIMEOUT_PREFIX}:${scope}`)) update();
  };
  window.addEventListener(DEVICE_TIMEOUT_UPDATED_EVENT, onLocal);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(DEVICE_TIMEOUT_UPDATED_EVENT, onLocal);
    window.removeEventListener("storage", onStorage);
  };
}

export async function buildGestureLockPayload(pattern: string) {
  const salt = createGestureSalt();
  const pattern_hash = await hashGesturePattern(pattern, salt);
  return {
    enabled: 1 as const,
    pattern_hash,
    salt,
  };
}

export async function verifyGesturePattern(preference: GestureLockPreferenceDTO | null | undefined, pattern: string) {
  if (!isGestureLockPreferenceEnabled(preference)) return true;
  const enabledPreference = preference as GestureLockPreferenceDTO;
  const hash = await hashGesturePattern(pattern, enabledPreference.salt);
  return hash === enabledPreference.pattern_hash;
}

export function emitGestureLockPreferenceUpdated(preference?: GestureLockPreferenceDTO) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<GestureLockPreferenceDTO | undefined>(PREFERENCE_UPDATED_EVENT, { detail: preference }));
}

export function listenGestureLockPreferenceUpdated(listener: (preference?: GestureLockPreferenceDTO) => void) {
  if (typeof window === "undefined") return () => undefined;
  const handler = (event: Event) => listener((event as CustomEvent<GestureLockPreferenceDTO | undefined>).detail);
  window.addEventListener(PREFERENCE_UPDATED_EVENT, handler);
  return () => window.removeEventListener(PREFERENCE_UPDATED_EVENT, handler);
}
