import { useLayoutEffect, useRef, useState, type PointerEvent } from "react";
import { nearestBoundary, textUnits, type Glyph } from "../lib/chatTextSelection";
import { SelectionHandle, type SelectionSide } from "./SelectionHandle";
import "./MessageTextSelection.css";

type Layout = { text: string; glyphs: Glyph[]; top: number; bottom: number };
type Bounds = { start: number; end: number };

// The context layer intercepts hit testing. Measure text nodes directly so
// dragging over the layer also works in WebViews without caretPositionFromPoint.
function measure(root: HTMLElement): Layout {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  const glyphs: Glyph[] = [];
  let text = "";
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const value = node.nodeValue || "";
    let offset = 0;
    for (const unit of textUnits(value)) {
      range.setStart(node, offset);
      offset += unit.length;
      range.setEnd(node, offset);
      const rect = range.getBoundingClientRect();
      if (!rect.width || !rect.height || unit.includes("\n")) continue;
      const end = text.length + offset;
      glyphs.push({ left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom, start: end - unit.length, end });
    }
    text += value;
  }
  // Place an offscreen endpoint on the first/last reachable line. The full
  // selection still includes hidden lines until that handle actually moves.
  const scroll = root.closest(".message-scroll");
  const viewport = scroll?.getBoundingClientRect();
  const style = scroll && getComputedStyle(scroll);
  const top = (viewport?.top ?? 0) + (parseFloat(style?.scrollPaddingTop ?? "") || 0);
  const bottom = (viewport?.bottom ?? innerHeight) - (parseFloat(style?.scrollPaddingBottom ?? "") || 0);
  return { text, glyphs, top: Math.max(top, 0) + 12, bottom: Math.min(bottom, innerHeight) - 12 };
}

function lineRects(glyphs: Glyph[], bounds: Bounds) {
  const lines: Glyph[] = [];
  for (const g of glyphs) {
    if (g.start < bounds.start || g.end > bounds.end) continue;
    const last = lines[lines.length - 1];
    if (last && Math.abs(last.top - g.top) < 1 && Math.abs(last.right - g.left) < 1) last.right = g.right;
    else lines.push({ ...g });
  }
  return lines;
}

export function MessageTextSelection({ root, onChange, onDismiss }: {
  root: HTMLElement;
  onChange: (value: string, offset: number, dragging: boolean, first: Glyph, last: Glyph) => void;
  onDismiss: () => void;
}) {
  const [layout, setLayout] = useState<Layout>({ text: "", glyphs: [], top: 0, bottom: 0 });
  const [bounds, setBounds] = useState<Bounds>({ start: 0, end: Infinity });
  const drag = useRef<{ id: number; side: SelectionSide; x: number; y: number; fromX: number; fromY: number; current?: Bounds }>();
  const dismiss = useRef(onDismiss);
  dismiss.current = onDismiss;

  useLayoutEffect(() => {
    const bubble = root.closest(".message-bubble");
    bubble?.classList.add("has-text-selection");
    const initial = measure(root);
    setLayout(initial);
    let previous = root.getBoundingClientRect();
    const observer = new ResizeObserver(() => {
      if (!root.isConnected || root.textContent !== initial.text) return dismiss.current();
      const rect = root.getBoundingClientRect();
      if (rect.x === previous.x && rect.y === previous.y && rect.width === previous.width && rect.height === previous.height) return;
      previous = rect;
      setLayout(measure(root));
    });
    if (bubble) observer.observe(bubble);
    return () => {
      observer.disconnect();
      bubble?.classList.remove("has-text-selection");
    };
  }, [root]);

  const lines = lineRects(layout.glyphs, bounds).filter(line => line.bottom > 0 && line.top < innerHeight);
  if (!lines.length) return null;
  const visible = lines.filter(line => line.top >= layout.top && line.bottom <= layout.bottom);
  const reachable = visible.length ? visible : lines;

  function update(current: Bounds, dragging: boolean) {
    const rects = lineRects(layout.glyphs, current);
    // The API indexes Unicode code points, DOM ranges use UTF-16.
    if (rects.length) onChange(layout.text.slice(current.start, current.end), Array.from(layout.text.slice(0, current.start)).length,
      dragging, rects[0], rects[rects.length - 1]);
  }

  function move(event: PointerEvent<HTMLSpanElement>) {
    const d = drag.current;
    if (!d || d.id !== event.pointerId) return;
    const dx = event.clientX - d.fromX, dy = event.clientY - d.fromY;
    if (!d.current && Math.hypot(dx, dy) < 3) return;
    const fixed = d.side === "start" ? bounds.end : bounds.start;
    const offset = nearestBoundary(layout.glyphs, d.x + dx, d.y + dy, d.side, fixed);
    if (offset === fixed || d.current?.[d.side] === offset) return;
    const next = { ...bounds, [d.side]: offset };
    if (!d.current) update(next, true);
    d.current = next;
    setBounds(next);
  }

  return <>
    {lines.map((line, index) => <span key={index} className="message-selection-highlight" aria-hidden="true"
      style={{ left: line.left, top: line.top, width: line.right - line.left, height: line.bottom - line.top }} />)}
    {(["start", "end"] as const).map(side => {
      const edge = side === "start" ? reachable[0] : reachable[reachable.length - 1];
      const x = side === "start" ? edge.left : edge.right;
      return <SelectionHandle key={side} className="message-selection-handle" side={side}
        point={{ x, y: Math.max(14, Math.min(innerHeight - (edge.bottom - edge.top) - 14, edge.top)), height: edge.bottom - edge.top }}
        onPointerDown={event => {
          event.preventDefault();
          if (drag.current || event.button !== 0) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          drag.current = { side, id: event.pointerId, x, y: (edge.top + edge.bottom) / 2, fromX: event.clientX, fromY: event.clientY };
        }}
        onPointerMove={move}
        onLostPointerCapture={event => {
          const d = drag.current;
          if (!d || d.id !== event.pointerId) return;
          drag.current = undefined;
          if (d.current) update(d.current, false);
        }} />;
    })}
  </>;
}
