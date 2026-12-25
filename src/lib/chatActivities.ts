import type {ChatDTO, FriendActivities} from '../types';

// Listening and playing are short-lived. Keep them out of persisted chat snapshots.
const empty: FriendActivities = {};
const listeners = new Set<() => void>();
let scope = '';
let snapshot = new Map<number | 'self', FriendActivities>();
let issued = 0;
let applied = 0;
let expiry: number | undefined;

export function subscribeChatActivities(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function chatActivities(account: string | null, peer: number | 'self') {
  return account === scope ? snapshot.get(peer) : undefined;
}

export function beginChatActivities(spaceId: number, userId: number) {
  const account = `${spaceId}:${userId}`;
  const sequence = ++issued;
  return (rows: ChatDTO[], own?: FriendActivities) => {
    if (sequence <= applied) return;
    applied = sequence;
    const next = new Map<number | 'self', FriendActivities>();
    if (own) next.set('self', own);
    for (const row of rows) {
      if (row.group || (row.purpose && row.purpose !== 'normal')) continue;
      const peer = row.members.find(member => member.user_id !== userId)?.user_id;
      if (peer == null) continue;
      const previous = chatActivities(account, peer);
      const value = row.activities ?? empty;
      next.set(peer, previous && JSON.stringify(previous) === JSON.stringify(value) ? previous : value);
    }
    scope = account;
    snapshot = next;
    if (typeof window !== 'undefined') {
      window.clearTimeout(expiry);
      expiry = window.setTimeout(() => {
        snapshot.clear();
        listeners.forEach(notify => notify());
      }, 55_000);
    }
    listeners.forEach(notify => notify());
  };
}
