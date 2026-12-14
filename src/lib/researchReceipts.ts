import { useEffect, type Dispatch, type RefObject, type SetStateAction } from "react";
import { api } from "./api";
import { readResearch, useResearchSignal } from "./researchSignal";

// Read only a settled, unobstructed discussion. A folded reply still has a DOM node.
function visibleEntries(viewport: HTMLElement, pending: Map<string, number>) {
  const found = new Map<string, number>();
  if (document.hidden || !document.hasFocus() || document.querySelector('[aria-modal="true"]:not([hidden])')) return found;
  const box = viewport.getBoundingClientRect();
  for (const node of viewport.querySelectorAll<HTMLElement>(".research-comment-anchor")) {
    const key = node.id.slice("research-progress-".length);
    const id = pending.get(key);
    if (!id || node.closest('[aria-hidden="true"], [hidden], [inert]')) continue;
    const rect = node.getBoundingClientRect();
    const top = Math.max(box.top, rect.top, 0);
    const bottom = Math.min(box.bottom, rect.bottom, window.innerHeight);
    if (rect.height < 8 || bottom - top < Math.min(120, rect.height * 0.8)) continue;
    if (!node.contains(document.elementFromPoint(rect.left + rect.width / 2, (top + bottom) / 2))) continue;
    found.set(key, id);
    if (found.size === 20) break;
  }
  return found;
}

export function useDiscussionReceipts(
  scroll: RefObject<HTMLDivElement>, account: string, taskId: string, markUpdates: Dispatch<SetStateAction<string[]>>,
) {
  const { unread, latest } = useResearchSignal(account);
  const hasUnread = unread > 0;
  useEffect(() => {
    const viewport = scroll.current;
    if (!viewport || !hasUnread) return;
    const controller = new AbortController();
    const pending = new Map<string, number>();
    let timer: number | undefined;
    let loading = false;
    let fetched = false;
    const schedule = () => {
      window.clearTimeout(timer);
      if (!loading && pending.size && !document.hidden && !controller.signal.aborted) {
        timer = window.setTimeout(check, 180);
      }
    };
    function check() {
      const first = visibleEntries(viewport!, pending);
      if (!first.size) return;
      timer = window.setTimeout(async () => {
        const seen = visibleEntries(viewport!, first);
        if (!seen.size || controller.signal.aborted) return;
        loading = true;
        try {
          await readResearch(account, { discussion_ids: [...seen.values()] });
          if (controller.signal.aborted) return;
          seen.forEach((_, key) => pending.delete(key));
          markUpdates(rows => rows.some(id => seen.has(id)) ? rows.filter(id => !seen.has(id)) : rows);
        } catch { /* Retry on the next interaction or reconnection. */ return; }
        finally { loading = false; }
        schedule();
      }, 1400);
    }
    async function refresh() {
      if (fetched || loading || document.hidden) return schedule();
      loading = true;
      try {
        const { entries } = await api.researchUnreadDiscussion(taskId, account, controller.signal);
        for (const entry of entries) pending.set(entry.progress_id, entry.id);
        fetched = true;
      } catch { /* The inbox remains authoritative offline. */ }
      finally { loading = false; }
      schedule();
    }
    void refresh();
    const observer = new MutationObserver(schedule);
    observer.observe(viewport, { subtree: true, childList: true, attributes: true, attributeFilter: ["aria-hidden", "hidden"] });
    observer.observe(document.body, { childList: true });
    const size = new ResizeObserver(schedule);
    size.observe(viewport);
    viewport.addEventListener("scroll", schedule);
    window.addEventListener("online", refresh);
    window.addEventListener("blur", schedule);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
      observer.disconnect();
      size.disconnect();
      viewport.removeEventListener("scroll", schedule);
      window.removeEventListener("online", refresh);
      window.removeEventListener("blur", schedule);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [hasUnread, latest, taskId, account, scroll, markUpdates]);
}
