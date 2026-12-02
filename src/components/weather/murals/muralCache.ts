import { appearanceAsset } from "../../../lib/appearanceAsset";
import { muralArtwork } from "./artwork.js";
import type { MuralArt, MuralTheme } from "./types";

const cacheName = "frienden-weather-murals-v1";
type MuralBytes = { bytes: ArrayBuffer; type: string };
const pending = new Map<string, Promise<MuralBytes>>();
const decodedSources = new Map<string, Promise<string>>();
const themeLoads = new Map<MuralTheme, Promise<void>>();

export function muralAssetSource(theme: MuralTheme, art: MuralArt) {
  const path = `/assets/weather-murals/${theme}-${art}.webp`;
  const source = appearanceAsset(path);
  return source === path ? undefined : source;
}

async function openCache() {
  return globalThis.caches?.open(cacheName).catch(() => undefined);
}

function readMural(source: string, cache: Cache): Promise<MuralBytes> {
  const existing = pending.get(source);
  if (existing) return existing;

  const load = (async () => {
    const stored = await cache.match(source).catch(() => undefined);
    const response = stored ?? await fetch(source, { mode: "cors", credentials: "omit" });
    const type = response.headers.get("Content-Type");
    if (!response.ok || !type?.startsWith("image/")) {
      throw new Error("Weather wallpaper unavailable");
    }
    const bytes = await response.arrayBuffer();
    if (!bytes.byteLength) throw new Error("Weather wallpaper is empty");
    if (!stored) {
      // Store the bytes under the versioned resource URL, independent of the CDN signature.
      await cache.put(source, new Response(bytes, { headers: { "Content-Type": type } })).catch(() => undefined);
    }
    return { bytes, type };
  })().finally(() => pending.delete(source));
  pending.set(source, load);
  return load;
}

async function decode(source: string) {
  const image = new Image();
  image.crossOrigin = "anonymous";
  image.src = source;
  await image.decode();
  return source;
}

function decodeCachedMural({ bytes, type }: MuralBytes) {
  // Data URLs remain usable when WebKit disables blob URL loads offline.
  const data = new Uint8Array(bytes);
  const chunks: string[] = [];
  for (let i = 0; i < data.length; i += 8192) {
    chunks.push(String.fromCharCode(...data.subarray(i, i + 8192)));
  }
  return decode(`data:${type};base64,${btoa(chunks.join(""))}`);
}

export function loadMuralSource(source: string): Promise<string> {
  const existing = decodedSources.get(source);
  if (existing) return existing;

  const load = (async () => {
    const cache = await openCache();
    if (cache) {
      try {
        const cached = await readMural(source, cache);
        try {
          return await decodeCachedMural(cached);
        } catch {
          if (navigator.onLine) await cache.delete(source).catch(() => undefined);
        }
      } catch {
        // Fall back to normal image loading if CacheStorage or fetch is unavailable.
      }
    }
    return decode(source);
  })().then(localUrl => {
    if (localUrl === source) decodedSources.delete(source);
    return localUrl;
  }, error => {
    decodedSources.delete(source);
    throw error;
  });
  decodedSources.set(source, load);
  return load;
}

async function fillThemeCache(theme: MuralTheme) {
  const cache = await openCache();
  if (!cache) return false;
  const sources = (Object.keys(muralArtwork[theme]) as MuralArt[])
    .map(art => muralAssetSource(theme, art))
    .filter((source): source is string => Boolean(source));
  const stored = new Set((await cache.keys()).map(request => request.url));
  for (const source of sources) {
    if (stored.has(source)) continue;
    // Preload one image at a time so the remaining scenes don't compete with the chat.
    await readMural(source, cache).catch(() => undefined);
  }
  const ready = await Promise.all(sources.map(source => cache.match(source)));
  return ready.every(Boolean);
}

export function warmMuralTheme(theme: MuralTheme) {
  if (themeLoads.has(theme)) return;
  const load = fillThemeCache(theme).catch(() => false).then(complete => {
    if (!complete) themeLoads.delete(theme);
  });
  themeLoads.set(theme, load);
}
