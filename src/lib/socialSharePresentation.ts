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
    Boolean(socialShareTitle(preview) || preview.description || preview.image_url);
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
