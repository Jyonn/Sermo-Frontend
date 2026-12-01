import { useEffect, useState } from "react";
import { api } from "./api";
import { rememberAvatarFrames } from "./avatarFrameCache";
import { currentWeather, isWeatherStyle, type WeatherCondition } from "./cityWeather";
import type { UserMeDTO } from "../types";

export function useHomeWeather(user: UserMeDTO | null | undefined, enabled: boolean) {
  const userId = user?.user_id;
  const cityId = user?.home_city?.id;
  const frame = user?.avatar_frame_style;
  const [snapshot, setSnapshot] = useState<{ key: string; weather: WeatherCondition | null }>();
  const key = userId && cityId ? `${userId}:${cityId}` : "";
  useEffect(() => {
    if (!key || !enabled) return;
    const controller = new AbortController();
    let timeout = 0;
    let inFlight = false;
    const refresh = async () => {
      if (document.hidden || inFlight || controller.signal.aborted) return;
      inFlight = true;
      window.clearTimeout(timeout);
      let weather = null;
      try {
        weather = currentWeather(await api.getHomeWeather(controller.signal));
        if (!controller.signal.aborted) {
          setSnapshot({ key, weather });
          if (isWeatherStyle(frame)) rememberAvatarFrames({ user_id: userId, avatar_frame_style: frame, avatar_weather: weather });
        }
      } catch {
        if (!controller.signal.aborted) setSnapshot({ key, weather: null });
      } finally {
        inFlight = false;
      }
      const delay = weather ? Math.max(30_000, weather.expires_at * 1000 - Date.now() + 1_000) : 2 * 60_000;
      if (!controller.signal.aborted) timeout = window.setTimeout(refresh, delay);
    };
    const visibility = () => {
      if (!document.hidden) void refresh();
    };
    void refresh();
    document.addEventListener("visibilitychange", visibility);
    return () => {
      controller.abort();
      window.clearTimeout(timeout);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [enabled, frame, key, userId]);
  return key && snapshot?.key === key ? currentWeather(snapshot.weather) : null;
}
