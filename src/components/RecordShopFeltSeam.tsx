import { useId, useLayoutEffect, useRef } from "react";

function radiusPair(value: string, width: number, height: number) {
  const [horizontal, vertical = horizontal] = value.split(" ");
  const pixels = (size: string, available: number) =>
    (Number.parseFloat(size) || 0) * (size.endsWith("%") ? available / 100 : 1);
  return { x: pixels(horizontal, width), y: pixels(vertical, height) };
}

function seamOutline(width: number, height: number, style: CSSStyleDeclaration) {
  const inset = 5.3;
  const right = width - inset;
  const bottom = height - inset;
  if (right <= inset || bottom <= inset) return "";

  const [topLeft, topRight, bottomRight, bottomLeft] = [
    style.borderTopLeftRadius, style.borderTopRightRadius,
    style.borderBottomRightRadius, style.borderBottomLeftRadius,
  ].map(value => radiusPair(value, width, height));
  // Apply CSS's shared radius scale before moving the seam inside the fabric edge.
  const scale = Math.min(
    1,
    width / (topLeft.x + topRight.x), width / (bottomLeft.x + bottomRight.x),
    height / (topLeft.y + bottomLeft.y), height / (topRight.y + bottomRight.y),
  );
  const inner = (value: number) => Math.max(Math.min(value * scale, 1.15), value * scale - inset);
  const [tl, tr, br, bl] = [topLeft, topRight, bottomRight, bottomLeft].map(({ x, y }) => ({ x: inner(x), y: inner(y) }));
  return [
    `M ${inset + tl.x} ${inset} H ${right - tr.x}`,
    `A ${tr.x} ${tr.y} 0 0 1 ${right} ${inset + tr.y}`,
    `V ${bottom - br.y} A ${br.x} ${br.y} 0 0 1 ${right - br.x} ${bottom}`,
    `H ${inset + bl.x} A ${bl.x} ${bl.y} 0 0 1 ${inset} ${bottom - bl.y}`,
    `V ${inset + tl.y} A ${tl.x} ${tl.y} 0 0 1 ${inset + tl.x} ${inset} Z`,
  ].join(" ");
}

export function RecordShopFeltSeam() {
  const id = useId();
  const outline = useRef<SVGPathElement>(null);
  const seam = useRef<SVGSVGElement>(null);

  useLayoutEffect(() => {
    const svg = seam.current;
    const path = outline.current;
    const bubble = svg?.parentElement?.parentElement;
    if (!svg || !path || !bubble) return;

    const redraw = () => {
      const next = seamOutline(svg.clientWidth, svg.clientHeight, getComputedStyle(bubble));
      if (path.getAttribute("d") !== next) path.setAttribute("d", next);
    };
    const onRadiusTransition = (event: TransitionEvent) => {
      if (event.target === bubble && event.propertyName.endsWith("-radius")) redraw();
    };
    redraw();
    const size = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(redraw);
    size?.observe(svg);
    const shape = new MutationObserver(redraw);
    shape.observe(bubble, { attributes: true, attributeFilter: ["class", "style"] });
    bubble.addEventListener("transitionend", onRadiusTransition);
    return () => {
      size?.disconnect();
      shape.disconnect();
      bubble.removeEventListener("transitionend", onRadiusTransition);
    };
  }, []);

  return (
    <svg className="record-shop-felt-seam" ref={seam} focusable="false">
      <defs>
        <path id={`${id}-outline`} ref={outline} />
        <linearGradient id={`${id}-thread`} x2="0" y2="1">
          <stop offset="0" stopColor="var(--record-felt-stitch-top)" />
          <stop offset=".5" stopColor="var(--record-felt-stitch-side)" />
          <stop offset="1" stopColor="var(--record-felt-stitch-bottom)" />
        </linearGradient>
      </defs>
      <use href={`#${id}-outline`} className="record-shop-felt-groove" />
      <use href={`#${id}-outline`} className="record-shop-felt-stitches" stroke={`url(#${id}-thread)`} />
      <use href={`#${id}-outline`} className="record-shop-felt-fibers" />
    </svg>
  );
}
