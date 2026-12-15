import test from 'node:test';
import assert from 'node:assert/strict';
import {originalAccess, playbackSession, videoQualityRequest, type ChatVideoQuality, type PlaybackSession} from '../src/lib/chatVideoQuality.ts';

test('Square attachments and chat messages resolve in separate namespaces', () => {
  assert.deepEqual(videoQualityRequest(17), {path: '/messages/video-quality', query: {message_id: 17}});
  assert.deepEqual(videoQualityRequest('square:17'), {path: '/square/videos/17/quality', query: undefined});
});

const info: ChatVideoQuality = {
  standard: 'ready', standard_p: 720, standard_size: 100, original_size: 500,
  original_available: true, original_expires_at: null,
  quota: {remaining: 1, used: 6, limit: 7, reset_at: 0},
};

test('the last view can be switched back to without a new charge', () => {
  assert.equal(originalAccess(info, false), 'remaining');
  const empty = {...info, quota: {...info.quota, remaining: 0}};
  assert.equal(originalAccess(empty, true), 'unlocked');
  assert.equal(originalAccess(empty, false), 'exhausted');
  assert.equal(originalAccess({...empty, original_available: false}, true), 'expired');
  assert.equal(originalAccess({...info, quota: {...info.quota, limit: null, remaining: null}}, false), 'unlimited');
});

test('only the same account, video and gallery reuse a playback session', () => {
  const sessions = new Map<string, PlaybackSession>();
  const first = playbackSession(sessions, '1:2:3', 0);
  assert.equal(playbackSession(sessions, '1:2:3', 500), first);
  first.until = 10;
  assert.equal(playbackSession(sessions, '1:2:3', 9999), first);
  for (const key of ['1:2:4', '1:5:3', '2:2:3']) assert.notEqual(playbackSession(sessions, key).id, first.id);
  assert.notEqual(playbackSession(new Map(), '1:2:3').id, first.id);
  assert.notEqual(playbackSession(sessions, '1:2:3', 10000).id, first.id);
});
