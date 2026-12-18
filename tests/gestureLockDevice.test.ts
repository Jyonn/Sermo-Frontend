import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";
import ts from "typescript";

const code = ts.transpileModule(readFileSync(new URL("../src/lib/gestureLock.ts", import.meta.url), "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS },
}).outputText;

const activity = ts.transpileModule(readFileSync(new URL("../src/lib/pageActivity.ts", import.meta.url), "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS },
}).outputText;

function browserProfile() {
  const makeStorage = () => {
    const entries = new Map<string, string>();
    return {
      getItem: (key: string) => entries.get(key) ?? null,
      setItem: (key: string, value: string) => entries.set(key, value),
      removeItem: (key: string) => entries.delete(key),
    };
  };
  let now = 1_000;
  let timerId = 0;
  const timers = new Map<number, { deadline: number; run: () => void }>();
  const document = Object.assign(new EventTarget(), { visibilityState: "visible" });
  const window = Object.assign(new EventTarget(), {
    localStorage: makeStorage(), sessionStorage: makeStorage(),
    setTimeout(run: () => void, delay: number) {
      timers.set(++timerId, { deadline: now + delay, run });
      return timerId;
    },
    clearTimeout(id: number) { timers.delete(id); },
  });
  const page = {};
  runInNewContext(activity, { exports: page, document, require: () => ({}) });
  const exports = {};
  runInNewContext(code, {
    exports, window, CustomEvent, crypto, TextEncoder, Uint8Array, Date: { now: () => now }, Array,
    require: (name: string) => { assert.equal(name, "./pageActivity"); return page; },
  });
  function visible(show: boolean) {
    document.visibilityState = show ? "visible" : "hidden";
    document.dispatchEvent(new Event("visibilitychange"));
  }
  function advance(ms: number, frozen = false) {
    now += ms;
    if (!frozen) for (const timer of [...timers.values()]) if (timer.deadline <= now) timer.run();
  }
  return { window, visible, advance, timers, ...(exports as typeof import("../src/lib/gestureLock.ts")) };
}

const account = "3:7";
const otherAccount = "3:8";
const legacy = { enabled: true, pattern_hash: "hash", salt: "salt", lock_after_minutes: 5 };

test("profiles and accounts keep their own timeout after the legacy setting is imported", () => {
  const laptop = browserProfile();
  const phone = browserProfile();
  laptop.initializeDeviceGestureLockAfterMinutes(account, legacy);
  phone.initializeDeviceGestureLockAfterMinutes(account, legacy);
  assert.equal(laptop.getGestureLockAfterMinutes(account, legacy), 5);
  assert.equal(phone.getGestureLockAfterMinutes(account, legacy), 5);

  assert.equal(laptop.setDeviceGestureLockAfterMinutes(account, 20), true);
  laptop.initializeDeviceGestureLockAfterMinutes(account, { ...legacy, lock_after_minutes: 2 });
  phone.initializeDeviceGestureLockAfterMinutes(account, { ...legacy, lock_after_minutes: 2 });
  assert.equal(laptop.getGestureLockAfterMinutes(account, legacy), 20);
  assert.equal(phone.getGestureLockAfterMinutes(account, legacy), 5);
  assert.equal(laptop.getGestureLockAfterMinutes(otherAccount, legacy), 5);
});

test("local changes notify only the matching account and reuse the account's gesture", async () => {
  const device = browserProfile();
  let updates = 0;
  const unsubscribe = device.subscribeDeviceGestureLockAfterMinutes(account, () => updates++);
  device.setDeviceGestureLockAfterMinutes(otherAccount, 10);
  assert.equal(updates, 0);
  device.setDeviceGestureLockAfterMinutes(account, 8);
  assert.equal(updates, 1);
  unsubscribe();
  const payload = await device.buildGestureLockPayload("0-1-2-5");
  assert.deepEqual(Object.keys(payload).sort(), ["enabled", "pattern_hash", "salt"]);
  assert.equal(await browserProfile().verifyGesturePattern({ ...legacy, ...payload, enabled: true }, "0-1-2-5"), true);
});

test("unlock stays in the current session and a locked session cannot reuse a stale unlock", () => {
  const phone = browserProfile();
  const laptop = browserProfile();
  phone.markGestureUnlocked(account);
  assert.equal(phone.isGestureUnlocked(account), true);
  assert.equal(laptop.isGestureUnlocked(account), false);
  phone.markGestureLocked(account);
  assert.equal(phone.isGestureUnlocked(account), false);
  phone.window.sessionStorage.setItem(`sermo:gesture-unlocked:v1:${account}`, "1");
  assert.equal(phone.isGestureUnlocked(account), false);
  phone.markGestureUnlocked(account);
  assert.equal(phone.isGestureUnlocked(account), true);
});

test("visible reading never locks and short absences do not add up", () => {
  const app = browserProfile();
  app.markGestureUnlocked(account);
  const stop = app.watchGestureAutoLock(account, 1, () => app.markGestureLocked(account));
  app.advance(3_600_000);
  assert.equal(app.timers.size, 0);
  for (let i = 0; i < 3; i++) {
    app.visible(false);
    app.advance(59_999);
    app.visible(true);
    app.advance(60_000);
    assert.equal(app.isGestureUnlocked(account), true);
  }
  app.visible(false);
  app.advance(40_000);
  app.visible(false);
  app.advance(20_000);
  assert.equal(app.isGestureLocked(account), true);
  stop();
});

test("returning after timer suspension checks the deadline before clearing it", () => {
  const app = browserProfile();
  app.markGestureUnlocked(account);
  const stop = app.watchGestureAutoLock(account, 2, () => app.markGestureLocked(account));
  app.visible(false);
  app.advance(120_000, true);
  app.visible(true);
  assert.equal(app.isGestureLocked(account), true);
  assert.equal(app.timers.size, 0);
  stop();
  app.markGestureUnlocked(account);
  app.visible(false);
  app.advance(200_000);
  assert.equal(app.isGestureUnlocked(account), true);
});

test("a changed timeout and a remount keep the start of the same hidden interval", () => {
  const app = browserProfile();
  app.markGestureUnlocked(account);
  app.visible(false);
  const lock = () => app.markGestureLocked(account);
  const stop = app.watchGestureAutoLock(account, 3, lock);
  app.advance(70_000);
  stop();
  assert.equal(app.timers.size, 0);
  const stopAgain = app.watchGestureAutoLock(account, 1, lock);
  assert.equal(app.isGestureLocked(account), true);
  stopAgain();
  app.markGestureUnlocked(account);
  const finish = app.watchGestureAutoLock(account, 1, lock);
  app.visible(true);
  assert.equal(app.isGestureUnlocked(account), true);
  finish();
});
