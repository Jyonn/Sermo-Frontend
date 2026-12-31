import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useBodyScrollLock } from "../lib/bodyLock";
import { useI18n } from "../lib/language";
import { claimMediaPlayback, releaseMediaPlayback } from "../lib/mediaPlaybackFocus";
import { useModalFocus } from "../lib/modalFocus";
import { films, playbackFile, type FilmLayout } from "../lib/newYearFilm";
import "./NewYearFilm.css";

type Props = {
  layout: FilmLayout;
  active: boolean;
  onEnter: () => void;
  onLater: () => void;
};

type State = "waiting" | "playing" | "paused" | "failed" | "finished";

async function play(video: HTMLVideoElement, automatic: boolean) {
  try {
    await video.play();
  } catch (error) {
    if (!(error instanceof DOMException) || error.name !== "NotAllowedError" || video.muted || !automatic) throw error;
    // Mobile Safari normally requires a gesture for sound, and Low Power Mode may block even muted autoplay.
    video.muted = true;
    await video.play();
  }
}

export function NewYearFilmPlayer({ layout, active, onEnter, onLater }: Props) {
  const { t } = useI18n();
  const root = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const enter = useRef<HTMLButtonElement>(null);
  const [state, setState] = useState<State>("waiting");
  const [src, setSrc] = useState("");
  const [muted, setMuted] = useState(false);
  const [retry, setRetry] = useState(0);
  const finished = state === "finished";
  const failed = state === "failed";
  const paused = state === "paused";
  useBodyScrollLock(true);
  useModalFocus(root, true, onLater, { autoFocus: false });

  useEffect(() => {
    root.current?.focus({ preventScroll: true });
    let disposed = false;
    let blobUrl: string | undefined;
    void playbackFile(layout).then(file => {
      if (disposed) return;
      if (file) blobUrl = URL.createObjectURL(file);
      setSrc(blobUrl ?? films[layout].url);
    });
    return () => {
      disposed = true;
      if (blobUrl) URL.revokeObjectURL(blobUrl);
    };
  }, [layout]);

  useEffect(() => {
    const player = video.current;
    if (!player || (!src && !retry) || finished || failed || !active || paused) return;
    let disposed = false;
    void play(player, true).catch(error => {
      if (disposed || error?.name === "AbortError") return;
      setState(error?.name === "NotAllowedError" ? "paused" : "failed");
    });
    return () => {
      disposed = true;
      player.pause();
      releaseMediaPlayback(player);
    };
  }, [active, src, paused, failed, finished, retry]);

  useEffect(() => {
    if (finished) enter.current?.focus({ preventScroll: true });
    if (state !== "waiting" || !active) return;
    const timeout = window.setTimeout(() => setState("failed"), 18_000);
    return () => window.clearTimeout(timeout);
  }, [state, active]);

  function togglePlayback() {
    const player = video.current;
    if (!player || (!src && !retry)) return;
    if (!player.paused) {
      player.pause();
      setState("paused");
    } else {
      void play(player, false).catch(() => setState("failed"));
    }
  }

  const soundLabel = t(muted ? "mediaDrawer.unmute" : "mediaDrawer.mute");
  return createPortal(
    <div ref={root} data-overlay-layer className="new-year-film" data-state={state} data-layout={layout}
      role="dialog" aria-modal="true" aria-label={t("newYearFilm.title")} tabIndex={-1}>
      <div className="new-year-film-stage">
        <video ref={video} key={retry} src={retry ? films[layout].url : src || undefined}
          playsInline disablePictureInPicture preload="auto" controls={false}
          onVolumeChange={event => setMuted(event.currentTarget.muted)}
          onPlaying={event => {
            claimMediaPlayback(event.currentTarget);
            setState("playing");
          }}
          onWaiting={() => { if (!finished && !paused && !failed) setState("waiting"); }}
          onPause={event => {
            if (!event.currentTarget.ended && document.visibilityState === "visible") {
              setState(previous => previous === "playing" ? "paused" : previous);
            }
          }}
          onError={() => setState("failed")}
          onEnded={() => setState("finished")} />
      </div>
      {finished ? (
        <button className="new-year-film-action" type="button" ref={enter} onClick={onEnter}>
          {t("newYearFilm.enter")}<span className="material-symbols-outlined" aria-hidden="true">arrow_forward</span>
        </button>
      ) : <>
        {failed ? (
          <div className="new-year-film-error">
            <span role="alert">{t("newYearFilm.error")}</span>
            <button type="button" className="new-year-film-action" onClick={() => {
              setRetry(n => n + 1);
              setState("waiting");
              setMuted(false);
            }}>{t("common.retry")}</button>
          </div>
        ) : <>
          <button type="button" className="new-year-film-toggle" onClick={togglePlayback}
            aria-label={t(paused ? "media.play" : "media.pause")}>
            {paused && <span className="material-symbols-outlined" aria-hidden="true">play_arrow</span>}
            {state === "waiting" && <span className="new-year-film-loader" aria-hidden="true" />}
          </button>
          <button type="button" className="new-year-film-tool" aria-label={soundLabel} onClick={() => {
            if (video.current) video.current.muted = !video.current.muted;
          }}>
            <span className="material-symbols-outlined" aria-hidden="true">{muted ? "volume_off" : "volume_up"}</span>
            {muted && <span>{soundLabel}</span>}
          </button>
        </>}
        <button type="button" className="new-year-film-tool is-close" onClick={onLater} aria-label={t("newYearFilm.later")}>
          <span className="material-symbols-outlined" aria-hidden="true">close</span>
        </button>
      </>}
    </div>,
    document.body,
  );
}
