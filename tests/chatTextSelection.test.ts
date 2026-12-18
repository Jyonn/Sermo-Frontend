import test from "node:test";
import assert from "node:assert/strict";
import { nearestBoundary, textUnits } from "../src/lib/chatTextSelection.ts";

const sample = '发👋🏽言\n片段';
const glyphs = [
  {left:0,right:10,top:0,bottom:16,start:0,end:1},
  {left:10,right:30,top:0,bottom:16,start:1,end:5},
  {left:30,right:40,top:0,bottom:16,start:5,end:6},
  {left:0,right:10,top:20,bottom:36,start:7,end:8},
  {left:10,right:20,top:20,bottom:36,start:8,end:9},
];

test("selection preserves joined emoji, combining marks and line breaks", () => {
  assert.deepEqual(textUnits("👋🏽家👨‍👩‍👦é"), ["👋🏽", "家", "👨‍👩‍👦", "é"]);
  const start = nearestBoundary(glyphs, 12, 10, 'start', Infinity);
  const end = nearestBoundary(glyphs, 11, 25, 'end', start);
  assert.equal(sample.slice(start, end), '👋🏽言\n片');
});
test("handles clamp at the opposite end and respect line edges", () => {
  assert.equal(nearestBoundary(glyphs, 300, 30, 'start', 5), 1);
  assert.equal(nearestBoundary(glyphs, -12, 8, 'end', 1), 5);
  assert.equal(nearestBoundary(glyphs, 500, 12, 'end', 0), 6);
  assert.equal(nearestBoundary(glyphs, -30, 24, 'start', 9), 7);
});
