import assert from "node:assert/strict";
import test from "node:test";
import { citySearchArea, locateNearby, locationFix, type LocationFix } from "../src/lib/nearbyLocation.ts";
import atlas from "../src/lib/placeSearchCities.json" with { type: "json" };

test("legacy nearby lookup only uses an unambiguous named city, never a guessed current position", () => {
  const area = citySearchArea("杭州东站", atlas.cities);
  assert.deepEqual(area, { latitude: 30.29, longitude: 120.16, radius: 50000, keyword: "杭州东站" });
  assert.equal(citySearchArea("杭州市", atlas.cities)?.keyword, "");
  assert.equal(citySearchArea("东站", atlas.cities), null);
  assert.equal(citySearchArea("上海", atlas.cities)?.keyword, "");
});

const position = (accuracy: number, age = 0) => ({
  timestamp: Date.now() - age, coords: { latitude: 30.25, longitude: 120.15, accuracy },
} as GeolocationPosition);

function picker() {
  const requests: Array<Parameters<Geolocation["getCurrentPosition"]>> = [];
  const results: (LocationFix | null)[] = [];
  const controller = new AbortController();
  locateNearby({ getCurrentPosition: (...args) => { requests.push(args); } }, controller.signal, fix => results.push(fix));
  return { requests, results, controller };
}

test("coarse fixes expand search within server limits, exact fixes keep 5 km", () => {
  assert.equal(locationFix(position(20), false)?.kind, "current");
  assert.equal(locationFix(position(20), false)?.radius, 5000);
  assert.equal(locationFix(position(800), false)?.kind, "approximate");
  assert.equal(locationFix(position(7200), false)?.radius, 8000);
  assert.equal(locationFix(position(80000), false)?.radius, 50000);
  assert.equal(locationFix(position(20, 120000), true)?.kind, "recent");
  assert.equal(locationFix(position(20, 601000), true), null);
});

test("unavailable and timed out fixes retry without high accuracy, ignoring late GPS", () => {
  for (const code of [2, 3]) {
    const { requests, results } = picker();
    assert.equal(requests[0][2]?.enableHighAccuracy, true);
    requests[0][1]?.({ code } as GeolocationPositionError);
    assert.equal(requests[1][2]?.enableHighAccuracy, false);
    requests[0][0](position(30));
    requests[1][0](position(25));
    assert.deepEqual(results.map(fix => fix?.kind), ["approximate"]);
  }
});

test("no provider, denied permission and double failures allow manual lookup without repeated prompts", () => {
  const done: unknown[] = [];
  locateNearby(undefined, new AbortController().signal, value => done.push(value));
  assert.deepEqual(done, [null]);
  for (const code of [1, 2]) {
    const { requests, results } = picker();
    requests[0][1]?.({ code } as GeolocationPositionError);
    assert.equal(requests.length, code === 1 ? 1 : 2);
    requests[1]?.[1]?.({ code } as GeolocationPositionError);
    assert.deepEqual(results, [null]);
  }
});

test("closing the picker cancels callbacks even when the provider never responds", t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const { requests, results, controller } = picker();
  t.mock.timers.tick(5600);
  assert.equal(requests.length, 2);
  controller.abort();
  requests[1][0](position(500));
  t.mock.timers.tick(8000);
  assert.deepEqual(results, []);
});
