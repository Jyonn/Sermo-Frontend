import assert from "node:assert/strict";
import test from "node:test";
import { isMagicChatTimestamp, magicChatDateLabel, magicChatTimestampLabel } from "../src/lib/chatDateMagic.ts";

const window = {
  date: "2026-12-31",
  starts_at: Date.parse("2026-12-31T00:00:00+08:00") / 1000,
  ends_at: Date.parse("2027-01-01T00:00:00+08:00") / 1000,
};

test("only the granted day is projected, including at the year boundary", () => {
  assert.equal(isMagicChatTimestamp(window, window.starts_at - 1), false);
  assert.equal(isMagicChatTimestamp(window, window.starts_at), true);
  assert.equal(isMagicChatTimestamp(window, window.ends_at - 1), true);
  assert.equal(isMagicChatTimestamp(window, window.ends_at), false);
  assert.equal(magicChatDateLabel(window, window.starts_at, "zh-CN"), "1月1日");
  assert.equal(magicChatDateLabel(window, window.ends_at, "en-US"), undefined);
  assert.equal(magicChatDateLabel(null, window.starts_at, "en-US"), undefined);
});

test("the magic date preserves the original displayed time of day", () => {
  const timestamp = window.starts_at + 37_380;
  const time = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit" }).format(timestamp * 1000);
  assert.equal(magicChatTimestampLabel(window, timestamp, "en-GB"), `1 Jan · ${time}`);
});
