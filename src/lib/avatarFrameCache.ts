import type { AvatarFrameStyle } from '../types';
import {rememberPublicBirthday} from './publicBirthday.ts';

// v1 mixed send-time snapshots with current profile settings.
const KEY = 'sermo:user-avatar-frames:v2';
const MAX_ENTRIES = 1200;
const MAX_AGE = 30 * 24 * 60 * 60 * 1000;
const styles = new Set<AvatarFrameStyle>(['none','orbit','aurora','polaroid','papercut','mechanical','niko-run','fufu-wave','spider-web','explorer-conan']);
type Entry = { frame: AvatarFrameStyle; at: number; revision?: number };
let issued = 0;
let entries: Map<number, Entry> | undefined;
const listeners = new Set<() => void>();
let pending = false;

function read() {
  if (entries) return entries;
  entries = new Map();
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(KEY) || '[]');
    if (Array.isArray(stored)) for (const item of stored.slice(-MAX_ENTRIES)) {
      if (!Array.isArray(item) || item.length !== 2) continue;
      const [id, value] = item;
      if (Number.isSafeInteger(id) && id > 0 && value && styles.has(value.frame) && Number.isFinite(value.at) && value.at <= Date.now() && Date.now() - value.at < MAX_AGE) {
        entries.set(id, { frame: value.frame, at: value.at });
      }
    }
  } catch { /* Storage may be unavailable or contain an older invalid value. */ }
  return entries;
}

export function cachedAvatarFrame(userId?: number): AvatarFrameStyle | undefined {
  if (!userId) return undefined;
  const entry = read().get(userId);
  return entry && Date.now() - entry.at < MAX_AGE ? entry.frame : undefined;
}

// A different device may have changed the frame since our last visit.
// Only use disk as an offline fallback until this page has seen a live profile.
export function currentAvatarFrame(userId?: number): AvatarFrameStyle | undefined {
  if (!userId) return undefined;
  const entry = read().get(userId);
  if (entry?.revision) return entry.frame;
  return globalThis.navigator?.onLine === false ? cachedAvatarFrame(userId) : undefined;
}

export const subscribeAvatarFrames = (listener: () => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};

export function beginAvatarFrameUpdate() {
  const revision = ++issued;
  return <T>(payload: T) => rememberAvatarFrames(payload, revision);
}

export function rememberAvatarFrames<T>(payload: T, revision = ++issued): T {
  const cache = read();
  let changed = false;
  let touched = false;
  const visit = (value: unknown, historical = false) => {
    if (!value || typeof value !== 'object') return;
    if (Array.isArray(value)) { value.forEach(item => visit(item, historical)); return; }
    const row = value as Record<string, unknown>;
    // Packed records have no parent context. Observe them after decoding.
    if (row.format === 'compact-v1') return;
    rememberPublicBirthday(row);
    // Message._dictify_user overlays the sender's appearance at send time.
    // Preserve it for transcripts, never promote it to a current profile.
    const snapshot = historical || ('message_id' in row && 'user' in row)
      || ('sent_at' in row && 'author' in row);
    const id = row.user_id;
    const frame = row.avatar_frame_style as AvatarFrameStyle;
    if (!snapshot && typeof id === 'number' && Number.isSafeInteger(id) && id > 0 && styles.has(frame)
      && (cache.get(id)?.revision ?? 0) <= revision) {
      const previous = cache.get(id);
      changed ||= !previous?.revision || previous.frame !== frame;
      cache.delete(id);
      cache.set(id, { frame, at: Date.now(), revision });
      touched = true;
    }
    for (const [key, child] of Object.entries(row)) visit(child, snapshot || key === 'last_message');
  };
  visit(payload);
  // Bound long-running sessions without evicting members of the same large roster.
  while (touched && cache.size > MAX_ENTRIES) {
    const oldest = cache.keys().next().value!;
    if (cache.get(oldest)?.revision === revision) break;
    cache.delete(oldest);
    changed = true;
  }
  if (touched && !pending) {
    pending = true;
    queueMicrotask(() => {
      pending = false;
      try {
        const recent = [...cache].slice(-MAX_ENTRIES).map(([id, { frame, at }]) => [id, { frame, at }]);
        localStorage.setItem(KEY, JSON.stringify(recent));
      } catch { /* Best effort. */ }
    });
  }
  if (changed) listeners.forEach(listener => listener());
  return payload;
}
