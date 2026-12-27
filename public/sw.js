// Worker code is stable across frontend releases. Versions live in the API.
const CACHE_NAME = "sermo-shell-v12";
const ACTIVITY_MEDIA_CACHE = "frienden-activity-media-v1";
const ACTIVITY_MEDIA_MAX_ENTRIES = 144;
const ACTIVITY_MEDIA_MAX_BYTES = 8 * 1024 * 1024;
const ACTIVITY_MEDIA_TTL = 24 * 60 * 60 * 1000;
const MEDIA_CACHE_NAME = "sermo-media-v1";
const MEDIA_DB_NAME = "sermo-media-metadata";
const MEDIA_DB_STORE = "entries";
const MEDIA_MAX_BYTES = 256 * 1024 * 1024;
const MEDIA_MAX_ITEM_BYTES = 128 * 1024 * 1024;
const SHELL = ["/", "/manifest.json", "/icons/frienden-app-180-v3.png", "/icons/frienden-app-192-v3.png", "/icons/frienden-app-512-v3.png", "/fonts/material-symbols-outlined.woff2?v=1"];
const blockedMediaSlugs = new Set();

function mediaIdentity(value) {
  const url = new URL(value, self.location.origin);
  const revision = url.searchParams.get("variant") === "playback" ? "-playback" : "";
  const messageMatch = url.pathname.match(/\/(?:api\/)?messages\/blob\/([a-z0-9-]+)(\/(?:thumbnail|display))?\/?$/i);
  if (messageMatch) {
    return {
      slug: messageMatch[1].toLowerCase(),
      variant: `${messageMatch[2] === '/display' ? 'display-v1' : messageMatch[2] ? "thumbnail" : "original"}${revision}`,
    };
  }
  const squareMatch = url.pathname.match(/\/(?:api\/)?square\/media\/([a-z0-9-]+)(\/(?:thumbnail|display))?\/?$/i);
  if (squareMatch) {
    return {
      slug: squareMatch[1].toLowerCase(),
      variant: `${squareMatch[2] === '/display' ? 'display-v1' : squareMatch[2] ? "thumbnail" : "original"}${revision}`,
    };
  }
  const stickerMatch = url.pathname.match(/\/(?:api\/)?stickers\/assets\/(\d+)\/?$/i);
  if (!stickerMatch) return null;
  return {
    slug: `sticker-${stickerMatch[1]}`,
    variant: "display",
  };
}

function mediaCacheRequest(identity) {
  return new Request(`${self.location.origin}/__sermo_media_cache__/${identity.slug}/${identity.variant}`);
}

function openMediaDb() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(MEDIA_DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(MEDIA_DB_STORE)) {
        db.createObjectStore(MEDIA_DB_STORE, { keyPath: "key" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function withMediaStore(mode, operation) {
  const db = await openMediaDb();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(MEDIA_DB_STORE, mode);
    const request = operation(transaction.objectStore(MEDIA_DB_STORE));
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    transaction.oncomplete = () => db.close();
    transaction.onerror = () => reject(transaction.error);
  });
}

function mediaEntryKey(identity) {
  return `${identity.slug}:${identity.variant}`;
}

async function touchMediaEntry(identity, size) {
  await withMediaStore("readwrite", (store) => store.put({
    key: mediaEntryKey(identity),
    slug: identity.slug,
    variant: identity.variant,
    size,
    lastAccess: Date.now(),
  }));
}

async function listMediaEntries() {
  return withMediaStore("readonly", (store) => store.getAll());
}

async function deleteMediaEntry(identity) {
  const cache = await caches.open(MEDIA_CACHE_NAME);
  await Promise.all([
    cache.delete(mediaCacheRequest(identity)),
    withMediaStore("readwrite", (store) => store.delete(mediaEntryKey(identity))),
  ]);
}

async function deleteMediaSlug(slug) {
  const entries = await listMediaEntries();
  await Promise.all(entries.filter((entry) => entry.slug === slug).map((entry) => deleteMediaEntry(entry)));
}

async function enforceMediaLimit() {
  const entries = await listMediaEntries();
  let total = entries.reduce((sum, entry) => sum + Number(entry.size || 0), 0);
  if (total <= MEDIA_MAX_BYTES) return;
  const oldestFirst = [...entries].sort((left, right) => left.lastAccess - right.lastAccess);
  for (const entry of oldestFirst) {
    if (total <= MEDIA_MAX_BYTES) break;
    await deleteMediaEntry({ slug: entry.slug, variant: entry.variant });
    total -= Number(entry.size || 0);
  }
}

async function persistMediaResponse(request, identity, response) {
  if (blockedMediaSlugs.has(identity.slug)) return;
  if (!response.ok || response.type === "opaque" || response.status === 206) return;
  const contentType = response.headers.get("Content-Type") || "";
  if ((["image", "video"].includes(request.destination) || identity.variant.startsWith("thumbnail")) && /text\/html|application\/(?:json|problem\+json)/i.test(contentType)) return;
  const contentLength = Number(response.headers.get("Content-Length") || 0);
  let size = contentLength;
  if (!size && response.type !== "opaque") {
    size = (await response.clone().blob()).size;
  }
  if (!size || size > MEDIA_MAX_ITEM_BYTES) return;
  if (blockedMediaSlugs.has(identity.slug)) return;
  const cache = await caches.open(MEDIA_CACHE_NAME);
  await cache.put(mediaCacheRequest(identity), response);
  await touchMediaEntry(identity, size);
  await enforceMediaLimit();
}

async function rangedMediaResponse(cached, rangeHeader) {
  if (!rangeHeader || cached.type === "opaque") return cached;
  const match = rangeHeader.match(/^bytes=(\d*)-(\d*)$/);
  if (!match) return cached;
  const blob = await cached.blob();
  if (!blob.size) return cached;
  const suffix = !match[1] && match[2] ? Number(match[2]) : null;
  const start = suffix !== null ? Math.max(0, blob.size - suffix) : match[1] ? Number(match[1]) : 0;
  const end = suffix !== null ? blob.size - 1 : match[2] ? Math.min(Number(match[2]), blob.size - 1) : blob.size - 1;
  if (!Number.isFinite(start) || !Number.isFinite(end) || start > end || start >= blob.size) {
    return new Response(null, {
      status: 416,
      headers: { "Content-Range": `bytes */${blob.size}` },
    });
  }
  const body = blob.slice(start, end + 1, blob.type);
  return new Response(body, {
    status: 206,
    headers: {
      "Accept-Ranges": "bytes",
      "Content-Length": String(body.size),
      "Content-Range": `bytes ${start}-${end}/${blob.size}`,
      "Content-Type": blob.type || cached.headers.get("Content-Type") || "application/octet-stream",
    },
  });
}

async function fetchFullMedia(request, identity) {
  let response;
  try {
    response = await fetch(request.url, { credentials: "omit", mode: "cors" });
  } catch {
    response = await fetch(request.url, { credentials: "omit", mode: "no-cors" });
  }
  await persistMediaResponse(request, identity, response);
}

async function handleMediaRequest(request, identity) {
  const cache = await caches.open(MEDIA_CACHE_NAME).catch(() => null);
  const key = mediaCacheRequest(identity);
  const retry = new URL(request.url).searchParams.has("sermo_retry");
  if (retry) await cache?.delete(key).catch(() => undefined);
  const cached = retry ? null : await cache?.match(key).catch(() => undefined);
  if (cached) {
    return {
      response: rangedMediaResponse(cached, request.headers.get("Range")),
      maintenance:
      withMediaStore("readonly", (store) => store.get(mediaEntryKey(identity)))
        .then((entry) => touchMediaEntry(identity, entry?.size || 0))
        .catch(() => undefined),
    };
  }
  const response = await fetch(retry ? new Request(request, { cache: "reload" }) : request);
  return {
    response,
    maintenance:
    (response.status === 206 || response.type === "opaque"
      ? fetchFullMedia(request, identity)
      : persistMediaResponse(request, identity, response.clone())
    ).catch(() => undefined),
  };
}

function staticResourceIsUsable(response, destination) {
  if (!response?.ok || response.status === 206) return false;
  const type = (response.headers.get("Content-Type") || "").toLowerCase();
  if (destination === "script") return /(?:java|ecma)script/.test(type);
  if (destination === "style") return type.startsWith("text/css");
  return !type.includes("text/html");
}

async function storedShell(response) {
  if (!response || ![200, 404].includes(response.status) || !response.headers.get("Content-Type")?.includes("text/html")) return false;
  try {
    const html = await response.clone().text();
    return /name="frienden-release"\s+content="\d{4}\.\d{2}\.\d{2}\.\d+"/.test(html);
  } catch {
    return false;
  }
}

async function cacheShell(cache, response) {
  if (cache && await storedShell(response)) await cache.put("/", response).catch(() => undefined);
}

async function serveNavigation(request) {
  const cache = await caches.open(CACHE_NAME).catch(() => null);
  const cached = await cache?.match("/").catch(() => undefined);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), cached ? 4_000 : 14_000);
  let networkResponse;
  try {
    networkResponse = await fetch(request, { cache: "no-store", signal: controller.signal });
    if (networkResponse.ok || ![408, 429].includes(networkResponse.status) && networkResponse.status < 500) {
      return { response: networkResponse, maintenance: cacheShell(cache, networkResponse.clone()) };
    }
  } catch {
    // A previously validated app entry can still start on an intermittent connection.
  } finally {
    clearTimeout(timer);
  }
  if (await storedShell(cached)) {
    const headers = new Headers(cached.headers);
    headers.set("X-Frienden-Offline", "1");
    return { response: new Response(cached.body, { headers }), maintenance: undefined };
  }
  return { response: networkResponse || Response.error(), maintenance: undefined };
}

async function serveStaticResource(request) {
  const cache = await caches.open(CACHE_NAME).catch(() => null);
  const cached = await cache?.match(request).catch(() => undefined);
  if (staticResourceIsUsable(cached, request.destination)) return { response: cached, maintenance: undefined };
  const code = request.destination === "script" || request.destination === "style";
  let response;
  for (let attempt = 0; attempt < (code ? 2 : 1); attempt++) {
    try {
      response = await fetch(request, attempt ? { cache: "reload" } : undefined);
    } catch (error) {
      if (!code || attempt) throw error;
    }
    if (staticResourceIsUsable(response, request.destination) || response?.status === 404) break;
    if (code && !attempt) await new Promise(resolve => setTimeout(resolve, 180));
  }
  const maintenance = cache && staticResourceIsUsable(response, request.destination)
    ? cache.put(request, response.clone()).catch(() => undefined)
    : cached && cache?.delete(request).catch(() => undefined);
  return { response: response || Response.error(), maintenance };
}

function activityMediaKind(url) {
  if (url.origin === 'https://api.sermo.jyonn.space' && !url.search &&
      /^\/resources\/assets\/\d+\/[a-z0-9-]+\/[a-f0-9]{64}\/?$/.test(url.pathname)) return 'immutable';
  if (url.origin === self.location.origin && /^\/(?:assets\/)?activity\/.+\.(?:webp|png|jpe?g|avif|svg|m4a|mp3|ogg|wav|woff2)$/i.test(url.pathname)) {
    return /^[0-9a-f]{16}$/.test(url.searchParams.get('activity_rev') ?? '') ? 'immutable' : 'mutable';
  }
  return null;
}

async function rememberActivityMedia(cache, key, response) {
  if (response.redirected && new URL(response.url).origin !== 'https://res.6-79.cn') return;
  const size = Number(response.headers.get('Content-Length'));
  if (response.status !== 200 || !size || size > ACTIVITY_MEDIA_MAX_BYTES ||
      !/^(?:image\/|audio\/|font\/|video\/mp4)/i.test(response.headers.get('Content-Type') ?? '') ||
      /\b(?:private|no-store)\b/i.test(response.headers.get('Cache-Control') ?? '')) return;
  const headers = new Headers(response.headers);
  headers.set('X-Frienden-Cached-At', String(Date.now()));
  await cache.put(key, new Response(response.body, { headers }));
  const keys = await cache.keys();
  await Promise.all(keys.slice(0, Math.max(0, keys.length - ACTIVITY_MEDIA_MAX_ENTRIES)).map(item => cache.delete(item)));
}

async function serveActivityMedia(request, kind) {
  const cache = await caches.open(ACTIVITY_MEDIA_CACHE).catch(() => null);
  const key = new Request(request.url, { credentials: 'omit' });
  const cached = await cache?.match(key, { ignoreVary: true }).catch(() => null);
  const range = request.headers.get('Range');
  if (cached && (kind === 'immutable' || Date.now() - Number(cached.headers.get('X-Frienden-Cached-At')) < ACTIVITY_MEDIA_TTL)) {
    return { response: await rangedMediaResponse(cached, range) };
  }
  try {
    // The managed asset endpoint redirects to a short-lived signed CDN URL.
    const managed = new URL(request.url).origin === 'https://api.sermo.jyonn.space';
    const response = await fetch(request.url, {
      credentials: 'omit', mode: 'cors', redirect: managed ? 'follow' : 'error',
      cache: cached ? 'reload' : managed ? 'default' : 'force-cache',
      headers: range ? { Range: range } : undefined,
    });
    if (cached && response.status >= 500) return { response: await rangedMediaResponse(cached, range) };
    const maintenance = cache && response.status === 200
      ? rememberActivityMedia(cache, key, response.clone()).catch(() => undefined) : undefined;
    return { response, maintenance };
  } catch {
    return { response: cached ? await rangedMediaResponse(cached, range) : await fetch(request) };
  }
}

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => Promise.allSettled(SHELL.map(async url => {
    const response = await fetch(url, { cache: "reload" });
    if (url === "/") return cacheShell(cache, response);
    if (staticResourceIsUsable(response)) await cache.put(url, response);
  }))).catch(() => undefined));
});

self.addEventListener("message", (event) => {
  if (event.data?.type === "LOCAL_MEDIA" && event.ports[0]) {
    const reply = event.ports[0];
    event.waitUntil((async () => {
      if (event.data.clear === "media") {
        await caches.delete(MEDIA_CACHE_NAME);
        await withMediaStore("readwrite", store => store.clear());
      } else if (event.data.clear === "activity") {
        await caches.delete(ACTIVITY_MEDIA_CACHE);
      }
      const entries = await listMediaEntries();
      const activities = await (await caches.open(ACTIVITY_MEDIA_CACHE)).keys();
      reply.postMessage({count: entries.length, bytes: entries.reduce((a,e)=>a+Number(e.size||0),0), activities: activities.length});
    })().catch(()=>reply.postMessage(null)));
    return;
  }
  // Compatibility for old clients during their explicitly requested upgrade.
  if (event.data?.type === "GET_RELEASE") event.waitUntil(fetch('https://api.sermo.jyonn.space/frontend/releases',{cache:'no-store'}).then(response=>response.json()).then(value=>event.ports[0]?.postMessage({release:value.body?.sources?.find(source=>source.origin===self.location.origin)?.releaseId??null})).catch(()=>event.ports[0]?.postMessage({release:null})));
  if (event.data?.type === "SKIP_WAITING") self.skipWaiting();
  if (event.data?.type === "PURGE_MEDIA" && Array.isArray(event.data.slugs)) {
    event.data.slugs.forEach((slug) => blockedMediaSlugs.add(slug));
    event.waitUntil(Promise.all(event.data.slugs.map(deleteMediaSlug)));
  }
  if (event.data?.type === "CACHE_MEDIA" && Array.isArray(event.data.urls)) {
    event.waitUntil(Promise.all(event.data.urls.map(async (url) => {
      const identity = mediaIdentity(url);
      if (!identity) return;
      if (identity.variant === "display") blockedMediaSlugs.delete(identity.slug);
      if (blockedMediaSlugs.has(identity.slug)) return;
      const cache = await caches.open(MEDIA_CACHE_NAME);
      if (await cache.match(mediaCacheRequest(identity))) {
        const entry = await withMediaStore("readonly", (store) => store.get(mediaEntryKey(identity)));
        await touchMediaEntry(identity, entry?.size || 0);
        return;
      }
      await fetchFullMedia(new Request(url), identity);
    })));
  }
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith('sermo-shell-') && key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  const activityKind = activityMediaKind(url);
  if (activityKind && ["", "audio", "font", "image", "video"].includes(event.request.destination) && !event.request.headers.has("Authorization")) {
    const task = serveActivityMedia(event.request, activityKind);
    event.respondWith(task.then(result => result.response));
    event.waitUntil(task.then(result => result.maintenance).catch(() => undefined));
    return;
  }
  const identity = mediaIdentity(url);
  if (identity) {
    const task = handleMediaRequest(event.request, identity);
    event.respondWith(task.then((result) => result.response));
    event.waitUntil(task.then((result) => result.maintenance));
    return;
  }
  if (url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;
  if (event.request.mode === "navigate") {
    const task = serveNavigation(event.request);
    event.respondWith(task.then(result => result.response));
    event.waitUntil(task.then(result => result.maintenance));
    return;
  }
  if (!["script", "style", "image", "font"].includes(event.request.destination)) return;
  const task = serveStaticResource(event.request);
  event.respondWith(task.then(result => result.response));
  event.waitUntil(task.then(result => result.maintenance).catch(() => undefined));
});

function reportPushReceipt(token, phase, error = '') {
  if (typeof token !== 'string' || !token) return Promise.resolve();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3500);
  return fetch('https://api.sermo.jyonn.space/users/web-push/receipt', {
    method: 'POST', credentials: 'omit', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token, phase, error }), signal: controller.signal,
  }).catch(() => undefined).finally(() => clearTimeout(timeout));
}

self.addEventListener("push", (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = { body: event.data ? event.data.text() : "你收到了一条新消息" };
  }
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) payload = {};
  const spacePrefix = payload.space_slug ? `/${encodeURIComponent(payload.space_slug)}` : "";
  const url = payload.project_id && payload.research_query ? `${spacePrefix}/app/research?${payload.research_query}` : payload.project_id ? `${spacePrefix}/app/research?project=${encodeURIComponent(payload.project_id)}${payload.task_id ? `&task=${encodeURIComponent(payload.task_id)}` : ''}` : payload.chat_id ? `${spacePrefix}/app/chats/${payload.chat_id}` : payload.statement_id ? `${spacePrefix}/app/square/statements/${payload.statement_id}` : `${spacePrefix}/app/chats`;
  const title = typeof payload.title === 'string' && payload.title ? payload.title : 'FRIENDEN 友间';
  const options = {
        body: typeof payload.body === 'string' && payload.body ? payload.body : "你收到了一条新消息",
        icon: payload.icon || "/icons/frienden-512.png?v=2",
        badge: "/icons/frienden-192.png?v=2",
        tag: payload.chat_id ? `chat-${payload.chat_id}` : undefined,
        data: { url },
  };
  // Web Push promises user-visible notifications, including with a visible tab.
  // Never wait for telemetry or a client lookup before submitting the notification.
  const received = reportPushReceipt(payload.receipt_token, 'received');
  const submitted = (async () => {
    try {
      try { await self.registration.showNotification(title, options); }
      catch { await self.registration.showNotification(title, { body: options.body, tag: options.tag, data: options.data }); }
      await reportPushReceipt(payload.receipt_token, 'submitted');
    } catch (error) {
      await reportPushReceipt(payload.receipt_token, 'failed', error?.name || 'UnknownError');
    }
  })();
  event.waitUntil(Promise.all([received, submitted]));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || "/app/chats", self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(async (clients) => {
      const current = clients.find((client) => new URL(client.url).origin === self.location.origin);
      if (current) {
        await current.navigate(target);
        return current.focus();
      }
      return self.clients.openWindow(target);
    })
  );
});
