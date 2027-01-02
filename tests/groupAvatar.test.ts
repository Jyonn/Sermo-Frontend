import test from "node:test";
import assert from "node:assert/strict";
import { groupBubbleLayout, groupPortraits } from "../src/lib/groupAvatar.ts";

test("bubbles keep the studio centers, radii and overlap order at every group size", () => {
  const expected = [
    [[45, 45, 42]],
    [[32, 67, 31], [68, 33, 30]],
    [[30, 52, 29], [71, 27, 26], [72, 74, 24]],
    [[30, 68, 29], [71, 30, 27], [23, 22, 21], [78, 79, 20]],
  ];
  for (const count of [1, 2, 3, 4, 9, 100]) {
    const layout = groupBubbleLayout(count);
    assert.deepEqual(layout.map(({ left, top, width, zIndex }, index) => {
      assert.equal(zIndex, layout.length - index);
      const r = parseFloat(width) / 2;
      return [parseFloat(left) + r, parseFloat(top) + r, r];
    }), expected[Math.min(count, 4) - 1]);
  }
});

test("missing members fall back to a portrait and large groups keep the first four valid members", () => {
  assert.deepEqual(groupPortraits(null), []);
  assert.deepEqual(groupBubbleLayout(0), []);
  const first = { name: "苏", cacheKey: "avatar-1" };
  assert.deepEqual(groupPortraits([{ name: "  " }, first]), [first]);
  const members = [first, ...["B", "C", "D", "E"].map(name => ({ name }))];
  assert.deepEqual(groupPortraits(members), members.slice(0, 4));
});
