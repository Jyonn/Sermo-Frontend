import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {letterCover, loadSoundtrack} from "../src/lib/letterSoundtrack.ts";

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
  const original = Object.getOwnPropertyDescriptor(globalThis, "window");
  Object.defineProperty(globalThis, "window", {value: globalThis, configurable: true});
  t.after(() => {
    if (original) Object.defineProperty(globalThis, "window", original);
    else Reflect.deleteProperty(globalThis, "window");
  });
  t.mock.method(globalThis, "fetch", async (url: string, options: RequestInit) => {
    assert.ok(url.endsWith("/d97b591163bbafdea2993e0ee3f1d952f462f5340d3ac055642ef9833890366f"));
    assert.equal(options.cache, "force-cache");
    return new Response("fixture", {headers: {"Content-Type": "audio/mpeg"}});
  });
  assert.equal((await loadSoundtrack(new AbortController().signal)).type, "audio/mpeg");
});
