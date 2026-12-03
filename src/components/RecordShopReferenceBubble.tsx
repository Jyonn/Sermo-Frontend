import { useId, useLayoutEffect, useRef, type CSSProperties } from "react";
import { appearanceAsset } from "../lib/appearanceAsset";
import type { RecordShopReferenceArtist } from "../lib/recordShopReferenceTheme";
import "./RecordShopReferenceBubble.css";

export type ReferenceBubblePosition = "first" | "linked";
const referenceAsset = (file: string) => appearanceAsset(`/assets/activity/record-shop/reference/${file}.webp`);
const artwork = {
  jj: {
    portrait: appearanceAsset("/assets/activity/record-shop/felt/jj-held-doll.webp"),
    plate: appearanceAsset("/assets/activity/record-shop/felt/jj-held-panel.webp"),
  },
  jay: {
    portrait: referenceAsset("jay-porcelain-bust"),
    plate: referenceAsset("jay-porcelain-body"),
  },
  leehom: {
    portrait: referenceAsset("leehom-comic-portrait"),
    plate: referenceAsset("leehom-comic-plate"),
  },
  david: {
    portrait: referenceAsset("david-blueprint-portrait"),
    plate: referenceAsset("david-blueprint-plate"),
  },
};
const knot = appearanceAsset("/assets/activity/record-shop/felt/jj-held-knot.webp");
const yarn = appearanceAsset("/assets/activity/record-shop/felt/jj-held-yarn.webp");
const peonyLeft = referenceAsset("jay-porcelain-bloom-left");
const peonyRight = referenceAsset("jay-porcelain-bloom-right");
const blueprintPlot = referenceAsset("david-blueprint-plot");
const blueprintLink = referenceAsset("david-blueprint-link");

export function RecordShopReferenceBubbleArt({ artist, position, compact = false }: {
  artist: RecordShopReferenceArtist;
  position?: ReferenceBubblePosition;
  compact?: boolean;
}) {
  return (
    <span aria-hidden="true" className="reference-bubble-layer" data-reference-bubble-position={compact ? undefined : position}
      style={{ "--reference-bubble-plate": `url("${artwork[artist].plate}")` } as CSSProperties}>
      {artist === "jay" && <span className="reference-bubble-porcelain-florals">
        <img alt="" decoding="async" draggable={false} className="reference-bubble-peony is-left" src={peonyLeft} />
        <img alt="" decoding="async" draggable={false} className="reference-bubble-peony is-right" src={peonyRight} />
      </span>}
      {artist === "david" && <span className="reference-bubble-plot">
        <img alt="" decoding="async" draggable={false} src={blueprintPlot} />
      </span>}
      {position === "first" && (
        <span className="reference-bubble-holder">
          <img alt="" decoding="async" draggable={false} src={artwork[artist].portrait} />
          <i className="reference-bubble-grip" />
        </span>
      )}
      {position && !compact && <>
        {artist === "jj"
          ? <img className="reference-bubble-knot" alt="" decoding="async" draggable={false} src={knot} />
          : <i className="reference-bubble-knot" />}
        <i className="reference-bubble-exit" />
      </>}
    </span>
  );
}

export function ReferenceBubbleLinks({ artist, revision, animated = false, plain = false }: {
  artist: RecordShopReferenceArtist;
  revision: string;
  animated?: boolean;
  plain?: boolean;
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
        if (artist === "david") return `${move}V${middle}H${end.x}V${end.y}`;
        if (artist === "leehom") return `${move}L${start.x + direction * 7} ${middle - 3} ${end.x - direction * 3} ${middle + 1} ${end.x} ${end.y}`;
        const verticalGap = Math.abs(end.y - start.y);
        const bend = direction * (artist === "jj" ? 6 : fromPortrait ? 8 : 10);
        const slack = artist === "jj" ? Math.min(11, verticalGap / 2)
          : fromPortrait ? 15 : Math.min(11, verticalGap / 2 + 3);
        return `${move} C${start.x + bend} ${start.y + (fromPortrait ? 3 : slack)}, ${end.x + bend} ${end.y - slack}, ${end.x} ${end.y}`;
      };
      const segments: string[] = [];
      for (const [index, panel] of panels.entries()) {
        const grip = panel.querySelector(".reference-bubble-grip");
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
  }, [artist, revision, animated]);

  const textured = (artist === "jj" && !plain) || artist === "david";
  return (
    <svg aria-hidden="true" className="reference-bubble-links" focusable="false" ref={svgRef}>
      <defs>
        <path id={`${id}-line`} ref={path} />
        {artist === "jj" && textured && <pattern id={`${id}-texture`} width="4" height="11" patternUnits="userSpaceOnUse">
          <rect width="4" height="11" fill="#d4775a" />
          <image width="4" height="11" href={yarn} preserveAspectRatio="none" />
        </pattern>}
        {artist === "david" && <pattern id={`${id}-texture`} width="4" height="11" patternUnits="userSpaceOnUse">
          <rect width="4" height="11" fill="#f4dfba" />
          <image width="4" height="11" href={blueprintLink} preserveAspectRatio="none" />
        </pattern>}
      </defs>
      {!plain && <use href={`#${id}-line`} className="reference-bubble-link-edge" />}
      <use href={`#${id}-line`} className="reference-bubble-link-core"
        stroke={plain ? "#d4775a" : textured ? `url(#${id}-texture)` : undefined} />
    </svg>
  );
}
