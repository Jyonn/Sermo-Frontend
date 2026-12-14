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
  const token = value.change_token ?? (scope === store.scope ? store.value.change_token : undefined);
  const invitations = value.invitations ?? (scope === store.scope ? store.value.invitations : undefined);
  if (scope === store.scope && invitations === store.value.invitations && token === store.value.change_token && store.value.unread === value.unread && store.value.latest === value.latest) return;
  store = { scope, value: { invitations, change_token: token, unread: value.unread, latest: value.latest } };
  listeners.forEach(listener => listener());
}

export function useResearchSignal(scope: string) {
  return useSyncExternalStore(subscribe, () => scope && scope === store.scope ? store.value : blank);
}

// Reuse the badge request for a compact workbench change token while the research tab is open.
export function useResearchBadge(scope: string, active: boolean, watch = false) {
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
        const value = await api.researchSignal(controller.signal, watch);
        if (!controller.signal.aborted && generation === started) publish(scope, value);
      } catch { /* Retain the last badge while offline. */ }
      finally { pending = false; }
    };
    void refresh();
    const timer = window.setInterval(refresh, watch ? 15_000 : 30_000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [scope, active, watch]);
  return status;
}

export function syncResearchInvitations(scope: string, count: number) {
  if (scope === store.scope) publish(scope, { ...store.value, invitations: count });
}

export async function syncResearchAfterResponse(scope: string) {
  if (scope !== store.scope || !store.value.unread) return;
  const ticket = ++generation;
  try {
    const current = await api.researchSignal(undefined, true);
    if (ticket === generation && scope === store.scope) publish(scope, current);
  } catch { /* The next scheduled refresh will reconcile the count. */ }
}

export async function readResearch(scope: string, target: Parameters<typeof api.researchRead>[0]) {
  const ticket = ++generation;
  const value = await api.researchRead(target, scope);
  if (ticket === generation && scope === store.scope) publish(scope, value);
  return value;
}
