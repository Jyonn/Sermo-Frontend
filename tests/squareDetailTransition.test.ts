import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const square = readFileSync(new URL("../src/pages/SquarePage.tsx", import.meta.url), "utf8");
const reader = readFileSync(new URL("../src/components/SquarePostReader.tsx", import.meta.url), "utf8");
test("opening a post preserves the feed anchor and selected media in one navigation", () => {
  const open = square.slice(square.indexOf("const openStatement ="), square.indexOf("const openStatementDrawer"));
  assert.match(open, /getBoundingClientRect/);
  assert.match(open, /mediaIndex: index \?\? mediaIndices.current.get/);
  assert.doesNotMatch(open, /setTimeout|requestAnimationFrame|scrollTo\(/);
});
test("feed stays mounted, and the companion does not repeat media or replace the player", () => {
  assert.match(square, /cardRef=\{inDetail \? undefined/);
  assert.match(square, /renderFeedStatement\(activeCommentStatement, true, false, hasStage, onComment\)/);
  assert.match(square, /!hasStage && visuals.length/);
  assert.match(square, /!hasStage && statement.external_media/);
  assert.match(reader, /<MediaLightbox items=\{items\}/);
  assert.match(reader, /focused, toggle: \(\) => setFocused\(!focused\)/);
  assert.equal(reader.match(/<MediaLightbox /g)?.length, 1);
});
test("detail media loads eagerly and cached video covers are checked before paint", () => {
  assert.match(square, /<SquareFeedMedia[^>]*eager=\{detail\}/);
  const rail = readFileSync(new URL("../src/components/SquareFeedMedia.tsx", import.meta.url), "utf8");
  assert.match(rail, /const loadImmediately = eager && index === 0/);
  assert.match(rail, /loading=\{loadImmediately \? "eager" : "lazy"\}/);
  assert.match(rail, /eager=\{loadImmediately\}/);
  const video = readFileSync(new URL("../src/components/StatementVideoThumbnail.tsx", import.meta.url), "utf8");
  assert.match(video, /useLayoutEffect\(\(\) =>/);
  assert.match(video, /imageRef.current\?\.complete && imageRef.current.naturalWidth > 0/);
});
