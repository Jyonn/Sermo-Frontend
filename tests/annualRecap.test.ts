import assert from "node:assert/strict";
import test from "node:test";
import { lastRecapDay, recapCalendarDay, recapCounts, recapMonth, RECAP_TIME_ZONE } from "../src/lib/annualRecap.ts";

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
