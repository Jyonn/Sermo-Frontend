import { useEffect, useRef, useState } from "react";
import { useI18n } from "../lib/language";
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
    return () => observer.disconnect();
  }, [images.length, multiple]);

  function step(direction: -1 | 1) {
    const rail = railRef.current;
    const first = rail?.firstElementChild;
    const second = first?.nextElementSibling;
    if (!rail || !first || !second) return;
    const distance = second.getBoundingClientRect().left - first.getBoundingClientRect().left;
    rail.scrollBy({
      left: distance * direction,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    });
  }

  return (
    <div className={`square-feed-photos${multiple ? " has-multiple" : ""}`} onClick={event => event.stopPropagation()}>
      <div className="square-feed-photo-rail" data-swipe-ignore={multiple ? "" : undefined} onScroll={multiple ? event => updateEdges(event.currentTarget) : undefined} ref={railRef}>
        {images.map((image, index) => (
          <button aria-label={`${t("media.imagePreview")} ${index + 1} / ${images.length}`} key={image.media_id} onClick={() => onOpenImage(index)} type="button">
            <img
              alt=""
              decoding="async"
              loading={eager && index === 0 ? "eager" : "lazy"}
              src={image.thumbnail_uri || image.uri}
              onError={event => {
                if (image.thumbnail_uri && image.thumbnail_uri !== image.uri && event.currentTarget.getAttribute("src") === image.thumbnail_uri) {
                  event.currentTarget.src = image.uri;
                }
              }}
            />
          </button>
        ))}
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
