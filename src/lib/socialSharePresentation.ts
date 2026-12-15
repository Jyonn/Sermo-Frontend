import type {LinkPreviewDTO} from '../types';

const socialDomains = new Map<string, 'douyin' | 'xiaohongshu'>([
  ['douyin.com', 'douyin'], ['www.douyin.com', 'douyin'], ['v.douyin.com', 'douyin'],
  ['iesdouyin.com', 'douyin'], ['www.iesdouyin.com', 'douyin'],
  ['xiaohongshu.com', 'xiaohongshu'], ['www.xiaohongshu.com', 'xiaohongshu'],
  ['xhslink.com', 'xiaohongshu'], ['www.xhslink.com', 'xiaohongshu'],
  ['xhslink.cn', 'xiaohongshu'], ['www.xhslink.cn', 'xiaohongshu'],
]);
const socialProviders = new Set(['douyin_video', 'douyin_gallery', 'xiaohongshu_video', 'xiaohongshu_gallery']);

export function socialSharePlatform(url: URL) {
  return socialDomains.get(url.hostname);
}

export function isSocialUrl(url: string) {
  try {return Boolean(socialSharePlatform(new URL(url)));} catch {return false;}
}

export function socialShareTitle(preview?: LinkPreviewDTO | null) {
  const data = preview?.provider_data;
  return preview?.title?.trim() || (data && 'title' in data && typeof data.title === 'string' ? data.title.trim() : '');
}

export function hasSocialShareMetadata(preview?: LinkPreviewDTO | null): preview is LinkPreviewDTO {
  if (preview?.status !== 'ready') return false;
  const provider = preview.provider_data?.provider;
  return (isSocialUrl(preview.url ?? '') || (typeof provider === 'string' && socialProviders.has(provider))) &&
    Boolean(socialShareTitle(preview) || preview.description || preview.image_url ||
      (provider && socialProviders.has(String(provider))));
}

type SocialState = NonNullable<LinkPreviewDTO['parse_state']>;

export function socialState(preview: LinkPreviewDTO | null, playable: boolean, busy = false, now = Date.now()): SocialState {
  const cached = hasSocialShareMetadata(preview);
  if (busy || preview?.parsing || preview?.status === 'pending' ||
      preview?.parse_state === 'parsing' || preview?.parse_state === 'refreshing') {
    return cached ? 'refreshing' : 'parsing';
  }
  if (!cached) return 'unparsed';
  if (!playable || preview.requires_parse || preview.parse_state === 'expired' ||
      (preview.media_expires_at && preview.media_expires_at * 1000 <= now)) return 'expired';
  return 'ready';
}

/** Never replace newer media with an old timeline snapshot or a late poll. */
export function newestSocialPreview(current: LinkPreviewDTO | null, next?: LinkPreviewDTO | null) {
  if (!next) return current;
  if (!current) return next;
  if (Number(current.parse_revision || 0) > Number(next.parse_revision || 0)) return current;
  if (current.status === 'ready' && next.status !== 'ready') {
    return {...current, parsing: next.parsing, parse_revision: next.parse_revision,
      parse_state: next.parsing ? 'refreshing' as const : 'expired' as const,
      requires_parse: true, parse_error: next.parse_error};
  }
  return next;
}

function comparableTitle(text: string) {
  return text.normalize('NFKC').replace(/\s+/gu, '').replace(/[。.!?]+$/u, '').toLowerCase();
}

export function isRepeatedShareText(text: string, title: string) {
  const comparable = comparableTitle(title);
  return Boolean(comparable && comparable === comparableTitle(text));
}

export function socialShareCaption(text: string, preview?: LinkPreviewDTO | null) {
  if (!hasSocialShareMetadata(preview)) return text;
  const data = preview.provider_data;
  const canonical = data && 'canonical_url' in data ? data.canonical_url : undefined;
  const trimmed = text.trim();
  const reference = [preview.url, canonical].find(value => typeof value === 'string' && value && trimmed.endsWith(value));
  const withoutLink = typeof reference === 'string' ? trimmed.slice(0, -reference.length).trim() : trimmed;
  if (reference && !withoutLink) return '';
  return isRepeatedShareText(withoutLink, socialShareTitle(preview)) ? '' : text;
}
