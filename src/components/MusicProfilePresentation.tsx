import {useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode} from "react";
import {useI18n} from "../lib/language";
import {isPortraitMusicProfile, type PortraitMusicProfileTheme} from "../lib/musicProfileCards";
import {MusicProfileScene} from "./MusicProfileScene";
import "./MusicProfilePresentation.css";

export function MusicProfilePresentation({theme, profileId, compact, children}: {
  theme?: string;
  profileId?: number;
  compact?: boolean;
  children: ReactNode;
}) {
  if (!isPortraitMusicProfile(theme)) return children;
  return <PortraitProfile key={`${profileId ?? "sample"}:${theme}`} theme={theme} compact={compact}>{children}</PortraitProfile>;
}

function PortraitProfile({theme, compact, children}: {theme: PortraitMusicProfileTheme; compact?: boolean; children: ReactNode}) {
  const {t} = useI18n();
  const id = useId();
  const [revealed, setRevealed] = useState(false);
  const [lift, setLift] = useState(0);
  const details = useRef<HTMLDivElement>(null);
  const pointer = useRef<{id: number; x: number; y: number} | null>(null);
  const suppressClick = useRef(false);

  useLayoutEffect(() => {
    if (revealed) details.current?.focus({preventScroll: true});
  }, [revealed]);

  return <div className={`music-profile-presentation${compact ? " is-compact" : ""}`} data-stage={revealed ? "details" : "cover"}>
    <button className="music-profile-portrait-cover" type="button" aria-expanded={revealed} aria-controls={id}
      aria-hidden={revealed || undefined} tabIndex={revealed ? -1 : undefined}
      style={{"--music-profile-lift": `${-lift}px`} as CSSProperties}
      onClick={event => {
        if (!suppressClick.current || event.detail === 0) setRevealed(true);
        suppressClick.current = false;
      }}
      onWheel={event => {
        if (!compact && event.deltaY > 0 && event.deltaY > Math.abs(event.deltaX)) setRevealed(true);
      }}
      onPointerDown={event => {
        if (event.button !== 0 || pointer.current) return;
        suppressClick.current = false;
        pointer.current = {id: event.pointerId, x: event.clientX, y: event.clientY};
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerMove={event => {
        const start = pointer.current;
        if (start?.id !== event.pointerId) return;
        const up = start.y - event.clientY;
        const side = Math.abs(start.x - event.clientX);
        if (Math.max(Math.abs(up), side) > 8) suppressClick.current = true;
        setLift(up > side ? Math.min(78, up * .52) : 0);
      }}
      onPointerUp={event => {
        const start = pointer.current;
        if (start?.id !== event.pointerId) return;
        pointer.current = null;
        const up = start.y - event.clientY;
        if (up >= 44 && up > Math.abs(start.x - event.clientX)) setRevealed(true);
        else setLift(0);
      }}
      onPointerCancel={() => {pointer.current = null; setLift(0);}}
      onLostPointerCapture={() => {if (pointer.current) {pointer.current = null; setLift(0);}}}>
      <MusicProfileScene theme={theme} portrait paused={revealed} />
      <span className="music-profile-portrait-cue">
        <span className="material-symbols-outlined" aria-hidden="true">keyboard_arrow_up</span>
        {t("profile.viewCardInfo")}
      </span>
    </button>
    <div className="music-profile-portrait-details" id={id} ref={details} hidden={!revealed} tabIndex={-1}>
      {children}
    </div>
  </div>;
}
