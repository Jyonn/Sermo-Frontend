export const TEXT_URL_RE = /https?:\/\/[^\s<>"'，。！？、；：）】》]+/gi;
const LINK_TRAILING_PUNCTUATION = ".,;:!?)]}，。！？、；：）】》";
const escapedPunctuation = LINK_TRAILING_PUNCTUATION.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const urlEndPunctuation = new RegExp(`[${escapedPunctuation}]+$`);
const onlyPunctuation = new RegExp(`^[${escapedPunctuation}\\s]+$`);

export function normalizeMessageUrl(url: string) {
  return url.replace(urlEndPunctuation, "");
}

export function hasMeaningfulTextOutsidePreviewUrl(text: string, url: string) {
  return text.replace(url, "").trim().replace(onlyPunctuation, "").length > 0;
}

export function extractFirstMessageUrl(text: string) {
  const match = text.matchAll(TEXT_URL_RE).next().value;
  return match ? normalizeMessageUrl(match[0]) : null;
}
