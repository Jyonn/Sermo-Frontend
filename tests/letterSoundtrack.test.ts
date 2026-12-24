import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {letterCover, loadLetterSpectrum, loadSoundtrack, readLetterSpectrum} from "../src/lib/letterSoundtrack.ts";

test("letter spectrum follows the playback position, including seek and repeat", () => {
  const frames = readFileSync(new URL("../src/lib/letter-2026-v5.bin", import.meta.url));
  const levels = Array(8).fill(0);
  assert.equal(frames.length, 4441 * 8);
  readLetterSpectrum(frames, 0, levels);
  const first = [...levels];
  readLetterSpectrum(frames, 90, levels);
  assert.notDeepEqual(levels, first);
  readLetterSpectrum(frames, 1 / 60, levels);
  assert.deepEqual(levels, first.map((_, i) => (frames[i] + frames[i + 8]) / 510));
  readLetterSpectrum(frames, 148.032, levels);
  assert.ok(levels.every(n => n >= 0 && n <= 1));
  readLetterSpectrum(frames, 0, levels);
  assert.deepEqual(levels, first);
});

test("invalid wave data is not cached and a retry shares one download", async t => {
  const frames = readFileSync(new URL("../src/lib/letter-2026-v5.bin", import.meta.url));
  let calls = 0;
  t.mock.method(globalThis, "fetch", async () => new Response(++calls === 1 ? "invalid" : frames));
  await assert.rejects(loadLetterSpectrum(), /letter_spectrum_invalid/);
  const [a,b] = await Promise.all([loadLetterSpectrum(), loadLetterSpectrum()]);
  assert.equal(calls, 2);
  assert.equal(a,b);
  assert.deepEqual(a,new Uint8Array(frames));
});

test("every edition pairs translated lettering with separate small and large cloud covers", () => {
  const urls = new Set<string>();
  const titles = new Set<string>();
  for (const language of ["zh-CN", "zh-TW", "en", "ja", "ko", "es"] as const) {
    const messages = JSON.parse(readFileSync(new URL(`../src/locales/${language}/translation.json`, import.meta.url), "utf8"));
    assert.ok(messages["letter.songTitle"] && messages["music.repeatOne"]);
    titles.add(messages["letter.songTitle"]);
    for (const size of [160, 720] as const) {
      const cover = letterCover(language, size);
      assert.match(cover, /^https:\/\/api\.sermo\.jyonn\.space\/resources\/assets\/\d+\/display\/[a-f0-9]{64}$/);
      urls.add(cover);
    }
    assert.equal(letterCover(language), letterCover(language, 160));
  }
  assert.equal(urls.size, 12);
  assert.equal(titles.size, 6);
});

test("preload uses the supplied fifth mix with a new immutable cache key", async t => {
  t.mock.method(globalThis, "fetch", async (url: string, options: RequestInit) => {
    assert.ok(url.endsWith("/d97b591163bbafdea2993e0ee3f1d952f462f5340d3ac055642ef9833890366f"));
    assert.equal(options.cache, "default");
    return new Response("fixture", {headers: {"Content-Type": "audio/mpeg"}});
  });
  const file = await loadSoundtrack(new AbortController().signal);
  assert.ok(file instanceof Blob);
  assert.equal(file.type, "audio/mpeg");
});

test("the browser can stream when prefetch fails, but closing the book cancels it", async t => {
  const controller = new AbortController();
  const fetchMock = t.mock.method(globalThis, "fetch", async () => { throw new TypeError("Failed to fetch"); });
  const url = await loadSoundtrack(controller.signal);
  assert.equal(url, String(fetchMock.mock.calls[0].arguments[0]) + "?playback=1");
  fetchMock.mock.mockImplementation(async () => new Response("document not found", {status: 404}));
  assert.equal(await loadSoundtrack(controller.signal), url);
  controller.abort();
  await assert.rejects(loadSoundtrack(controller.signal));
});
