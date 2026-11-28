export const AUDIO_SPECTRUM_WINDOW_SIZE = 2048;

type CapturableAudio = HTMLAudioElement & {
  captureStream?: () => MediaStream;
  mozCaptureStream?: () => MediaStream;
};

/** Reads a separate capture track. The media element retains its native output path. */
export function tapPlaybackSpectrum(
  media: HTMLAudioElement,
  onAnalyser: (analyser: AnalyserNode | null) => void,
) {
  const audio = media as CapturableAudio;
  const capture = audio.captureStream ?? audio.mozCaptureStream;
  if (!capture || typeof AudioContext === "undefined") return;

  let stream: MediaStream;
  try {
    stream = capture.call(audio);
  } catch {
    return;
  }

  let context: AudioContext | undefined;
  let source: MediaStreamAudioSourceNode | undefined;
  let analyser: AnalyserNode | undefined;
  let silent: GainNode | undefined;
  let currentTrack: MediaStreamTrack | undefined;

  const connectTrack = () => {
    const track = stream.getAudioTracks().find((candidate) => candidate.readyState === "live");
    if (track === currentTrack) return;
    currentTrack = track;
    source?.disconnect();
    source = undefined;
    onAnalyser(null);
    if (!track) return;
    try {
      if (!context) {
        context = new AudioContext();
        analyser = context.createAnalyser();
        analyser.fftSize = AUDIO_SPECTRUM_WINDOW_SIZE;
        silent = context.createGain();
        silent.gain.value = 0;
        analyser.connect(silent).connect(context.destination);
      }
      if (!analyser) return;
      source = context.createMediaStreamSource(new MediaStream([track]));
      source.connect(analyser);
      onAnalyser(analyser);
      void context.resume().catch(() => undefined);
    } catch {
      // Some media origins allow playback without allowing PCM capture.
      onAnalyser(null);
    }
  };

  stream.addEventListener("addtrack", connectTrack);
  stream.addEventListener("removetrack", connectTrack);
  connectTrack();
  return () => {
    stream.removeEventListener("addtrack", connectTrack);
    stream.removeEventListener("removetrack", connectTrack);
    source?.disconnect();
    analyser?.disconnect();
    silent?.disconnect();
    stream.getTracks().forEach((track) => track.stop());
    void context?.close().catch(() => undefined);
  };
}
