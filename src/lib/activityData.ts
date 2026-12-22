import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { isGameActivity } from "./tabletop";
import type { ActivityCampaignDTO, ActivityCatalogItem } from "../types";
import { api } from "./api";
import { useAuth } from "./auth";
import { buildTabCacheScope, readTabCache, writeTabCache } from "./tabCache";

export const activityUpdatedEvent = "frienden:activity-updated";
const CATALOG_CACHE = "activities:catalog";
const CATALOG_MAX_AGE = 15 * 60 * 1000;
const DETAILS_MAX_AGE = 45_000;
const detailCache = new Map<string, { value: ActivityCampaignDTO; time: number }>();

function activityDetailSnapshot(key: string) {
  const cached = detailCache.get(key);
  return cached && Date.now() - cached.time < DETAILS_MAX_AGE ? cached.value : null;
}

function cacheActivityDetail(key: string, value: ActivityCampaignDTO) {
  detailCache.delete(key);
  detailCache.set(key, { value, time: Date.now() });
  while (detailCache.size > 20) detailCache.delete(detailCache.keys().next().value!);
}

export function useActivityDetail(activityKey: string, enabled = true) {
  const { session } = useAuth();
  const scope = buildTabCacheScope(session?.user.space_id, session?.user.user_id);
  const key = `${scope}:${activityKey}`;
  const [activity, setActivity] = useState(() => activityDetailSnapshot(key));
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const sequence = useRef(0);
  const currentKey = useRef(key);
  currentKey.current = key;

  const update = useCallback((value: ActivityCampaignDTO) => {
    if (currentKey.current !== key || value.key !== activityKey) return;
    sequence.current++;
    cacheActivityDetail(key, value);
    setActivity(value);
  }, [key, activityKey]);

  useEffect(() => {
    setActivity(activityDetailSnapshot(key));
    setFailed(false);
    if (!scope || !enabled) return;

    const controller = new AbortController();
    const revision = ++sequence.current;
    void api.getActivity(activityKey, controller.signal, scope).then(value => {
      if (controller.signal.aborted || sequence.current !== revision) return;
      cacheActivityDetail(key, value);
      setActivity(value);
      if (!value.newly_claimed) return;
      void api.markActivitySeen(activityKey, scope).then(() => {
        if (controller.signal.aborted) return;
        // A late acknowledgement must never overwrite a claim or a settings save.
        if (sequence.current === revision) {
          const seen = { ...value, newly_claimed: false };
          cacheActivityDetail(key, seen);
          setActivity(seen);
        }
        window.dispatchEvent(new CustomEvent(activityUpdatedEvent));
      }).catch(() => undefined);
    }).catch(() => {
      if (controller.signal.aborted || sequence.current !== revision) return;
      detailCache.delete(key);
      setActivity(null);
      setFailed(true);
    });
    return () => controller.abort();
  }, [scope, key, activityKey, enabled, attempt]);

  return { activity, update, failed, retry: () => setAttempt(value => value + 1) };
}

function readActivityCatalog(scope: string | null) {
  const cache = readTabCache<ActivityCatalogItem[]>(scope, CATALOG_CACHE);
  if (!cache || Date.now() - cache.updatedAt > CATALOG_MAX_AGE) return null;
  return cache.data.filter(activity => activity.ends_at == null || activity.ends_at * 1000 > Date.now());
}

export function useActivityCatalog(scope: string | null, refreshKey?: string, section: 'activities' | 'games' = 'activities') {
  const [snapshot, setSnapshot] = useState(() => ({ scope, items: readActivityCatalog(scope), failed: false }));
  const [attempt, setAttempt] = useState(0);
  const refresh = useCallback(() => setAttempt(value => value + 1), []);

  useEffect(() => {
    const refreshOnReturn = () => { if (document.visibilityState === "visible") refresh(); };
    window.addEventListener(activityUpdatedEvent, refresh);
    window.addEventListener("online", refresh);
    document.addEventListener("visibilitychange", refreshOnReturn);
    return () => {
      window.removeEventListener(activityUpdatedEvent, refresh);
      window.removeEventListener("online", refresh);
      document.removeEventListener("visibilitychange", refreshOnReturn);
    };
  }, [refresh]);

  useEffect(() => {
    if (!scope) return;
    const controller = new AbortController();
    setSnapshot(previous => ({ scope, items: previous.scope === scope ? previous.items : readActivityCatalog(scope), failed: false }));
    void api.getActiveActivities(controller.signal, scope).then(items => {
      if (controller.signal.aborted) return;
      writeTabCache(scope, CATALOG_CACHE, items);
      setSnapshot({ scope, items, failed: false });
    }).catch(() => {
      if (!controller.signal.aborted) setSnapshot(previous => ({ ...previous, failed: true }));
    });
    return () => controller.abort();
  }, [scope, attempt, refreshKey]);

  const items = snapshot.scope === scope ? snapshot.items : readActivityCatalog(scope);
  const failed = snapshot.scope === scope && snapshot.failed;
  // Keep one complete cache so opening either catalog also warms the other.
  const visibleItems = useMemo(() => (items ?? []).filter(item =>
    isGameActivity(item.theme || item.original_key || item.key) === (section === 'games')
  ), [items, section]);
  return { items: visibleItems, loading: items === null && !failed, failed, refresh };
}
