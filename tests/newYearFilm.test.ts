import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { filmSchedule, films, playbackFile, preloadFilm, releaseFilm } from "../src/lib/newYearFilm.ts";

test("the two Beijing-time deadlines stay distinct in every local time zone", () => {
  const warm = Date.UTC(2026, 11, 31, 12);
  const premiere = Date.UTC(2026, 11, 31, 16);
  const retire = Date.UTC(2027, 11, 31, 16);
  assert.deepEqual(filmSchedule(warm - 1), { phase: "off", next: warm });
  assert.deepEqual(filmSchedule(warm), { phase: "preload", next: premiere });
  assert.equal(filmSchedule(premiere - 1).phase, "preload");
  assert.deepEqual(filmSchedule(premiere), { phase: "play", next: retire });
  assert.equal(filmSchedule(Date.UTC(2027, 0, 12)).phase, "play");
  assert.deepEqual(filmSchedule(retire), { phase: "off", next: null });
});

test("each deployed MP4 fits in 20 MB and can start playing before its full download", () => {
  for (const { url, bytes } of Object.values(films)) {
    const file = readFileSync(new URL("../public" + url, import.meta.url));
    assert.equal(file.byteLength, bytes);
    assert.ok(bytes <= 20_000_000);
    assert.equal(file.toString("ascii", 4, 8), "ftyp");
    assert.ok(file.indexOf("moov") > 0 && file.indexOf("moov") < file.indexOf("mdat"));
  }
});

test("warming deduplicates requests, survives a restart, and never fetches a cold layout for playback", async t => {
  let file: Response | undefined;
  const store = {
    match: async (url: string) => url === films.portrait.url ? file?.clone() : undefined,
    put: async (url: string, response: Response) => {
      assert.equal(url, films.portrait.url);
      file = response;
    },
  };
  Object.defineProperty(globalThis, "caches", { configurable: true, value: { open: async () => store } });
  t.after(() => { Reflect.deleteProperty(globalThis, "caches"); releaseFilm(); });
  const fetch = t.mock.method(globalThis, "fetch", async (url: string) => {
    assert.equal(url, films.portrait.url);
    return new Response(readFileSync(new URL("../public" + url, import.meta.url)), {
      headers: { "Content-Type": "video/mp4" },
    });
  });
  const first = preloadFilm("portrait");
  assert.equal(preloadFilm("portrait"), first);
  assert.equal((await first)?.size, films.portrait.bytes);
  releaseFilm();
  assert.equal((await playbackFile("portrait"))?.size, films.portrait.bytes);
  assert.equal(await playbackFile("landscape"), null);
  assert.equal(fetch.mock.callCount(), 1);
});

test("partial responses and HTML fallback pages cannot poison the cache", async t => {
  t.after(releaseFilm);
  const responses = [
    new Response(new Blob(["partial"], { type: "video/mp4" }), { status: 206 }),
    new Response("<html>down</html>"),
    new Response(new Blob(["truncated"], { type: "video/mp4" })),
  ];
  t.mock.method(globalThis, "fetch", async () => responses.shift());
  for (let n = 0; n < 3; n++) assert.equal(await preloadFilm("landscape"), null);
  assert.equal(responses.length, 0);
});
