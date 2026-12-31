// The invitation shares the seasonal theme clock and its account-scoped, append-only read markers.
export const filmToken = "new-year:2027";
const warmAt = Date.parse("2026-12-31T20:00:00+08:00");
const openAt = Date.parse("2027-01-01T00:00:00+08:00");
const retireAt = Date.parse("2028-01-01T00:00:00+08:00");

export function filmSchedule(now: number) {
  if (now < warmAt) return { phase: "off", next: warmAt } as const;
  if (now < openAt) return { phase: "preload", next: openAt } as const;
  if (now < retireAt) return { phase: "play", next: retireAt } as const;
  return { phase: "off", next: null } as const;
}

export type FilmLayout = "portrait" | "landscape";
export const films = {
  portrait: { url: "/seasonal/2027/hug-portrait.mp4", bytes: 16671399 },
  landscape: { url: "/seasonal/2027/hug-landscape.mp4", bytes: 16527157 },
};

// Reuse the cache covered by Settings → Clear activity assets. No Range responses are stored.
const cacheName = "frienden-activity-media-v1";
let warm: { layout: FilmLayout; job: Promise<Blob | null> } | undefined;

async function cachedFilm(layout: FilmLayout) {
  const { url, bytes } = films[layout];
  try {
    const cache = await caches.open(cacheName);
    const response = await cache.match(url);
    if (response) {
      const file = await response.blob();
      if (response.status === 200 && file.size === bytes && file.type === "video/mp4") return file;
      await cache.delete(url);
    }
  } catch { /* CacheStorage can be unavailable in private browsing. */ }
  return null;
}

async function downloadFilm(layout: FilmLayout) {
  const cached = await cachedFilm(layout);
  if (cached) return cached;
  const { url, bytes } = films[layout];
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 120_000);
  try {
    const response = await fetch(url, { signal: controller.signal, credentials: "omit" });
    if (response.status !== 200) return null;
    const file = await response.blob();
    if (file.type !== "video/mp4" || file.size !== bytes) return null;
    try {
      const cache = await caches.open(cacheName);
      await cache.put(url, new Response(file, { headers: { "Content-Length": String(bytes) } }));
    } catch { /* Keep the Blob for midnight even if the device is out of disk space. */ }
    return file;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

export function preloadFilm(layout: FilmLayout) {
  if (warm?.layout === layout) return warm.job;
  const job = downloadFilm(layout);
  warm = { layout, job };
  void job.then(file => { if (!file && warm?.job === job) warm = undefined; });
  return job;
}

// A cold visit after midnight streams with native range requests instead of waiting for a full download.
export async function playbackFile(layout: FilmLayout) {
  if (warm?.layout !== layout) return cachedFilm(layout);
  return Promise.race([warm.job, new Promise<null>(resolve => setTimeout(() => resolve(null), 1500))]);
}

export function releaseFilm() {
  warm = undefined;
}
