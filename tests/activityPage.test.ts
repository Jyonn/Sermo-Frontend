import assert from "node:assert/strict";
import test from "node:test";
import { activityPage, versionActivityImage } from "../src/lib/activityPage.ts";

test("a configured activity accepts only supported blocks and actions", () => {
  const page = activityPage({ schema: 1, revision: "1f93f1e8cf7b30b9", sections: [
    { kind: "text", body: "A new activity", script: "discard" },
    { kind: "image", url: "javascript:alert(1)" },
    { kind: "progress", metric: "personal" },
    { kind: "iframe", url: "https://example.test" },
  ], actions: ["contribute", "claim_points", "contribute", "https://example.test"] });
  assert.deepEqual(page?.sections, [{ kind: "text", body: "A new activity" }, { kind: "progress", metric: "personal" }]);
  assert.deepEqual(page?.actions, ["contribute", "claim_points"]);
  assert.equal(activityPage({ ...page, schema: 2 }), undefined);
});

test("a revised activity changes the URL of its locally hosted artwork", () => {
  const file = "/activity/demo/art.webp?language=zh";
  assert.notEqual(versionActivityImage(file, "1111111111111111"), versionActivityImage(file, "2222222222222222"));
  assert.equal(versionActivityImage("https://example.test/cover.webp", "1111111111111111"), "https://example.test/cover.webp");
});
