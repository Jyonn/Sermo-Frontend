import { useEffect } from "react";
import type { ActivityCampaignDTO } from "../types";
import { activityAsset } from "./activityAsset";
import { activityPage, versionActivityImage } from "./activityPage";
import { activityPresentation } from "./activityPresentation";
import { isTabletopGame } from "./tabletop";

const activityMediaOrigin = "https://api.sermo.jyonn.space";
const immutableMedia = /^\/resources\/assets\/\d+\/[a-z0-9-]+\/[a-f0-9]{64}\/?$/;
const localMedia = /^\/(?:assets\/)?activity\/.+\.(?:webp|png|jpe?g|avif|svg|m4a|mp3|ogg|woff2)$/i;
const warm = new Map<string, number>();

function warmableAsset(value: string, origin: string) {
  const url = new URL(activityAsset(value), origin);
  if (url.origin === origin && localMedia.test(url.pathname)) return url.href;
  if (url.origin === activityMediaOrigin && !url.search && immutableMedia.test(url.pathname)) return url.href;
  return null;
}

function gameAssets(theme: string) {
  if (!isTabletopGame(theme) && theme !== "number_duel") return [];
  const game = theme === "number_duel" ? "duel" : theme;
  return [
    `/activity/game-audio/${game}.m4a`,
    ...(theme === "number_duel" ? [] : [`/activity/game-audio/${game}-table.m4a`]),
    "/activity/table-art/round-results.webp", "/activity/table-art/table-moments.webp", "/activity/table-art/table-reactions.webp",
  ];
}

function assetsForActivity(key: string, theme: string, activity: ActivityCampaignDTO | null) {
  const presentation = activityPresentation(activity ?? { key, theme });
  const page = activityPage(activity?.experience);
  return [
    presentation.title_art_url, presentation.artwork_url,
    ...(theme === "bgm" ? ["/activity/bgm/device-blue-v2.png", "/activity/bgm/device-pink-v2.png", "/activity/bgm/drawer-background-v2.png"] : []),
    ...(theme === "baxian" ? ["/assets/activity/event-baxian-juli-background.webp"] : []),
    ...gameAssets(theme),
    ...(page?.sections.flatMap(section => section.kind === "image" ? [section.url] : []) ?? []),
  ].filter((value): value is string => Boolean(value)).map(value => versionActivityImage(value, page?.revision));
}

export function useActivityAssets(key: string, theme: string, activity: ActivityCampaignDTO | null) {
  const files = assetsForActivity(key, theme, activity).join("\n");
  useEffect(() => {
    if (!files) return;
    const controller = new AbortController();
    const pending = [...new Set(files.split("\n").map(value => warmableAsset(value, window.location.origin)))].filter(
      (url): url is string => Boolean(url && Date.now() - (warm.get(url) ?? 0) > 10 * 60 * 1000),
    );

    // Preload only this activity's first-screen assets. Later galleries and voice clips cache on use.
    async function load() {
      while (pending.length && !controller.signal.aborted) {
        const url = pending.shift()!;
        try {
          const response = await fetch(url, { credentials: "omit", cache: "force-cache", signal: controller.signal });
          if (!response.ok) continue;
          await response.arrayBuffer();
          warm.set(url, Date.now());
          while (warm.size > 192) warm.delete(warm.keys().next().value!);
        } catch { /* If preloading fails, the page still tries to load artwork normally. */ }
      }
    }
    void Promise.all([load(), load()]);
    return () => controller.abort();
  }, [files]);
}
