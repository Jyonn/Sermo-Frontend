import {activityAsset} from "./activityAsset.ts";
import type {SupportedLanguage} from "./i18n";

const track = activityAsset("/activity/year-end-letter/letter-2026-v5.mp3");
export const letterSongId = "letter-2026-v5";

export function letterCover(language: SupportedLanguage, size: 160 | 720 = 160) {
  return activityAsset(`/activity/year-end-letter/winter-${language}-${size}.webp`);
}

// Fetch the entire immutable resource, including on iOS where preload="auto"
// alone can defer downloading until the user taps the envelope.
export async function loadSoundtrack(signal: AbortSignal) {
  const controller = new AbortController();
  const abort = () => controller.abort();
  const timeout = window.setTimeout(abort, 24000);
  signal.addEventListener("abort", abort, {once:true});
  if (signal.aborted) abort();
  try {
    const response = await fetch(track, {signal: controller.signal, cache: "force-cache", credentials: "omit"});
    if (!response.ok) throw new Error("letter_audio_unavailable");
    const file = await response.blob();
    if (!file.size || !file.type.startsWith("audio/")) throw new Error("letter_audio_invalid");
    return file;
  } finally {
    clearTimeout(timeout);
    signal.removeEventListener("abort", abort);
  }
}
