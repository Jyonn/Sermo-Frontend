import { strict as assert } from "node:assert";
import test from "node:test";
import { pagoraOriginalUrl, pagoraShareReference } from "../src/lib/pagoraShare.ts";

const main = "https://pagora.jyonn.space";
const mirror = "https://pagora.6-79.cn";
const book = "c4fa217a-f4b1-4b5e-a749-8473b2fe7c43";
const share = "ab351744-6620-425f-bbac-8168e4ac1645";

test("Pagora book and excerpt links preserve their destination and share their preview across sites", () => {
  for (const [kind, query] of [["book", `book=${book}`], ["book", `book=${book}&share=${share}`], ["excerpt", `excerpt=${share}`]]) {
    const reference = pagoraShareReference(`${mirror}/?${query}&source=reader`);
    assert.deepEqual(reference, { kind, url: `${mirror}/?${query}`, previewUrl: `${main}/?${query}` });
    assert.equal(reference?.previewUrl, pagoraShareReference(`${main}/?${query}`)?.previewUrl);
  }
  assert.equal(pagoraShareReference(`${mirror}/?book=${book}&excerpt=${share.toUpperCase()}`)?.kind, "excerpt");
});

test("non-Pagora lookalike origins and malformed references remain regular links", () => {
  for (const value of [`${mirror}.example/?book=${book}`, `${mirror}:8443/?book=${book}`,
    `${mirror}/read/?book=${book}`, `http://pagora.6-79.cn/?book=${book}`,
    `https://user@pagora.6-79.cn/?book=${book}`, `${mirror}/?book=${book}&share=`]) {
    assert.equal(pagoraShareReference(value), null, value);
  }
});

test("the excerpt original follows the share's site and retains its reading position", () => {
  const original = `/read/${book}/?c=3&at=128`;
  assert.equal(pagoraOriginalUrl(main + original, `${mirror}/?excerpt=${share}`), mirror + original);
  assert.equal(pagoraOriginalUrl(main + original, `${main}/?excerpt=${share}`), main + original);
  assert.equal(pagoraOriginalUrl("https://unrelated.example" + original, `${mirror}/?excerpt=${share}`), "");
  assert.equal(pagoraOriginalUrl(undefined, `${mirror}/?excerpt=${share}`), "");
});
