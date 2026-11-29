import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path: string) => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('external share offers available clipboard links after choosing external share', () => {
  const source = read('src/pages/SquarePage.tsx');
  const selection = source.slice(source.indexOf('const chooseCreationKind'), source.indexOf('const continueToVerification'));
  assert.match(selection, /kind === "external"[\s\S]*navigator\.clipboard\?\.readText/);
  assert.match(selection, /extractFirstMessageUrl\(candidate\)/);
  assert.match(source, /beforeInput=\{externalClipboardText &&/);
  assert.doesNotMatch(source, /description=\{t\("square\.externalMediaDescription"\)\}/);
  assert.match(source, /open=\{externalMediaDialogOpen\}/);
});

test('clipboard suggestion has a localized action label', () => {
  assert.equal(JSON.parse(read('src/locales/zh-CN/translation.json'))['square.useClipboardShare'], '使用剪贴板内容');
  assert.equal(JSON.parse(read('src/locales/en/translation.json'))['square.useClipboardShare'], 'Use clipboard content');
});
