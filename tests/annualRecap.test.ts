import assert from "node:assert/strict";
import test from "node:test";
import { lastRecapDay, letterChapters, letterKey, letterScenes, letterUrl, recapCalendarDay, recapCounts, recapMonth, RECAP_TIME_ZONE } from "../src/lib/annualRecap.ts";

test("empty fields and pages are skipped, with space and site in a separate epilogue", () => {
  const book = letterChapters({
    through: "2026-12-24T00:00:00+08:00", year: 2026, active_days: 0, personal_message_count: 0,
    space_message_count: 9, favorite_chat: null, latest_local_time: null, favorite_public_sticker: null,
    pages: [{id: "games", fields: {rounds: 4, wins: 0}}, {id: "square", fields: {posts: 0}}],
    space_totals: { messages: 9, speakers: 3, chats: 2 }, site_totals: {messages: 91, spaces: 5},
  });
  assert.deepEqual(book.personal.map(p => p.id), ["cover", "games", "closing"]);
  assert.deepEqual(book.personal[1].fields, {rounds: 4});
  assert.deepEqual(book.extra.map(p => Object.keys(p.fields).length), [3, 2]);
  for (const p of [...book.personal, ...book.extra]) assert.ok(Number.isInteger(letterScenes[p.id]));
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
  assert.deepEqual(chapters.personal.map(p => p.id), ["cover", "flight", "days", "closing"]);
  assert.deepEqual(chapters.extra, [{id: "space", fields: {spaceMessages: 23}}]);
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
