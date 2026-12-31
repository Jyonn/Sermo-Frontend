import assert from "node:assert/strict";
import test from "node:test";
import { growthEventTitle, signedGrowthPoints } from "../src/lib/growthPoints.ts";

test("growth ledger displays gains, losses and refunds without double signs", () => {
  assert.equal(signedGrowthPoints(10), "+10");
  assert.equal(signedGrowthPoints(-10), "-10");
  assert.equal(signedGrowthPoints(0), "0");
});

test("founder rewards show the localized medal year and preserve other events", () => {
  const t = (key: string, options: { year: number }) => `${key} ${options.year}`;
  assert.equal(growthEventTitle({key: "achievement:founder_medal:2026", title: "medal"}, t), "profile.founderMedal 2026");
  assert.equal(growthEventTitle({key: "vip:permanent", title: "VIP"}, t), "VIP");
});
