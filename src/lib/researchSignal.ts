import { useEffect, useSyncExternalStore } from "react";
import type { ResearchSignal } from "./research";
import { api } from "./api";

const blank: ResearchSignal = { unread: 0, latest: null };
let store = { scope: "", value: blank };
let generation = 0;
const listeners = new Set<() => void>();
function subscribe(update: () => void) {
  listeners.add(update);
  return () => { listeners.delete(update); };
}

function publish(scope: string, value: ResearchSignal) {
  generation++;
  if (scope === store.scope && store.value.unread === value.unread && store.value.latest === value.latest) return;
  store = { scope, value: { unread: value.unread, latest: value.latest } };
  listeners.forEach(listener => listener());
}

export function useResearchSignal(scope: string) {
  return useSyncExternalStore(subscribe, () => scope && scope === store.scope ? store.value : blank);
}

// A single visible navigation polls only two numbers. Drawers request content on demand.
export function useResearchBadge(scope: string, active: boolean) {
  const status = useResearchSignal(scope);
  useEffect(() => {
    if (scope !== store.scope) publish(scope, blank);
    if (!scope || !active) return;
    const controller = new AbortController();
    let pending = false;
    const refresh = async () => {
      if (pending || document.hidden) return;
      const started = generation;
      pending = true;
      try {
        const value = await api.researchSignal(controller.signal);
        if (!controller.signal.aborted && generation === started) publish(scope, value);
      } catch { /* Retain the last badge while offline. */ }
      finally { pending = false; }
    };
    void refresh();
    const timer = window.setInterval(refresh, 30_000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [scope, active]);
  return status;
}

export async function readResearch(scope: string, target: { id: number } | { through: number }) {
  const ticket = ++generation;
  const value = await api.researchRead(target);
  if (ticket === generation && scope === store.scope) publish(scope, value);
  return value;
}
