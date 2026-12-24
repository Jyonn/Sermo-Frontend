import {useEffect, useRef, useState} from "react";
import {activityAsset} from "./activityAsset";
import {claimMediaPlayback, releaseMediaPlayback} from "./mediaPlaybackFocus";

const track = activityAsset("/activity/year-end-letter/letter-2026.mp3");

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

export function useLetterSoundtrack(file: Blob | undefined) {
  const audio = useRef<HTMLAudioElement | null>(null);
  const [enabled, setEnabled] = useState(true);
  const [blocked, setBlocked] = useState(false);

  function play() {
    const media = audio.current;
    if (!media) return;
    setEnabled(true);
    setBlocked(false);
    if (media.ended) media.currentTime = 0;
    void media.play().catch(error => {
      if (audio.current !== media || error.name === "AbortError") return;
      setEnabled(false);
      setBlocked(true);
    });
  }

  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    const media = new Audio();
    audio.current = media;
    let resume = false;
    media.onplaying = () => claimMediaPlayback(media);
    media.onpause = () => {
      releaseMediaPlayback(media);
      if (!resume && media.currentTime > 0 && media.paused) setEnabled(false);
    };
    media.loop = true;
    media.preload = "auto";
    media.src = url;
    const visibility = () => {
      if (document.hidden) {
        resume = !media.paused;
        media.pause();
      } else if (resume) {
        resume = false;
        play();
      }
    };
    document.addEventListener("visibilitychange", visibility);
    return () => {
      document.removeEventListener("visibilitychange", visibility);
      audio.current = null;
      media.onplaying = media.onpause = null;
      media.pause();
      releaseMediaPlayback(media);
      media.removeAttribute("src");
      media.load();
      URL.revokeObjectURL(url);
    };
  }, [file]);

  return {
    enabled, blocked,
    start() { if (enabled) play(); },
    takePosition() {
      audio.current?.pause();
      return audio.current?.currentTime ?? 0;
    },
    rewind() {
      if (audio.current?.ended) setEnabled(true);
      audio.current?.pause();
      if (audio.current) audio.current.currentTime = 0;
    },
    toggle() {
      if (enabled) {
        setEnabled(false);
        audio.current?.pause();
      } else play();
    },
  };
}
