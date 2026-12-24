import {useCallback, useEffect, useState, type RefObject} from "react";
import {loadLetterSpectrum, readLetterSpectrum} from "../lib/letterSoundtrack";
import {AudioSpectrum, PlaybackSpectrum} from "./AudioSpectrum";

export function LetterSpectrum({audio, active}: {
  audio?: RefObject<HTMLAudioElement>;
  active: boolean;
}) {
  const [frames, setFrames] = useState<Uint8Array | null>();
  useEffect(() => {
    let disposed = false;
    loadLetterSpectrum().then(data => {
      if (!disposed) setFrames(data);
    }).catch(() => {
      if (!disposed) setFrames(null);
    });
    return () => { disposed = true; };
  }, []);
  const sample = useCallback((levels: number[]) => {
    const media = audio?.current;
    if (frames && media && !media.paused && !media.ended) {
      readLetterSpectrum(frames, media.currentTime, levels);
    } else levels.fill(0);
  }, [frames, audio]);

  if (frames === null) return <PlaybackSpectrum audio={audio} active={active} />;
  return <AudioSpectrum analyser={null} active={active && !!frames} bands={8} sample={sample} />;
}
