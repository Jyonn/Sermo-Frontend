import { useEffect, useSyncExternalStore } from "react";
import { useInterfacePreferences } from "./interfacePreferences";

const event = "frienden:letter-opened";
const read = new Set<string>();
const saving = new Set<string>();
function subscribe(update: () => void) {
  window.addEventListener(event, update);
  window.addEventListener("storage", update);
  return () => {
    window.removeEventListener(event, update);
    window.removeEventListener("storage", update);
  };
}
const storageKey = (scope: string) => "frienden:letter:2026:illustrated:" + scope;
export function useLetterDot(scope: string | null) {
  const account = useInterfacePreferences();
  const unread = useSyncExternalStore(subscribe, () => {
    if (!scope || read.has(scope)) return false;
    try { return !localStorage.getItem(storageKey(scope)); } catch { return true; }
  });
  const { preferences, save, loading } = account;
  const active = !!scope && scope === account.scope && !loading;
  useEffect(() => {
    if (!active) return;
    if (preferences.annual_letter_2026_seen) {
      if (unread) markLetterRead(scope);
    } else if (!unread && !saving.has(scope)) {
      // Include readers who opened the letter before dismissal synced across devices.
      saving.add(scope);
      void save({annual_letter_2026_seen: true}).catch(() => {
        // Local dismissal survives an offline tap. Retry on the next preferences refresh.
      }).finally(() => saving.delete(scope));
    }
  }, [active, scope, preferences, unread, save]);
  return active && unread && !preferences.annual_letter_2026_seen;
}
export function markLetterRead(scope: string) {
  read.add(scope);
  try { localStorage.setItem(storageKey(scope), "1"); } catch { /* Session only. */ }
  window.dispatchEvent(new Event(event));
}
