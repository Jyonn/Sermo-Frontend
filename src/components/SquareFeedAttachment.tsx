import {createContext, useContext, useLayoutEffect, useMemo, useState, type CSSProperties, type ReactNode, type RefObject} from 'react';
import {useI18n} from '../lib/language';
import {musicTime} from '../lib/musicLyrics';
import './SquareFeedAttachment.css';

type Expansion = {expanded: boolean; setExpanded: (next: boolean) => void};
export const SquareMediaAction = createContext<{open?: () => void; failed?: string} | null>(null);
const FeedExpansion = createContext<Expansion | null>(null);
export const FeedMusicFocus = createContext<{id?: string; select: (id: string) => void} | null>(null);

export function FeedMusicProvider({children}: {children: ReactNode}) {
  const [id, select] = useState<string>();
  const value = useMemo(() => ({id, select}), [id]);
  return <FeedMusicFocus.Provider value={value}>{children}</FeedMusicFocus.Provider>;
}
export const useFeedExpansion = () => useContext(FeedExpansion);

// Scope expansion to a single attachment. A shared song can appear in several
// posts, and opening one of them must never change the layout of the others.
export function SquareFeedAttachment({enabled, className, children}: {
  enabled: boolean; className: string; children: ReactNode;
}) {
  const [expanded, setExpanded] = useState(false);
  const value = useMemo(() => enabled ? {expanded, setExpanded} : null, [enabled, expanded]);
  return <div className={className} data-feed-expanded={value?.expanded} onClick={event => event.stopPropagation()}>
    <FeedExpansion.Provider value={value}>{children}</FeedExpansion.Provider>
  </div>;
}

export function FeedExpandButton({kind}: {kind: 'player' | 'text'}) {
  const feed = useFeedExpansion();
  const {t} = useI18n();
  // A preview can expire or be replaced while open. Restore the column
  // when its toggle disappears, even if the post itself stays mounted.
  const setExpanded = feed?.setExpanded;
  useLayoutEffect(() => () => setExpanded?.(false), [setExpanded]);
  if (!feed) return null;
  const {expanded} = feed;
  const label = kind === 'player' ? t(expanded ? 'music.collapsePlayer' : 'music.expandPlayer')
    : t(expanded ? 'square.collapseText' : 'square.expandText');
  return <button className={`feed-toggle feed-toggle-${kind}`} type="button" title={label}
    aria-label={label} aria-expanded={expanded} onClick={() => feed.setExpanded(!expanded)}>
    {kind === 'text' && label}
    <span aria-hidden="true" className="material-symbols-outlined">
      {expanded ? 'expand_less' : 'expand_more'}
    </span>
  </button>;
}

export function FeedReadMore({textRef, text}: {textRef: RefObject<HTMLElement>; text?: string}) {
  const feed = useFeedExpansion();
  const [clipped, setClipped] = useState(false);
  useLayoutEffect(() => {
    const node = textRef.current;
    if (!node || !text || !feed || feed.expanded) return;
    const measure = () => setClipped(node.scrollHeight > node.clientHeight + 1);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [feed, text, textRef]);
  return text && feed && (clipped || feed.expanded) ? <FeedExpandButton kind="text"/> : null;
}

export function FeedPlaybackPosition({duration, time, onSeek, disabled, error}: {
  duration: number; time: number; onSeek: (value: number) => void; disabled?: boolean; error?: boolean;
}) {
  const {t} = useI18n();
  const total = Number.isFinite(duration) ? Math.max(0, duration) : 0;
  const current = Number.isFinite(time) ? Math.max(0, Math.min(time, total)) : 0;
  const progress = total ? current / total * 100 : 0;
  return <div className="feed-position"><div className="music-player-seek" style={{'--music-progress': progress + '%'} as CSSProperties}>
    {error ? <span role="status">{t('music.audioUnavailable')}</span> : <>
      <span>{musicTime(current)}</span>
      <input type="range" aria-label={t('music.progress')} aria-valuetext={`${musicTime(current)} / ${musicTime(total)}`}
        min={0} max={total} step={0.1} value={current} disabled={disabled || !total}
        onChange={event => onSeek(event.currentTarget.valueAsNumber)}/>
      <span>{total ? musicTime(total) : '–:––'}</span>
    </>}
  </div></div>;
}
