import test from 'node:test';
import assert from 'node:assert/strict';

test('frame settings survive reload, isolate users, and accept removal without depending on avatar URLs', async () => {
  const storage = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
  }});
  const cache = await import('../src/lib/avatarFrameCache.ts');
  let notifications = 0;
  const unsubscribe = cache.subscribeAvatarFrames(() => { notifications++; });
  const users = [{ user_id: 1, avatar_uri: 'shared.png', avatar_frame_style: 'explorer-conan' }, { user_id: 2, avatar_uri: 'shared.png', avatar_frame_style: 'spider-web' }];
  assert.equal(cache.rememberAvatarFrames({ members: users }).members, users);
  assert.equal(cache.cachedAvatarFrame(1), 'explorer-conan');
  assert.equal(cache.cachedAvatarFrame(2), 'spider-web');
  cache.rememberAvatarFrames({ user_id: 1, avatar_uri: 'replacement.png' });
  assert.equal(cache.cachedAvatarFrame(1), 'explorer-conan');
  cache.rememberAvatarFrames({ user_id: 1, avatar_frame_style: 'none' });
  assert.equal(cache.cachedAvatarFrame(1), 'none');
  assert.equal(notifications, 2);
  await Promise.resolve();
  const reloaded = await import('../src/lib/avatarFrameCache.ts?reload');
  assert.equal(reloaded.cachedAvatarFrame(1), 'none');
  assert.equal(reloaded.cachedAvatarFrame(2), 'spider-web');
  // These retired singer frames are no longer valid profile settings.
  for (const [index, style] of ['joker-xue', 'khalil-fong', 'gem', 'eason-chan'].entries()) {
    reloaded.rememberAvatarFrames({ user_id: 20 + index, avatar_frame_style: style });
  }
  await Promise.resolve();
  const singerFrames = await import('../src/lib/avatarFrameCache.ts?singer-frames');
  for (const id of [20, 21, 22, 23]) assert.equal(singerFrames.cachedAvatarFrame(id), undefined);
  unsubscribe();
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw new Error('Storage blocked'); } });
  const blocked = await import('../src/lib/avatarFrameCache.ts?blocked');
  assert.doesNotThrow(() => blocked.rememberAvatarFrames({ user_id: 3, avatar_frame_style: 'orbit' }));
  await Promise.resolve();
  assert.equal(blocked.cachedAvatarFrame(3), 'orbit');
});

test('reload waits for current profiles and ignores historical frames regardless of arrival order', async (t) => {
  const storage = new Map([['sermo:user-avatar-frames:v1', JSON.stringify([[7, {frame:'mechanical', at:Date.now()}]])]]);
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
  }});
  const previous = await import('../src/lib/avatarFrameCache.ts?previous');
  assert.equal(previous.cachedAvatarFrame(7), undefined);
  const old = { user_id: 7, avatar_frame_style: 'orbit' };
  previous.rememberAvatarFrames([old, { ...old, user_id: 8 }]);
  await Promise.resolve();
  const cache = await import('../src/lib/avatarFrameCache.ts?refresh');
  const seen: Array<string | undefined> = [cache.currentAvatarFrame(7)];
  t.after(cache.subscribeAvatarFrames(() => seen.push(cache.currentAvatarFrame(7))));
  const message = { message_id: 4, user: old, payload: { author: old } };
  cache.rememberAvatarFrames([message]);
  const current = { user_id: 7, avatar_frame_style: 'polaroid' };
  cache.rememberAvatarFrames([{ members: [current], last_message: message }]);
  cache.rememberAvatarFrames({ items: [{ author: old, sent_at: 123 }] });
  cache.rememberAvatarFrames({ pinned: [{ message }] });
  assert.deepEqual(seen, [undefined, 'polaroid']);
  assert.equal(message.user.avatar_frame_style, 'orbit');
  // A frame identical to the persisted value still needs to notify the live avatar.
  cache.rememberAvatarFrames({ user_id: 8, avatar_frame_style: 'orbit' });
  assert.equal(cache.currentAvatarFrame(8), 'orbit');
  assert.equal(seen.length, 3);
  await Promise.resolve();
  const reloaded = await import('../src/lib/avatarFrameCache.ts?offline');
  assert.equal(reloaded.cachedAvatarFrame(7), 'polaroid');
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { onLine: false } });
  t.after(() => {
    if (descriptor) Object.defineProperty(globalThis, 'navigator', descriptor);
    else Reflect.deleteProperty(globalThis, 'navigator');
  });
  assert.equal(reloaded.currentAvatarFrame(7), 'polaroid');
});

test('a late profile response cannot undo a newer change or removal', async () => {
  const cache = await import('../src/lib/avatarFrameCache.ts?race');
  const late = cache.beginAvatarFrameUpdate();
  const current = cache.beginAvatarFrameUpdate();
  current([{user_id: 1, avatar_frame_style: 'aurora'}, {user_id: 2, avatar_frame_style: 'none'}]);
  late([1, 2, 3].map(user_id => ({ user_id, avatar_frame_style: 'orbit' })));
  assert.equal(cache.currentAvatarFrame(1), 'aurora');
  assert.equal(cache.currentAvatarFrame(2), 'none');
  assert.equal(cache.currentAvatarFrame(3), 'orbit');
});
