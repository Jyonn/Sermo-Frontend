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

// The fifth mix was analysed offline with the same Apple-like DSP used for live
// playback (48 kHz mono, 1,600 samples per step). iOS can display these eight
// bands without captureStream, another decoder or rerouting the music.
const spectrumUrl = new URL("./letter-2026-v5.bin", import.meta.url);
const framesPerSecond = 30;
const bandCount = 8;
let pendingSpectrum: Promise<Uint8Array> | undefined;

export function loadLetterSpectrum() {
  return pendingSpectrum ??= fetch(spectrumUrl, {cache: "force-cache"})
    .then(async response => {
      if (!response.ok) throw new Error("letter_spectrum_unavailable");
      const frames = new Uint8Array(await response.arrayBuffer());
      if (frames.length !== 4441 * bandCount) throw new Error("letter_spectrum_invalid");
      return frames;
    }).catch(error => {
      pendingSpectrum = undefined;
      throw error;
    });
}

export function readLetterSpectrum(frames: Uint8Array, seconds: number, levels: number[]) {
  const last = frames.length / bandCount - 1;
  const position = Math.max(0, Math.min(seconds * framesPerSecond, last));
  const first = Math.floor(position);
  const next = Math.min(first + 1, last);
  for (let i = 0; i < bandCount; i++) {
    const start = frames[first * bandCount + i];
    const end = frames[next * bandCount + i];
    levels[i] = (start + (end - start) * (position - first)) / 255;
  }
}
