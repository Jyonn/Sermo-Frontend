// A selectable unit is one displayed grapheme, even for a joined emoji.
// Offsets refer to the visible text, never the wire format of an @mention.
const segmenter = typeof Intl.Segmenter === "function" ? new Intl.Segmenter(undefined, { granularity: "grapheme" }) : null;

export function textUnits(text: string) {
  return segmenter ? Array.from(segmenter.segment(text), part => part.segment) : Array.from(text);
}

export type Glyph = {
  left: number; right: number; top: number; bottom: number;
  start: number; end: number;
};

export function nearestBoundary(glyphs: Glyph[], x: number, y: number, side: "start" | "end", fixed: number) {
  let distance = Infinity;
  let best = fixed;
  for (const g of glyphs) {
    const start = side === "start";
    if (start ? g.start >= fixed : g.end <= fixed) continue;
    const dx = x - (start ? g.left : g.right);
    const dy = Math.max(0, g.top - y, y - g.bottom);
    // Prefer the touched line, then the nearest boundary within that line.
    const d = dy * 10000 + Math.abs(dx);
    if (d < distance) {
      distance = d;
      best = start ? g.start : g.end;
    }
  }
  return best;
}
