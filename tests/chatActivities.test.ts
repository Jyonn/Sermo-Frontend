import assert from 'node:assert/strict';
import test from 'node:test';
import {beginChatActivities, chatActivities, subscribeChatActivities} from '../src/lib/chatActivities.ts';
import type {ChatDTO} from '../src/types.ts';

const direct = {members: [{user_id: 1}, {user_id: 2}], group: false,
  activities: {game: {key: 'mahjong', title: '麻将', title_en: 'Mahjong'},
    music: {provider: 'netease_music', title: 'Test', artists: ['Artist'], url: 'https://music.163.com/#/song?id=1'}}} as ChatDTO;

test('account activity is independent of thread membership and clears when leaving a room', () => {
  beginChatActivities(5, 1)([], direct.activities);
  assert.equal(chatActivities('5:1', 'self')?.game?.key, 'mahjong');
  assert.equal(chatActivities('5:2', 'self'), undefined);
  beginChatActivities(5, 1)([]);
  assert.equal(chatActivities('5:1', 'self'), undefined);
});

test('direct activity updates stay in scope, clear on omission and ignore out-of-order replies', () => {
  let updates = 0;
  const stop = subscribeChatActivities(() => updates++);
  const stale = beginChatActivities(4, 1);
  beginChatActivities(4, 1)([direct]);
  assert.deepEqual(chatActivities('4:1', 2), direct.activities);
  assert.equal(chatActivities('5:1', 2), undefined);
  assert.equal(chatActivities('4:3', 2), undefined);
  beginChatActivities(4, 1)([{...direct, activities: undefined}]);
  stale([direct]);
  assert.deepEqual(chatActivities('4:1', 2), {});
  assert.equal(updates, 2);
  stop();
  beginChatActivities(4, 1)([{...direct, group: true}, {...direct, purpose: 'submission'}, {...direct, purpose: 'research'}]);
  assert.equal(chatActivities('4:1', 2), undefined);
  assert.equal(updates, 2);
});
