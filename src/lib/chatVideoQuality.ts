// A post attachment and a chat message can have the same numeric id.
export type VideoQualityTarget = number | `square:${number}`;

export function videoQualityRequest(target: VideoQualityTarget) {
  return typeof target === 'number'
    ? {path: '/messages/video-quality', query: {message_id: target}}
    : {path: `/square/videos/${target.slice('square:'.length)}/quality`, query: undefined};
}

export interface OriginalVideoQuota {
  limit: number | null;
  used: number;
  remaining: number | null;
  reset_at: number;
}

export interface ChatVideoQuality {
  standard: 'ready' | 'processing' | 'failed';
  standard_p: number | null;
  standard_size: number | null;
  original_size: number | null;
  original_available: boolean;
  original_expires_at: number | null;
  quota: OriginalVideoQuota;
}

export interface OriginalVideoResponse extends ChatVideoQuality {
  original_url?: string;
  valid_until?: number;
  session_expired?: boolean;
}

export interface PlaybackSession {
  id: string;
  url?: string;
  until?: number;
}

// Kept only for the lifetime of one gallery. Network retries and switching
// back from standard share a grant, even after swiping to a different slide.
export function playbackSession(sessions: Map<string, PlaybackSession>, key: string, now = Date.now()) {
  const existing = sessions.get(key);
  if (existing && (!existing.until || existing.until * 1000 > now)) return existing;
  const session: PlaybackSession = {id: crypto.randomUUID()};
  sessions.set(key, session);
  return session;
}

export function originalAccess(info: ChatVideoQuality, hasGrant: boolean, now = Date.now()) {
  if (!info.original_available || (info.original_expires_at !== null && info.original_expires_at * 1000 <= now)) return 'expired';
  if (info.quota.limit === null) return 'unlimited';
  if (hasGrant) return 'unlocked';
  return info.quota.remaining === 0 ? 'exhausted' : 'remaining';
}

export function videoQualityOptions(info: ChatVideoQuality, hasGrant: boolean, now = Date.now()) {
  const access = originalAccess(info, hasGrant, now);
  const options: ('standard' | 'original')[] = [];
  if (info.standard === 'ready') options.push('standard');
  // An exhausted allowance affects selection, not which renditions exist.
  if (access !== 'expired') options.push('original');
  return {options, access} as const;
}
