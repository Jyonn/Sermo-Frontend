import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import type { UserMeDTO } from "../types";
import { api } from "./api";
import { currentWeather, type ChatWeatherCity, type WeatherCondition } from "./cityWeather";

const retryMs = 120_000;
const maxStaleMs = 45 * 60_000;
type Entry = {
  weather: WeatherCondition | null;
  readonly active: boolean;
  subscribe: (notify: () => void) => () => void;
};
const entries = new Map<string, Entry>();

function createEntry(userId: number): Entry {
  const listeners = new Set<() => void>();
  let timeout = 0;
  let request: AbortController | undefined;
  const entry: Entry = { weather: null, get active() { return listeners.size > 0; }, subscribe };

  function schedule() {
    window.clearTimeout(timeout);
    if (!listeners.size || document.hidden) return;
    const delay = entry.weather
      ? Math.max(0, entry.weather.expires_at * 1000 + 1000 - Date.now()) : 0;
    timeout = window.setTimeout(refresh, delay);
  }

  async function refresh() {
    if (!listeners.size || request || document.hidden) return;
    const controller = new AbortController();
    request = controller;
    let result: WeatherCondition | null = null;
    try {
      result = currentWeather(await api.getHomeWeather(userId, controller.signal));
    } catch { /* Keep a recent report during transient errors. */ }
    if (controller.signal.aborted) return;
    request = undefined;

    const next = result ?? recent(entry);
    if (entry.weather !== next) {
      entry.weather = next;
      listeners.forEach(notify => notify());
    }
    if (result) schedule();
    else if (listeners.size && !document.hidden) timeout = window.setTimeout(refresh, retryMs);
  }

  function visibility() {
    window.clearTimeout(timeout);
    if (!document.hidden) schedule();
  }

  function subscribe(notify: () => void) {
    listeners.add(notify);
    if (listeners.size === 1) {
      document.addEventListener("visibilitychange", visibility);
      schedule();
    }
    return () => {
      listeners.delete(notify);
      if (listeners.size) return;
      document.removeEventListener("visibilitychange", visibility);
      window.clearTimeout(timeout);
      request?.abort();
      request = undefined;
    };
  }
  return entry;
}

function recent(entry?: Entry) {
  const weather = entry?.weather;
  return weather && weather.expires_at * 1000 + maxStaleMs > Date.now() ? weather : null;
}

export function useHomeWeather(user: UserMeDTO | null | undefined, enabled: boolean) {
  const userId = user?.user_id;
  const cityId = user?.home_city?.id;
  const key = enabled && userId && cityId ? `${userId}:${cityId}` : "";
  const subscribe = useCallback((notify: () => void) => {
    if (!key || !userId) return () => {};
    let entry = entries.get(key);
    if (!entry) {
      if (entries.size >= 8) {
        const oldestIdle = [...entries].find(([, cached]) => !cached.active);
        if (oldestIdle) entries.delete(oldestIdle[0]);
      }
      entry = createEntry(userId);
      entries.set(key, entry);
    }
    return entry.subscribe(notify);
  }, [key, userId]);
  const snapshot = () => key ? recent(entries.get(key)) : null;
  return useSyncExternalStore(subscribe, snapshot, () => null);
}

export function useChatWeatherCity(chatId: number | null, scope: string | null, live: boolean, revision: string) {
  const key = chatId && scope ? `${scope}:${chatId}` : null;
  const [current, setCurrent] = useState<{ key: string; report: ChatWeatherCity | null; failed: boolean } | null>(null);

  useEffect(() => {
    if (!chatId || !scope || !key) return;
    const controller = new AbortController();
    let timeout = 0;
    const refresh = async () => {
      const report = await api.getChatWeatherCity(chatId, live, scope, controller.signal).catch(() => null);
      if (controller.signal.aborted) return;
      const weather = currentWeather(report?.weather);
      setCurrent(previous => {
        const old = previous?.key === key ? previous.report : null;
        if (!report) return { key, report: old, failed: true };
        const stillFresh = old?.city?.id === report.city?.id ? currentWeather(old?.weather) : null;
        return { key, report: { ...report, weather: live ? weather ?? stillFresh : null }, failed: false };
      });
      timeout = window.setTimeout(refresh, weather ? Math.min(retryMs, weather.expires_at * 1000 - Date.now() + 1000) : retryMs);
    };
    void refresh();
    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [chatId, scope, key, live, revision]);

  return current?.key === key ? current : null;
}
