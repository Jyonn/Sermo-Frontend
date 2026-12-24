import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";
import vm from "node:vm";

test("managed letter audio follows the CDN redirect and is cached by its immutable API URL", async () => {
  const origin = "https://sermo.jyonn.space";
  const url = "https://api.sermo.jyonn.space/resources/assets/813/display/" + "a".repeat(64);
  const stored = new Map<string, Response>();
  const calls: RequestInit[] = [];
  const worker = vm.createContext({
    self: {location: {origin}, addEventListener() {}},
    URL, Request, Response, Headers, AbortController,
    caches: {open: async () => ({
      match: async (key: Request) => stored.get(key.url)?.clone(),
      put: async (key: Request, value: Response) => stored.set(key.url, value),
      keys: async () => [...stored.keys()],
    })},
    fetch: async (_: string, options: RequestInit) => {
      calls.push(options);
      const response = new Response("fixture", {headers: {"Content-Type": "audio/mpeg", "Content-Length": "7"}});
      response.clone = () => Object.defineProperties(Response.prototype.clone.call(response), {
        redirected: {value: true}, url: {value: "https://res.6-79.cn/test.mp3"},
      });
      return response;
    },
  });
  vm.runInContext(readFileSync(new URL("../public/sw.js", import.meta.url), "utf8"), worker);
  assert.equal(worker.activityMediaKind(new URL(url + "?playback=1")), null);
  const load = async (src: string) => {
    const result = await worker.serveActivityMedia(new Request(src), worker.activityMediaKind(new URL(src)));
    await result.maintenance;
    return result.response.text();
  };
  assert.equal(await load(url), "fixture");
  assert.equal(await load(url), "fixture");
  assert.equal(calls.length, 1);
  assert.equal(calls[0].redirect, "follow");
  assert.equal(calls[0].credentials, "omit");
  assert.equal(calls[0].cache, "default");
  assert.deepEqual([...stored.keys()], [url]);
  await load(origin + "/activity/year-end-letter/post-26.webp");
  assert.equal(calls[1].redirect, "error");
});
