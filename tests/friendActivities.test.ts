import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

const source = readFileSync(new URL('../src/lib/friendActivities.ts', import.meta.url), 'utf8');
const js = ts.transpileModule(source, {compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022}}).outputText;
const flush = () => new Promise(resolve => setImmediate(resolve));

function setup() {
  const hooks: Record<string, Function> = {};
  const cleanups: Function[] = [];
  const reports: any[][] = [];
  const pending: AbortSignal[] = [];
  const account = {scope: '1:2', loaded: true, preferences: {} as Record<string, unknown>};
  const imports: Record<string, unknown> = {
    react: {
      useRef: (current: unknown) => ({current}),
      useState: () => [undefined, () => {}],
      useEffect: (fn: Function) => { const cleanup = fn(); if (cleanup) cleanups.push(cleanup); },
    },
    './interfacePreferences': {useInterfacePreferences: () => account},
    './pageActivity': {usePageActive: () => true},
    './api': {api: {
      setListening: async (...args: any[]) => reports.push(args),
      friendActivities: async (_id: number, _scope: string, signal: AbortSignal) => { pending.push(signal); return {}; },
    }},
  };
  vm.runInNewContext(js, {exports: hooks, require: (id: string) => imports[id], AbortController,
    crypto: {randomUUID: () => 'device'}, window: {setInterval() {}, clearInterval() {}, setTimeout() {}, clearTimeout() {}}});
  return {hooks, cleanups, account, reports, pending};
}

test('a profile and responsive headers share one poll, released with the final viewer', async () => {
  const {hooks, cleanups, account, pending} = setup();
  hooks.useFriendActivities(4);
  hooks.useFriendActivities(4);
  account.scope = '1:3';
  hooks.useFriendActivities(4);
  await flush();
  assert.equal(pending.length, 2);
  cleanups[0]();
  assert.equal(pending[0].aborted, false);
  cleanups[1]();
  assert.equal(pending[0].aborted, true);
  assert.equal(pending[1].aborted, false);
  cleanups[2]();
});

test('padded artwork paths survive and credentials are omitted', async () => {
  const {hooks, reports} = setup();
  const cover = 'https://p1.music.126.net/token==/cover.jpg';
  const share_url = 'https://y.music.163.com/m/song?id=42';
  hooks.useListeningPresence({provider:'netease_music', title:'Fixture', artists:['A'], song_id:42,
    cover_url: cover + '?param=100y100&token=secret', audio_url: 'blob:private', share_url});
  await flush();
  assert.equal(reports[0][2].cover_url, cover);
  assert.equal(reports[0][2].share_url, share_url);
  assert.equal('audio_url' in reports[0][2], false);
});

test('listening shares metadata only while enabled, and sends a matching stop', async () => {
  const {hooks, account, reports, cleanups} = setup();
  const song = {provider:'qq_music', title:'Fixture', artists:['Artist'], song_id:'abcd', audio_url:'private', lyrics:{}, cover_url:'private'};
  account.loaded = false;
  hooks.useListeningPresence(song);
  account.loaded = true;
  account.preferences = {show_music_status: false};
  hooks.useListeningPresence(song);
  account.preferences = {presence_mode: 'invisible'};
  hooks.useListeningPresence(song);
  account.preferences = {};
  hooks.useListeningPresence(null);
  hooks.useListeningPresence(song);
  assert.equal(cleanups.length, 1);
  cleanups[0]();
  await flush();
  assert.equal(reports.length, 2);
  assert.equal(reports[0][2].title, 'Fixture');
  for (const key of ['lyrics', 'audio_url', 'cover_url']) assert.equal(key in reports[0][2], false);
  assert.deepEqual(reports[1], ['1:2', 'device', null]);
});
