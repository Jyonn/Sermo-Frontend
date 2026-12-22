import { useSyncExternalStore } from "react";

const eventName = "frienden:composer-discovery";
const seen = new Set<string>();

function subscribe(refresh: () => void) {
  window.addEventListener(eventName, refresh);
  window.addEventListener("storage", refresh);
  return () => {
    window.removeEventListener(eventName, refresh);
    window.removeEventListener("storage", refresh);
  };
}

export function useComposerDiscovery(scope: string | null) {
  const key = (entry: string) => `frienden:composer:v1:${scope}:${entry}`;
  function fresh(entry: string) {
    if (!scope || seen.has(key(entry))) return false;
    try { return !localStorage.getItem(key(entry)); } catch { return true; }
  }
  const flags = useSyncExternalStore(subscribe, () =>
    Number(fresh("more")) + 2 * Number(fresh("share")) + 4 * Number(fresh("games")), () => 0);
  function visit(entry: "more" | "share" | "games") {
    if (!fresh(entry)) return;
    seen.add(key(entry));
    try { localStorage.setItem(key(entry), "1"); } catch { /* Session-only in restricted browsers. */ }
    window.dispatchEvent(new Event(eventName));
  }
  return { more: Boolean(flags & 1), share: Boolean(flags & 2), games: Boolean(flags & 4), visit };
}
