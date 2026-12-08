import assert from "node:assert/strict";
import test from "node:test";
import { invitationDateRange, invitationDayLabel } from "../src/lib/invitationDate.ts";

const relative = (key: string, weekday?: string) => weekday ? `${key} ${weekday}` : key;

test("today, tomorrow and the rest of the local week use relative labels", () => {
  const now = "2026-12-08";
  assert.equal(invitationDayLabel(now, "zh-CN", now, relative), "today");
  assert.equal(invitationDayLabel("2026-12-09", "zh-CN", now, relative), "tomorrow");
  assert.equal(invitationDayLabel("2026-12-11", "zh-CN", now, relative), "thisWeek 周五");
  assert.equal(invitationDayLabel("2026-12-14", "zh-CN", now, relative), "2026年12月14日");
});

test("an overnight appointment shows both days in the invitation time zone", () => {
  const now = new Date("2026-12-08T17:00Z");
  const range = invitationDateRange({ start: "2026-12-09T15:00Z", end: "2026-12-09T17:00Z" }, "zh-CN", "Asia/Shanghai", relative, now);
  assert.equal(range, "today · 23:00 – tomorrow · 01:00");
});

test("all-day invitations display their inclusive calendar dates", () => {
  const now = new Date("2026-12-08T09:00Z");
  assert.equal(invitationDateRange({ start: "2026-12-08", end: "2026-12-10", all_day: true }, "en", "Asia/Shanghai", relative, now),
    "today – tomorrow");
});
