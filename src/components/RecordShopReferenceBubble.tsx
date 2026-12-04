import { useId, useLayoutEffect, useRef, type CSSProperties } from "react";
import { appearanceAsset } from "../lib/appearanceAsset";
import type { RecordShopReferenceArtist } from "../lib/recordShopReferenceTheme";
import { recordShopFeltPortrait } from "../lib/recordShopPreview";
import type { RecordShopAlbum } from "../types";
import { RecordShopBubbleDisc } from "./RecordShopAlbum";
import "./RecordShopReferenceBubble.css";

export type ReferenceBubblePosition = "first" | "linked";
const jjPlate = appearanceAsset("/assets/activity/record-shop/felt/jj-held-panel.webp");
const jjKnot = appearanceAsset("/assets/activity/record-shop/felt/jj-held-knot.webp");
const wool = appearanceAsset("/assets/activity/record-shop/felt/felt-fibers.webp");

export function RecordShopFeltHolder({ artist, album, interactive = true }: {
  artist: RecordShopReferenceArtist;
  album?: RecordShopAlbum;
  interactive?: boolean;
}) {
  return (
    <span className="reference-bubble-holder">
      <img alt="" decoding="async" draggable={false} src={recordShopFeltPortrait(artist)} />
      <i className="reference-bubble-grip" aria-hidden="true" />
      {album && <RecordShopBubbleDisc album={album} interactive={interactive} />}
    </span>
  );
}

export function RecordShopReferenceBubbleArt({ artist, position, compact = false }: {
  artist: RecordShopReferenceArtist;
  position?: ReferenceBubblePosition;
  compact?: boolean;
}) {
  return (
    <span aria-hidden="true" className="reference-bubble-layer" data-reference-bubble-position={compact ? undefined : position}
      style={{ "--reference-bubble-plate": `url("${jjPlate}")`, "--reference-wool": `url("${wool}")` } as CSSProperties}>
      {artist !== "jj" && <i className="reference-felt-stitches" />}
      {compact && position === "first" && <RecordShopFeltHolder artist={artist} />}
      {position && !compact && <>
        {artist === "jj"
          ? <img className="reference-bubble-knot" alt="" decoding="async" draggable={false} src={jjKnot} />
          : <i className="reference-bubble-knot" />}
        <i className="reference-bubble-exit" />
      </>}
    </span>
  );
}

export function ReferenceBubbleLinks({ revision, animated = false }: {
  revision: string;
  animated?: boolean;
}) {
  const id = useId();
  const svgRef = useRef<SVGSVGElement>(null);
  const path = useRef<SVGPathElement>(null);

  useLayoutEffect(() => {
    const svg = svgRef.current;
    const container = svg?.parentElement;
    const route = path.current;
    if (!svg || !container || !route) return;

    const panels = Array.from(container.querySelectorAll<HTMLElement>("[data-reference-bubble-position]"));
    const fromRight = container.classList.contains("is-reference-bubble-self");
    let frame = 0;
    const paint = () => {
      const origin = svg.getBoundingClientRect();
      const xScale = svg.clientWidth / (origin.width || 1);
      const yScale = svg.clientHeight / (origin.height || 1);
      const point = (x: number, y: number) => ({
        x: (x - origin.left) * xScale,
        y: (y - origin.top) * yScale,
      });
      const center = (node: Element) => {
        const rect = node.getBoundingClientRect();
        return point(rect.left + rect.width / 2, rect.top + rect.height / 2);
      };
      const anchor = (panel: HTMLElement, edge: "top" | "bottom") => {
        const ornament = panel.querySelector(edge === "top" ? ".reference-bubble-knot" : ".reference-bubble-exit");
        if (ornament) return center(ornament);
        const rect = panel.getBoundingClientRect();
        const inset = Math.min(24, rect.width / 2);
        return point(fromRight ? rect.right - inset : rect.left + inset, rect[edge]);
      };
      const direction = fromRight ? -1 : 1;
      const segment = (start: { x: number; y: number }, end: { x: number; y: number }, fromPortrait: boolean) => {
        const move = `M${start.x} ${start.y}`;
        const middle = (start.y + end.y) / 2;
        const verticalGap = Math.abs(end.y - start.y);
        const bend = direction * Math.min(8, Math.max(4, Math.abs(middle - start.y) / 3));
        const slack = Math.min(11, verticalGap / 2);
        return `${move} C${start.x + bend} ${start.y + (fromPortrait ? 3 : slack)}, ${end.x + bend} ${end.y - slack}, ${end.x} ${end.y}`;
      };
      const segments: string[] = [];
      for (const [index, panel] of panels.entries()) {
        const grip = index === 0 ? panel.closest(".message-bubble-shell")?.querySelector(".reference-bubble-grip") : null;
        const end = anchor(panel, "top");
        if (grip) {
          segments.push(segment(center(grip), end, true));
        } else if (index) {
          segments.push(segment(anchor(panels[index - 1], "bottom"), end, false));
        }
      }
      route.setAttribute("d", segments.join(" "));
    };
    paint();
    const observer = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(paint);
    observer?.observe(container);
    for (const panel of panels) observer?.observe(panel);
    // Translate-only motion doesn't resize a panel. Follow the actual knot until it settles.
    if (animated && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const end = performance.now() + 600;
      const tick = (now: number) => {
        paint();
        if (now < end) frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    }
    return () => {
      observer?.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [revision, animated]);

  return (
    <svg aria-hidden="true" className="reference-bubble-links" focusable="false" ref={svgRef}>
      <defs>
        <path id={`${id}-line`} ref={path} />
      </defs>
      <use href={`#${id}-line`} className="reference-bubble-link-edge" />
      <use href={`#${id}-line`} className="reference-bubble-link-core" />
    </svg>
  );
}
