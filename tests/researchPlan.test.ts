import { test } from "node:test";
import assert from "node:assert/strict";
import { monthGrid, monthStart, planEntries } from "../src/lib/researchPlan.ts";
import type { ResearchProject } from "../src/lib/research.ts";

test("project month starts Monday and spans leap and year boundaries", () => {
  assert.equal(monthStart("2026-12-31", 1), "2027-01-01");
  assert.equal(monthStart("2027-01-01", -1), "2026-12-01");
  const feb = monthGrid("2024-02-15");
  assert.equal(feb[0], "2024-01-29");
  assert.ok(feb.includes("2024-02-29"));
  assert.equal(feb.at(-1), "2024-03-03");
  for (let m = 0; m < 72; m++) {
    const start = monthStart("2024-01-01", m);
    const days = monthGrid(start);
    assert.equal(days.length % 7, 0);
    assert.equal(new Set(days).size, days.length);
    assert.ok(days.includes(start));
  }
});

test("project agenda keeps shared milestones, open starts and one-day tasks exactly once", () => {
  const date = "2026-12-14";
  const data = {tasks: [
    {id: "a", status: "active", start: date, end: date, assignees: [5]},
    {id: "b", status: "active", start: date, end: null, assignees: [6]},
    {id: "c", status: "archived", start: date, end: date, assignees: [5]},
    {id: "d", status: "active", start: date, end: "2026-12-17", assignees: [6]},
  ], workflow: {milestones: [{date, id: "flag"}]}} as unknown as ResearchProject;
  assert.deepEqual(planEntries(data, 5).map(row => row.type), ["flag", "due"]);
  assert.deepEqual(planEntries(data).map(row => row.type), ["flag", "due", "start", "start", "due"]);
  assert.deepEqual(planEntries(data, 7).map(row => row.type), ["flag"]);
});
