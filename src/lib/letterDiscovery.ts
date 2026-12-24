import { useSyncExternalStore } from "react";

const event = "frienden:letter-opened";
const read = new Set<string>();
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
  return useSyncExternalStore(subscribe, () => {
    if (!scope || read.has(scope)) return false;
    try { return !localStorage.getItem(storageKey(scope)); } catch { return true; }
  });
}
export function markLetterRead(scope: string) {
  read.add(scope);
  try { localStorage.setItem(storageKey(scope), "1"); } catch { /* Session only. */ }
  window.dispatchEvent(new Event(event));
}
