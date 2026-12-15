import { useEffect, useRef, useState } from "react";
import { useI18n } from "../lib/language";
import type { SquareStatementMediaDTO } from "../types";
import { usePlaybackWait } from "./MediaWaitFeedback";
import {claimMediaPlayback, releaseMediaPlayback} from "../lib/mediaPlaybackFocus";
import {FeedExpandButton, FeedPlaybackPosition, SquareFeedAttachment, useFeedExpansion} from "./SquareFeedAttachment";

type AudioProps = {
  audio: SquareStatementMediaDTO;
  preload?: "none" | "metadata";
  feedLayout?: boolean;
};

export function SquareStatementAudio({feedLayout = false, ...props}: AudioProps) {
  return <SquareFeedAttachment className="square-statement-audio" enabled={feedLayout}>
    <VoicePlayback {...props}/>
  </SquareFeedAttachment>;
}

function VoicePlayback({ audio, preload = "metadata" }: AudioProps) {
  const { t } = useI18n();
  const feed = useFeedExpansion();
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(audio.duration_seconds || 0);
  const audioWait = usePlaybackWait();
  const audioRef = useRef<HTMLAudioElement>(null);
  useEffect(() => {
    const node = audioRef.current;
    return () => { if (node) releaseMediaPlayback(node); };
  }, []);

  return <>
    <button onClick={(event) => {
      event.stopPropagation();
      const player = audioRef.current;
      if (!player) return;
      if (player.paused) {
        feed?.setExpanded(true);
        if (audioWait.phase === "error") player.load();
        audioWait.start();
        void player.play().catch(error => { if (error?.name !== 'AbortError') audioWait.fail(); });
      } else player.pause();
    }} type="button" aria-label={audioWait.phase === "error" ? t("common.retry") : audioWait.visible ? t("media.buffering") : playing ? t("media.pause") : t("media.play")}>
      {audioWait.visible && audioWait.phase !== "error" ? <span className="media-wait-spinner" aria-hidden="true" /> : <span className="material-symbols-outlined">{playing ? "pause" : "play_arrow"}</span>}
    </button>
    <div className="square-audio-wave" aria-hidden="true">{Array.from({ length: 18 }, (_, index) => <i key={index} />)}</div>
    <small>{audioWait.phase === "error" ? t("common.retry") : audio.duration_seconds ? `${audio.duration_seconds}s` : t("square.voice")}</small>
    {feed && <>
      <FeedExpandButton kind="player"/>
      <FeedPlaybackPosition duration={duration} time={time} error={audioWait.phase === 'error'}
        onSeek={value => {if (audioRef.current) audioRef.current.currentTime = value;}}/>
    </>}
    <audio hidden onPlay={event => claimMediaPlayback(event.currentTarget)}
      onTimeUpdate={event => setTime(event.currentTarget.currentTime)}
      onDurationChange={event => {if (Number.isFinite(event.currentTarget.duration)) setDuration(event.currentTarget.duration);}}
      onEnded={() => { setPlaying(false); audioWait.ready(); setTime(0); feed?.setExpanded(false); }} onError={audioWait.fail}
      onPause={() => { setPlaying(false); audioWait.stop(); }} onPlaying={() => { setPlaying(true); audioWait.ready(); }}
      onStalled={audioWait.waiting} onWaiting={audioWait.waiting} preload={preload} ref={audioRef} src={audio.uri} />
  </>;
}
