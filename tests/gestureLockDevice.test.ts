import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";
import ts from "typescript";

const code = ts.transpileModule(readFileSync(new URL("../src/lib/gestureLock.ts", import.meta.url), "utf8"), {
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
  const window = Object.assign(new EventTarget(), { localStorage: makeStorage(), sessionStorage: makeStorage() });
  const exports = {};
  runInNewContext(code, { exports, window, CustomEvent, crypto, TextEncoder, Uint8Array, Date, Array });
  return { window, ...(exports as typeof import("../src/lib/gestureLock.ts")) };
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
