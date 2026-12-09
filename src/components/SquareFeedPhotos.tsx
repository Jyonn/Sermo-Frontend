import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useI18n } from "../lib/language";
import { naturalMediaRatio } from "../lib/squareNoteMedia";
import type { SquareStatementMediaDTO } from "../types";
import "./SquareFeedPhotos.css";

export function SquareFeedPhotos({ images, onOpenImage, eager = false }: {
  images: SquareStatementMediaDTO[];
  onOpenImage: (index: number) => void;
  eager?: boolean;
}) {
  const { t } = useI18n();
  const railRef = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ previous: false, next: false });
  const [measuredRatios, setMeasuredRatios] = useState<Record<number, number>>({});
  const multiple = images.length > 1;

  function updateEdges(rail: HTMLDivElement) {
    const previous = rail.scrollLeft > 1;
    const next = rail.scrollWidth - rail.clientWidth - rail.scrollLeft > 1;
    setEdges(current => current.previous === previous && current.next === next ? current : { previous, next });
  }

  useEffect(() => {
    const rail = railRef.current;
    if (!rail || !multiple) return;
    updateEdges(rail);
    const observer = new ResizeObserver(() => updateEdges(rail));
    observer.observe(rail);
    for (const photo of rail.children) observer.observe(photo);
    return () => observer.disconnect();
  }, [images, multiple]);

  function step(direction: -1 | 1) {
    const rail = railRef.current;
    if (!rail) return;
    const start = rail.getBoundingClientRect().left;
    const offsets = Array.from(rail.children, photo => photo.getBoundingClientRect().left - start);
    const distance = direction === 1 ? offsets.find(offset => offset > 1) : offsets.reverse().find(offset => offset < -1);
    if (distance === undefined) return;
    rail.scrollBy({
      left: distance,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    });
  }

  return (
    <div className={`square-feed-photos${multiple ? " has-multiple" : ""}`} onClick={event => event.stopPropagation()}>
      <div className="square-feed-photo-rail" data-swipe-ignore={multiple ? "" : undefined} onScroll={multiple ? event => updateEdges(event.currentTarget) : undefined} ref={railRef}>
        {images.map((image, index) => {
          const knownRatio = naturalMediaRatio(image.metadata?.pixel_width, image.metadata?.pixel_height);
          const ratio = Math.max(0.5, Math.min(2, knownRatio ?? measuredRatios[image.media_id] ?? 1));
          return <button aria-label={`${t("media.imagePreview")} ${index + 1} / ${images.length}`} key={image.media_id}
            onClick={() => onOpenImage(index)} style={{ "--square-photo-ratio": ratio } as CSSProperties} type="button">
            <img
              alt=""
              decoding="async"
              loading={eager && index === 0 ? "eager" : "lazy"}
              src={image.thumbnail_uri || image.uri}
              onLoad={knownRatio ? undefined : event => {
                const { naturalWidth, naturalHeight } = event.currentTarget;
                const measured = naturalMediaRatio(naturalWidth, naturalHeight);
                if (measured !== null) {
                  setMeasuredRatios(current => current[image.media_id] === measured ? current : { ...current, [image.media_id]: measured });
                }
              }}
              onError={event => {
                if (image.thumbnail_uri && image.thumbnail_uri !== image.uri && event.currentTarget.getAttribute("src") === image.thumbnail_uri) {
                  event.currentTarget.src = image.uri;
                }
              }}
            />
          </button>;
        })}
      </div>
      {multiple ? (
        <>
          <button aria-label={t("media.previousImage")} className="square-feed-photo-step is-previous" disabled={!edges.previous} onClick={() => step(-1)} type="button">
            <span aria-hidden="true" className="material-symbols-outlined">chevron_left</span>
          </button>
          <button aria-label={t("media.nextImage")} className="square-feed-photo-step is-next" disabled={!edges.next} onClick={() => step(1)} type="button">
            <span aria-hidden="true" className="material-symbols-outlined">chevron_right</span>
          </button>
        </>
      ) : null}
    </div>
  );
}
