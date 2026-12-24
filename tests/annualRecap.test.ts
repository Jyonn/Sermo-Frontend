import assert from "node:assert/strict";
import test from "node:test";
import { lastRecapDay, letterChapters, preloadLetterImages, letterKey, letterScenes, letterUrl, recapCalendarDay, recapCounts, recapMonth, RECAP_TIME_ZONE } from "../src/lib/annualRecap.ts";

test("broken and stalled images settle once without dropping other pages", async t => {
  t.mock.timers.enable({apis: ["setTimeout"]});
  const previous = Object.getOwnPropertyDescriptor(globalThis, "Image");
  const cancelled: string[] = [];
  class TestImage {
    src = "";
    async decode() {
      if (this.src === "404") throw new Error("document not found");
      if (this.src === "slow") await new Promise(() => {});
    }
    removeAttribute() { cancelled.push(this.src); }
  }
  Object.defineProperty(globalThis, "Image", {value: TestImage, configurable: true});
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, "Image", previous);
    else Reflect.deleteProperty(globalThis, "Image");
  });
  let progress = 0;
  const controller = new AbortController();
  const load = (urls: string[]) => preloadLetterImages(new Set(urls), controller.signal, () => progress++);
  const pending = load(["ok", "404", "slow", "404"]);
  await new Promise<void>(resolve => setImmediate(resolve));
  assert.equal(progress, 2);
  t.mock.timers.tick(4500);
  assert.deepEqual([...(await pending).keys()], ["ok"]);
  assert.deepEqual(cancelled, ["404", "slow"]);
  assert.equal(progress, 3);
  const closing = load(["slow"]);
  controller.abort();
  assert.equal((await closing).size, 0);
  assert.equal(progress, 3);
});

test("the story opens with site and space summaries, then personal pages, with two optional full reports", () => {
  const book = letterChapters({
    through: "2026-12-24T00:00:00+08:00", year: 2026, active_days: 0, personal_message_count: 0,
    space_message_count: 9, favorite_chat: null, latest_local_time: null, favorite_public_sticker: null,
    pages: [{id: "games", fields: {rounds: 4, wins: 0}}, {id: "square", fields: {posts: 0}}],
    space_totals: { messages: 9, speakers: 3, chats: 2 }, site_totals: {messages: 91, spaces: 5},
    space_pages: [{id: "calendar", fields: {sharedDays: 4}}],
    site_pages: [{id: "calendar", fields: {sharedDays: 80}}, {id: "postbag", fields: {texts: 80, voices: 0}}],
  });
  assert.deepEqual(book.main.map(p => p.id), ["cover", "site", "space", "games", "closing"]);
  assert.deepEqual(book.main[3].fields, {rounds: 4});
  assert.deepEqual(book.main.slice(1, 3).map(p => Object.keys(p.fields).length), [2, 3]);
  assert.deepEqual(book.site[1].fields, {texts: 80});
  assert.equal(book.space[0].fields.sharedDays, 4);
  for (const p of [...book.main, ...book.space, ...book.site]) assert.ok(Number.isInteger(letterScenes[p.id]));
});

test("sticker stamps keep public winners separate and limit the personal insert to three", () => {
  const ranked = [5, 4, 3, 2].map(count => ({ uri: "/stickers/assets/" + count, count }));
  const snapshots = [{id:"souvenirs", fields:{stickers:24}}];
  const data = {
    through: "2026-12-24T00:00:00+08:00", year: 2026, active_days: 4, personal_message_count: 14,
    space_message_count: 20, favorite_chat: null, latest_local_time: null,
    pages: [{id:"album", fields:{sticker:14}}, {id:"words", fields:{text:3}}],
    favorite_public_sticker: ranked[1], site_favorite_public_sticker: ranked[0],
    site_totals: {messages:30, spaces:2}, top_stickers: ranked, site_pages: snapshots, space_pages: snapshots,
  };
  const {main, site, space} = letterChapters(data);
  assert.deepEqual(main.map(p => p.id), ["cover", "site", "space", "album", "favorites", "words", "closing"]);
  assert.deepEqual(main[1].stickers, [ranked[0]]);
  assert.deepEqual(main[2].stickers, [ranked[1]]);
  assert.deepEqual(main[4].stickers, ranked.slice(0, 3));
  assert.equal(main[3].stickers, undefined);
  assert.deepEqual(site[0].stickers, main[1].stickers);
  assert.deepEqual(space[0].stickers, main[2].stickers);
  assert.ok(!letterChapters({...data,top_stickers:[{uri:"", count:5},{uri:"missing",count:0}]})
    .main.some(p => p.id === "favorites"));
});

test("friend letters use exact Frienden URLs, with no data beyond a single opaque key", () => {
  const key = "12345678-1234-1234-1234-123456789abc";
  for (const origin of ["https://frienden.jyonn.space", "https://frienden.6-79.cn", "https://sermo.6-79.cn", "https://sermo.jyonn.space"]) {
    const url = letterUrl(key, origin);
    assert.equal(url, origin + "/app/menu?letter=" + key);
    assert.equal(letterKey(url), key);
    assert.equal(letterKey(url + "&x=y"), undefined);
    assert.equal(letterKey(url.replace(origin, origin + ".invalid")), undefined);
  }
});

test("old API responses still produce a personal story without invented totals", () => {
  const chapters = letterChapters({
    through: "2026-12-21T00:00:00+08:00", year: 2026, active_days: 5, personal_message_count: 12,
    space_message_count: 23, favorite_chat: null, latest_local_time: null, favorite_public_sticker: null,
  });
  assert.deepEqual(chapters.main.map(p => p.id), ["cover", "space", "flight", "days", "closing"]);
  assert.deepEqual(chapters.main[1].fields, {spaceMessages: 23});
  assert.equal(chapters.space.length + chapters.site.length, 0);
});

test("Shanghai dates respect the reporting interval's exclusive boundary", () => {
  const cutoff = lastRecapDay({ year: 2026, through: "2026-12-21T00:00:00+08:00" });
  assert.equal(cutoff.toISOString(), "2026-12-20T15:59:59.999Z");
  const firstOfNovember = lastRecapDay({ year: 2026, through: "2026-11-01T00:00:00+08:00" });
  assert.equal(recapMonth(firstOfNovember), 10);
});

test("malformed periods fail safely and legacy responses can omit the chart", () => {
  assert.throws(() => lastRecapDay({ year: 2026, through: "unavailable" }));
  assert.equal(recapCounts(undefined), null);
  assert.equal(recapCounts([0, 1]), null);
  assert.equal(recapCounts(Array(12).fill(-1)), null);
  assert.deepEqual(recapCounts(Array(12).fill(0)), Array(12).fill(0));
});

test("the activity dates are displayed on the Shanghai calendar", () => {
  const day = recapCalendarDay("2026-02-01");
  assert.equal(day.toISOString(), "2026-01-31T16:00:00.000Z");
  assert.equal(new Intl.DateTimeFormat("en-US", {
    month: "short", day: "numeric", timeZone: RECAP_TIME_ZONE,
  }).format(day), "Feb 1");
});
