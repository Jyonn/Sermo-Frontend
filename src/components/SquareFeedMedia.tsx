import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useI18n } from "../lib/language";
import { naturalMediaRatio } from "../lib/squareNoteMedia";
import type { SquareStatementMediaDTO } from "../types";
import { StatementVideoThumbnail } from "./StatementVideoThumbnail";
import "./SquareFeedMedia.css";

export function SquareFeedMedia({ items, onOpen, onScrollPosition, eager = false, returnIndex, onVisibleIndex }: {
  returnIndex?: number;
  onVisibleIndex?: (index: number) => void;
  items: SquareStatementMediaDTO[];
  onOpen: (index: number) => void;
  onScrollPosition?: (offset: number, range: number) => void;
  eager?: boolean;
}) {
  const { t } = useI18n();
  const railRef = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ previous: false, next: false });
  const [measuredRatios, setMeasuredRatios] = useState<Record<string, number>>({});
  const multiple = items.length > 1;
  const visibleIndex = useRef(onVisibleIndex);
  visibleIndex.current = onVisibleIndex;
  const reported = useRef<number>();

  function updatePosition(rail: HTMLDivElement) {
    const range = rail.scrollWidth - rail.clientWidth;
    const offset = Math.min(range, Math.max(0, rail.scrollLeft));
    const previous = offset > 1;
    const next = range - offset > 1;
    setEdges(current => current.previous === previous && current.next === next ? current : { previous, next });
    const stops = Array.from(rail.children, child => (child as HTMLElement).offsetLeft);
    reported.current = range > 0 && !next ? stops.length - 1 : stops.reduce((best, x, i) =>
      Math.abs(x - offset) < Math.abs(stops[best] - offset) ? i : best, 0);
    visibleIndex.current?.(reported.current);
    onScrollPosition?.(offset, range);
  }

  useEffect(() => {
    const rail = railRef.current;
    if (!rail || !multiple || returnIndex == null || reported.current === returnIndex) return;
    const element = rail.children[returnIndex] as HTMLElement | undefined;
    if (element) rail.scrollLeft = returnIndex ? element.offsetLeft : 0;
  }, [returnIndex, multiple]);

  useEffect(() => {
    const rail = railRef.current;
    if (!rail) return;
    if (!multiple) {
      onScrollPosition?.(0, 0);
      return;
    }
    updatePosition(rail);
    const observer = new ResizeObserver(() => updatePosition(rail));
    observer.observe(rail);
    for (const item of rail.children) observer.observe(item);
    return () => observer.disconnect();
  }, [items, multiple, onScrollPosition]);

  function step(direction: -1 | 1) {
    const rail = railRef.current;
    if (!rail) return;
    const range = rail.scrollWidth - rail.clientWidth;
    const stops = Array.from(rail.children, (item, index) => {
      if (index === 0) return 0;
      if (index === rail.children.length - 1) return range;
      return Math.min((item as HTMLElement).offsetLeft, range);
    });
    const target = direction === 1
      ? stops.find(stop => stop > rail.scrollLeft + 1) ?? range
      : stops.reverse().find(stop => stop < rail.scrollLeft - 1) ?? 0;
    rail.scrollTo({
      left: target,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    });
  }

  return (
    <div className={`square-feed-media${multiple ? " has-multiple" : ""}`} onClick={event => event.stopPropagation()}>
      <div className="square-feed-media-rail" data-swipe-ignore={multiple ? "" : undefined} onScroll={multiple ? event => updatePosition(event.currentTarget) : undefined} ref={railRef}>
        {items.map((item, index) => {
          const isVideo = item.kind === "video";
          // Square's display URL serves a higher-resolution image sized by the server.
          // Keep GIF previews lightweight in the feed.
          const thumbnail = item.thumbnail_uri;
          const source = item.mime_type === "image/gif" || !item.uri ? thumbnail || item.uri : item.uri;
          const fallback = source === item.uri ? thumbnail : item.uri;
          const key = `${item.media_id}:${source}`;
          const knownRatio = naturalMediaRatio(item.metadata?.pixel_width, item.metadata?.pixel_height);
          const aspect = knownRatio ?? measuredRatios[key] ?? (isVideo ? 16 / 9 : 1);
          const ratio = multiple ? Math.max(0.5, Math.min(2, aspect)) : Math.max(3 / 5, Math.min(5 / 3, aspect));
          const label = t(isVideo ? "media.video" : "media.imagePreview");
          const accessibleLabel = multiple ? `${label} ${index + 1} / ${items.length}` : label;
          const open = () => onOpen(index);
          const loadImmediately = eager && index === 0;
          const rememberRatio = (value: number) => {
            if (knownRatio === null) setMeasuredRatios(current => current[key] === value ? current : { ...current, [key]: value });
          };

          return <div className="square-feed-media-item" key={key} style={{ "--square-media-ratio": ratio } as CSSProperties}>
            {multiple && index === 0 && <span className="square-gallery-count"><span className="material-symbols-outlined">photo_library</span>{items.length}</span>}
            {!isVideo && aspect < 0.5 && <span className="square-gallery-count is-tall">{t('square.tallImage')}</span>}
            {isVideo ? <StatementVideoThumbnail
              ariaLabel={accessibleLabel}
              durationSeconds={item.duration_seconds}
              eager={loadImmediately}
              onClick={open}
              onCoverSize={knownRatio === null ? rememberRatio : undefined}
              thumbnailUri={item.thumbnail_uri}
            /> : <button aria-label={accessibleLabel} onClick={open} type="button">
              <img
                alt=""
                decoding="async"
                draggable={false}
                loading={loadImmediately ? "eager" : "lazy"}
                src={source}
                onLoad={knownRatio === null ? event => {
                  const measured = naturalMediaRatio(event.currentTarget.naturalWidth, event.currentTarget.naturalHeight);
                  if (measured !== null) rememberRatio(measured);
                } : undefined}
                onError={event => {
                  if (fallback && fallback !== source && event.currentTarget.getAttribute("src") === source) {
                    event.currentTarget.src = fallback;
                  }
                }}
              />
            </button>}
          </div>;
        })}
      </div>
      {multiple ? (
        <>
          <button aria-label={t("media.previousImage")} className="square-feed-media-step is-previous" disabled={!edges.previous} onClick={() => step(-1)} type="button">
            <span aria-hidden="true" className="material-symbols-outlined">chevron_left</span>
          </button>
          <button aria-label={t("media.nextImage")} className="square-feed-media-step is-next" disabled={!edges.next} onClick={() => step(1)} type="button">
            <span aria-hidden="true" className="material-symbols-outlined">chevron_right</span>
          </button>
        </>
      ) : null}
    </div>
  );
}
