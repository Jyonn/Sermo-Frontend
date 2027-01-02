import assert from "node:assert/strict";
import test from "node:test";
import { canonicalMenuPath, selectMenuPanel } from "../src/lib/menuDrawers.ts";

test("old sibling URLs start at the final menu root and keep its real children", () => {
  assert.deepEqual(canonicalMenuPath(["personalization", "general"]), ["general"]);
  assert.deepEqual(canonicalMenuPath(["general", "basic-info"]), ["basic-info"]);
  assert.deepEqual(canonicalMenuPath(["general", "account-preferences", "basic-info"]), ["account-preferences", "basic-info"]);
  const medals = ["personalization", "chat-page", "record-medals", "user-profile-12"];
  assert.deepEqual(canonicalMenuPath(medals), medals);
});

test("menu selections replace siblings and discard previous subpages without overstepping a deep link", () => {
  const events = new EventTarget();
  const location = new URL("https://example.org/wzry/app/menu?keep=1");
  const base: { url: string; state: { idx: number; sermoMenuDepth?: number } } = { url: location.href, state: { idx: 3 } };
  const entries = [base];
  const history = {
    get state() { return entries.at(-1)!.state; },
    replaceState(state: typeof base.state, _: string, url: URL) {
      entries[entries.length - 1] = { state, url: url.href };
      location.href = url.href;
    },
    pushState(state: typeof base.state, _: string, url: URL) {
      entries.push({ state, url: url.href });
      location.href = url.href;
    },
    go(delta: number) {
      assert.ok(entries.length + delta > 0);
      entries.splice(delta);
      location.href = entries.at(-1)!.url;
      events.dispatchEvent(new Event("popstate"));
    },
  };
  Object.assign(globalThis, { window: Object.assign(events, { history, location }), PopStateEvent: Event });
  try {
    selectMenuPanel("personalization");
    selectMenuPanel("general");
    selectMenuPanel("general");
    assert.equal(entries.length, 2);
    assert.equal(location.search, "?keep=1&panel=general");
    history.pushState({ ...history.state, sermoMenuDepth: 2 }, "", new URL("?panel=general/about", location));
    selectMenuPanel("account-preferences");
    assert.equal(entries.length, 2);
    assert.equal(location.search, "?keep=1&panel=account-preferences");
    history.go(-1);
    assert.equal(location.href, base.url);
    history.replaceState(base.state, "", new URL("?panel=personalization/chat-page&section=bubbles", location));
    selectMenuPanel("general");
    assert.equal(entries.length, 1);
    assert.equal(location.search, "?panel=general");
  } finally {
    Reflect.deleteProperty(globalThis, "window");
    Reflect.deleteProperty(globalThis, "PopStateEvent");
  }
});
