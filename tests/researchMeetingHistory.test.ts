import { test } from "node:test";
import assert from "node:assert/strict";
import { meetingHistory } from "../src/lib/researchMeetingHistory.ts";

test("meeting history keeps active meetings above future ones and unresolved sends out of history", () => {
  const meeting = (day: number, invitation = "invited") => ({
    start: new Date(day * 86400000).toISOString(), end: new Date((day + 1) * 86400000).toISOString(),
    title: "Reading group " + day, location: "南楼", invitation_id: invitation, members: [2, 3],
  });
  const people = [{ id: 2, name: "许言" }, { id: 3, name: "李老师" }];
  const rows = [meeting(4), meeting(1), meeting(3), meeting(2), meeting(1, "")];
  const result = meetingHistory(rows, people, "", 3 * 86400000);
  assert.deepEqual(result.ongoing, [rows[2], rows[0]]);
  assert.deepEqual(result.past, [rows[3], rows[1]]);
  assert.deepEqual(result.unresolved, [rows[4]]);
  assert.deepEqual(meetingHistory(rows, people, "李  南楼 reading 2", 3 * 86400000).past, [rows[3]]);
  assert.equal(meetingHistory(rows, people, "李  北楼", 3 * 86400000).ongoing.length, 0);
});
