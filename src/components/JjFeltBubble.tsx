import { useId, useLayoutEffect, useRef, type CSSProperties } from "react";
import { appearanceAsset } from "../lib/appearanceAsset";
import "./JjFeltBubble.css";

export type JjFeltPosition = "held" | "linked";
export const JJ_FELT_DOLL = appearanceAsset("/assets/activity/record-shop/felt/jj-held-doll.webp");
const plate = appearanceAsset("/assets/activity/record-shop/felt/jj-held-panel.webp");
const knot = appearanceAsset("/assets/activity/record-shop/felt/jj-held-knot.webp");
const yarn = appearanceAsset("/assets/activity/record-shop/felt/jj-held-yarn.webp");

export function JjFeltBubbleArt({ position, compact = false }: { position?: JjFeltPosition; compact?: boolean }) {
  return (
    <span aria-hidden="true" className="jj-felt-layer" data-jj-felt-plate={compact ? undefined : position}
      style={{ "--jj-felt-plate": `url("${plate}")` } as CSSProperties}>
      {position === "held" && (
        <span className="jj-felt-holder">
          <img alt="" decoding="async" draggable={false} src={JJ_FELT_DOLL} />
          <i className="jj-felt-grip" />
        </span>
      )}
      {position && !compact && <img className="jj-felt-knot" alt="" decoding="async" draggable={false} src={knot} />}
      {position && !compact && <i className="jj-felt-exit" />}
    </span>
  );
}

export function JjFeltLinks({ revision, animated = false }: { revision: string; animated?: boolean }) {
  const id = useId();
  const svgRef = useRef<SVGSVGElement>(null);
  const path = useRef<SVGPathElement>(null);

  useLayoutEffect(() => {
    const svg = svgRef.current;
    const container = svg?.parentElement;
    const route = path.current;
    if (!svg || !container || !route) return;

    const panels = Array.from(container.querySelectorAll<HTMLElement>("[data-jj-felt-plate]"));
    const fromRight = container.classList.contains("is-jj-felt-self");
    let frame = 0;
    const paint = () => {
      const origin = svg.getBoundingClientRect();
      const xScale = svg.clientWidth / (origin.width || 1);
      const yScale = svg.clientHeight / (origin.height || 1);
      const point = (node: Element) => {
        const rect = node.getBoundingClientRect();
        return {
          x: (rect.left + rect.width / 2 - origin.left) * xScale,
          y: (rect.top + rect.height / 2 - origin.top) * yScale,
        };
      };
      const segments: string[] = [];
      for (const [index, panel] of panels.entries()) {
        const knot = panel.querySelector(".jj-felt-knot");
        const grip = panel.querySelector(".jj-felt-grip");
        if (!knot) continue;
        const end = point(knot);
        if (grip) {
          const start = point(grip);
          const reach = fromRight ? -8 : 8;
          segments.push(`M${start.x} ${start.y} C${start.x + reach} ${start.y + 3}, ${end.x + reach} ${end.y - 15}, ${end.x} ${end.y}`);
        } else if (index) {
          const previous = panels[index - 1];
          const exit = previous.querySelector(".jj-felt-exit");
          const start = exit ? point(exit) : end;
          const bend = fromRight ? -10 : 10;
          const slack = Math.min(11, Math.abs(end.y - start.y) / 2 + 3);
          segments.push(`M${start.x} ${start.y} C${start.x + bend} ${start.y + slack}, ${end.x + bend} ${end.y - slack}, ${end.x} ${end.y}`);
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
    <svg aria-hidden="true" className="jj-felt-links" focusable="false" ref={svgRef}>
      <defs>
        <path id={`${id}-line`} ref={path} />
        <pattern id={`${id}-yarn`} width="4" height="11" patternUnits="userSpaceOnUse">
          <rect width="4" height="11" fill="#d4775a" />
          <image width="4" height="11" href={yarn} preserveAspectRatio="none" />
        </pattern>
      </defs>
      <use href={`#${id}-line`} stroke="#9d4d3a" strokeWidth="4.5" />
      <use href={`#${id}-line`} stroke={`url(#${id}-yarn)`} strokeWidth="3.5" />
    </svg>
  );
}
