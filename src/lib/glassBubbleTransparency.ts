import { useSyncExternalStore } from 'react';

export const DEFAULT_GLASS_TRANSPARENCY = 0.8;
const change = 'frienden:glass-transparency';
function subscribe(refresh: () => void) {
  window.addEventListener(change, refresh);
  window.addEventListener('storage', refresh);
  return () => {
    window.removeEventListener(change, refresh);
    window.removeEventListener('storage', refresh);
  };
}

export function parseGlassTransparency(value: string | null) {
  const n = Number(value);
  return value?.trim() && n >= 0 && n <= 1 ? n : DEFAULT_GLASS_TRANSPARENCY;
}

// The tint is a viewer preference. It never changes another user's messages.
export function useGlassTransparency(scope: string | null) {
  const key = change + ':' + scope;
  const current = useSyncExternalStore(subscribe, () => {
    try { return parseGlassTransparency(scope && localStorage.getItem(key)); }
    catch { return DEFAULT_GLASS_TRANSPARENCY; }
  });
  function save(value: number) {
    if (!scope) return;
    localStorage.setItem(key, String(value));
    window.dispatchEvent(new Event(change));
  }
  return {current, save};
}
