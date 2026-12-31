import assert from "node:assert/strict";
import test from "node:test";
import { localMinute, previewBubble, scheduledSeconds, tomorrowAt, type Reservation } from "../src/lib/scheduledChat.ts";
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

test("local date choices cross midnight and preserve the device time zone", () => {
  const end = new Date(2026, 11, 31, 23, 59, 59).getTime() / 1000;
  assert.equal(localMinute(tomorrowAt(end)), "2027-01-01T00:00");
  assert.equal(localMinute(tomorrowAt(end, 9)), "2027-01-01T09:00");
  assert.equal(scheduledSeconds(localMinute(tomorrowAt(end))), end + 1);
  assert.ok(Number.isNaN(scheduledSeconds("2027-02-29T09:00")));
  assert.ok(Number.isNaN(scheduledSeconds("")));
});
