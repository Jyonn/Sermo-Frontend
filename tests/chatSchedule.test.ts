import assert from "node:assert/strict";
import test from "node:test";
import { localMinute, previewBubble, reservationInput, scheduledSeconds, tomorrowAt, type Reservation, type ScheduleReport } from "../src/lib/scheduledChat.ts";
import { cacheSchedule, cachedSchedule } from "../src/lib/scheduledCache.ts";
import { latestReceiptTarget } from "../src/lib/chatRead.ts";
import { shouldGroupMessages } from "../src/lib/chatMessageGrouping.ts";

const reservation: Reservation = {
  id: 21, version: 1, mine: false, status: "pending",
  author: { user_id: 23, name: "Ada", chat_bubble_style: "liquid-glass" },
  visibility: "reveal", content: "sealed text", scheduled_at: 1000,
};

test("sealed previews keep the sender and theme without disclosing content or advancing read state", () => {
  const bubble = previewBubble(reservation, "sealed");
  assert.equal(bubble.text, "sealed");
  assert.equal(bubble.chatBubbleStyle, "liquid-glass");
  assert.equal(bubble.userId, 23);
  assert.equal(latestReceiptTarget([bubble]), null);
  assert.equal(latestReceiptTarget([{ id: 99, from: "other" }, bubble]), 99);
  const live = { ...bubble, id: 99, scheduledPreview: undefined };
  assert.equal(shouldGroupMessages(bubble, live), false);
  assert.equal(shouldGroupMessages(live, bubble), false);
  assert.equal(shouldGroupMessages({ ...live, id: 100 }, live), true);
});

test("only sender and public previews show the original body", () => {
  const mine = previewBubble({ ...reservation, mine: true }, "sealed");
  assert.equal(mine.from, "self");
  assert.equal(mine.text, reservation.content);
  assert.equal(previewBubble({ ...reservation, visibility: "visible" }, "sealed").text, reservation.content);
  assert.equal(previewBubble({ ...reservation, visibility: "private" }, "sealed").text, "sealed");
});

test("media reservations use the original attachment and never expose it behind a seal", () => {
  for (const [type, kind] of [[1, "image"], [2, "file"], [4, "video"], [5, "audio"], [6, "location"], [9, "sticker"]] as const) {
    const item = { ...reservation, type, content: null, payload: { kind, uri: "/asset", thumbnail_uri: "/thumb" } };
    const sealed = previewBubble(item, "sealed");
    assert.equal(sealed.kind, "text");
    assert.equal(sealed.payload, undefined);
    assert.equal(sealed.type, 0);
    const shown = previewBubble({ ...item, visibility: "visible" }, "sealed");
    assert.equal(shown.kind, kind);
    assert.equal(shown.payload, item.payload);
    assert.equal(previewBubble({ ...item, mine: true }, "sealed").kind, kind);
    assert.equal(latestReceiptTarget([shown]), null);
  }
});

test("only the finalized resource reference leaves the composer", () => {
  const body = reservationInput({ type: 4, resource_id: 6, file: new File(["bytes"], "secret.mp4"),
    kind: "video", label: "private", thumbnail: "blob:local" }, "token");
  assert.deepEqual(JSON.parse(JSON.stringify(body)), { type: 4, resource_id: 6, request_id: "token" });
});

test("cached previews are scoped and expire when due, and peer media must be revalidated", () => {
  const storage = new Map<string, string>();
  const previous = globalThis.window;
  Object.assign(globalThis, {window:{localStorage:{getItem:(key:string)=>storage.get(key),
    setItem:(key:string,value:string)=>storage.set(key,value), removeItem:(key:string)=>storage.delete(key)}}});
  try {
    const peer = { ...reservation, visibility: "visible" as const, content: "peer data" };
    const mine = { ...reservation, mine: true, type: 4, payload: { kind: "video" as const, uri: "/video" }};
    const report: ScheduleReport = {now: 990, items: [mine, peer], hidden: false,
      quota: {vip:true, remaining:9, limit:10, latest:2000, max_length:512, year:2026}};
    cacheSchedule("1:23", 7, report);
    assert.equal(cachedSchedule("1:23", 7)?.items[0]?.payload?.uri, "/video");
    assert.equal([...storage.values()].join("").includes("peer data"), false);
    assert.equal(cachedSchedule("1:24", 7), undefined);
    assert.equal(cachedSchedule("2:23", 7), undefined);
    assert.equal(cachedSchedule("1:23", 8), undefined);
    assert.deepEqual(cachedSchedule("1:23", 7, Date.now()+11000)?.items, []);
    cacheSchedule("1:23", 7, null);
    assert.equal(storage.size, 0);
  } finally { Object.assign(globalThis, {window:previous}); }
});

test("local date choices cross midnight and preserve the device time zone", () => {
  const end = new Date(2026, 11, 31, 23, 59, 59).getTime() / 1000;
  assert.equal(localMinute(tomorrowAt(end)), "2027-01-01T00:00");
  assert.equal(localMinute(tomorrowAt(end, 9)), "2027-01-01T09:00");
  assert.equal(scheduledSeconds(localMinute(tomorrowAt(end))), end + 1);
  assert.ok(Number.isNaN(scheduledSeconds("2027-02-29T09:00")));
  assert.ok(Number.isNaN(scheduledSeconds("")));
});
