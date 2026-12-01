import { disk, fill, line, mix, points, rgba, stroke, type WeatherPreviewStyle } from "./weatherPreviewPaint";

type Paint = CanvasRenderingContext2D;
type Palette = Parameters<WeatherPreviewStyle["paint"]>[4];
type Point = readonly [number, number];

const precipitation = points(26, 173);

function rect(ctx: Paint, x: number, y: number, width: number, height: number, color: string) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, width, height);
}

function facet(ctx: Paint, coordinates: readonly Point[], color: string) {
  const shape = new Path2D();
  coordinates.forEach(([x, y], i) => i ? shape.lineTo(x, y) : shape.moveTo(x, y));
  shape.closePath();
  fill(ctx, shape, color);
}

function arc(ctx: Paint, x: number, y: number, radius: number, from: number, to: number, color: string, width: number) {
  const path = new Path2D();
  path.arc(x, y, radius, from, to);
  stroke(ctx, path, color, width);
}

const bauhausMoon = new Path2D("M59-88 C-1-81-37-38-33 12 C-30 69 23 94 68 72 C13 111-69 86-87 25 C-107-36-49-105 17-98Z");

function constructiveCloud(ctx: Paint, palette: Palette, time: number) {
  const { ink, glaze, accent } = palette;
  const sway = Math.sin(time * .41);
  ctx.save();
  ctx.translate(sway * 16, 0);
  disk(ctx, -118, -26, 45, rgba(glaze, .86));
  disk(ctx, -9, -33, 67, rgba(ink, .88));
  disk(ctx, 116, -3, 39, rgba(accent, .88));
  rect(ctx, -173, 14, 326, 24, rgba(accent, 1));
  rect(ctx, -90, 54, 217, 13, rgba(ink, .71));
  rect(ctx, 139, 54, 45, 13, rgba(ink, .25));
  ctx.restore();
  rect(ctx, 155 - sway * 12, -67, 38, 8, rgba(ink, .49));
}

function bauhausRain(ctx: Paint, palette: Palette, time: number, storm: boolean) {
  ctx.save();
  ctx.rotate(-.23);
  const baseY = storm ? 33 : -113;
  const range = storm ? 92 : 199;
  const count = storm ? 11 : 19;
  for (let i = 0; i < count; i++) {
    const [a, b, c, d] = precipitation[i];
    const cycle = (b + time * (.18 + a * .23)) % 1;
    const x = -188 + i * (storm ? 36 : 21);
    const y = baseY + range * cycle;
    const opacity = Math.sin(cycle * Math.PI) * (.40 + .45 * d);
    const tone = i % 3 === 0 ? palette.accent : palette.ink;
    rect(ctx, x, y, 3 + c * 4, storm ? 11 + d * 19 : 28 + d * 32, rgba(tone, opacity));
    if (i % 3 === 0) rect(ctx, x, y - 12, 6.4, 5.2, rgba(tone, opacity));
  }
  ctx.restore();
}

const paintBauhaus: WeatherPreviewStyle["paint"] = (ctx, kind, day, time, palette) => {
  const { ink, glaze, accent, paper } = palette;
  switch (kind) {
    case "clear": {
      const turn = time * .08;
      arc(ctx, -11, 0, 113, -2.96 + turn, -.39 + turn, rgba(ink, .63), 3);
      arc(ctx, -11, 0, 108, .07 + turn, 1.09 + turn, rgba(ink, .81), 8);
      if (day) {
        disk(ctx, -11, 0, 86, rgba(accent, 1));
        rect(ctx, -146, 20, 275, 8, rgba(paper, 1));
        rect(ctx, -117, 35, 220, 5, rgba(paper, 1));
      } else {
        ctx.save();
        ctx.translate(-13, -3);
        fill(ctx, bauhausMoon, rgba(accent, .92));
        ctx.restore();
      }
      disk(ctx, 135 - Math.sin(time * .5) * 9, -56, 14, rgba(glaze, 1));
      rect(ctx, 116, 72, 55, 7, rgba(ink, .58));
      return;
    }
    case "cloudy":
      constructiveCloud(ctx, palette, time);
      return;
    case "rain":
      bauhausRain(ctx, palette, time, false);
      return;
    case "snow": {
      for (let index = 0; index < 14; index++) {
        const [x, y, size, spin] = precipitation[index];
        const progress = (y + time * (.025 + spin * .017)) % 1;
        const width = 7 + size * 16;
        const fade = Math.sin(progress * Math.PI) * (.48 + size * .45);
        ctx.save();
        ctx.translate(-190 + x * 380 + Math.sin(time * .78 + index) * 12, -119 + progress * 238);
        ctx.rotate(Math.PI / 4 + time * (index % 2 ? .15 : -.13));
        const tone = rgba(index % 4 ? ink : accent, fade);
        if (index % 3 === 0) {
          rect(ctx, -width, -1.5, width * 2, 3, tone);
          rect(ctx, -1.5, -width, 3, width * 2, tone);
          disk(ctx, 0, 0, 3.8, tone);
        } else {
          const hollow = new Path2D();
          hollow.rect(-width * .45, -width * .45, width * .9, width * .9);
          stroke(ctx, hollow, tone, 2.1);
        }
        ctx.restore();
      }
      return;
    }
    case "fog": {
      const banks = [
        [-194, -60, 282, 12, .30], [-91, -38, 224, 23, .50], [-215, -1, 395, 8, .26],
        [-118, 16, 325, 22, .59], [-189, 48, 266, 13, .40], [-57, 75, 146, 5, .62],
      ];
      banks.forEach(([x, y, width, height, alpha], index) => {
        const shift = Math.sin(time * .47 + index * .83) * (index % 2 ? 32 : 20);
        rect(ctx, x + shift, y, width, height, rgba(index % 2 ? ink : accent, alpha));
        if (index % 2) rect(ctx, x + width + shift + 11, y, Math.min(20, 218 - x - width), height, rgba(glaze, .71));
      });
      return;
    }
    case "storm": {
      ctx.save();
      ctx.translate(0, -63);
      ctx.scale(.72, .72);
      constructiveCloud(ctx, palette, time);
      ctx.restore();
      const pulse = .74 + .22 * Math.pow(Math.sin(time * 1.2), 8);
      facet(ctx, [[43, -38], [-19, 24], [11, 21], [-49, 103], [44, 37], [15, 42], [68, -41]], rgba(accent, pulse));
      bauhausRain(ctx, palette, time, true);
    }
  }
};

const decoCloudContour = new Path2D("M-202 27 L-172 17-153-4 C-135-23-110-29-92-26 C-90-49-66-72-41-73 C-17-75 2-64 12-50 C40-74 81-64 97-36 C114-40 131-38 144-27 L185 8 213 14 193 23-202 27Z");
const decoCloudFlutes = [
  new Path2D("M-151 13 Q-124-18-86-16 Q-65-16-55 1"),
  new Path2D("M-105 15 Q-98-3-82-1 Q-70 1-67 14"),
  new Path2D("M-83-19 Q-81-50-49-57 Q-15-64 4-33 Q23-6 8 12"),
  new Path2D("M-62-21 Q-55-41-37-40 Q-9-36-6-13 Q-3 1-17 14"),
  new Path2D("M22-39 Q43-56 65-48 Q91-39 91-11 Q87 6 104 14"),
  new Path2D("M31-22 Q52-40 67-25 Q77-17 71-2 Q68 8 75 14"),
  new Path2D("M106-27 Q128-24 146-10 L168 11"),
];

function decoCloud(ctx: Paint, palette: Palette, time: number) {
  const { ink, glaze, accent } = palette;
  const ripple = Math.sin(time * .42) * 10;
  ctx.save();
  ctx.translate(ripple, 0);
  for (let ray = 0; ray < 11; ray++) {
    const angle = Math.PI * (1.11 + ray * .078);
    const x = Math.cos(angle);
    const y = Math.sin(angle);
    const end = 133 + (ray % 2 ? -8 : 9) + ripple * .3;
    line(ctx, [[x * 102, y * 102 + 14], [x * end, y * end + 14]], rgba(accent, .42), ray % 2 ? 1.2 : 2.0);
  }
  fill(ctx, decoCloudContour, rgba(glaze, .56));
  stroke(ctx, decoCloudContour, rgba(ink, .85), 2.3);
  decoCloudFlutes.forEach((path, index) => stroke(ctx, path, rgba(ink, index % 2 ? .63 : .83), index % 2 ? 1.4 : 2.2));
  line(ctx, [[-193, 34], [166, 34], [185, 26]], rgba(ink, .55), 1.7);
  line(ctx, [[-163, 44], [133, 44], [151, 37]], rgba(ink, .40), 1.3);
  line(ctx, [[-120, 54], [103, 54], [120, 48]], rgba(accent, .75), 1.4);
  ctx.restore();
}

function navette(ctx: Paint, y: number, radius: number, ink: string, glaze: string) {
  facet(ctx, [[0, y - radius], [radius * .35, y], [0, y + radius], [-radius * .35, y]], ink);
  facet(ctx, [[0, y - radius], [radius * .35, y], [0, y + radius]], glaze);
}

function decoSnow(ctx: Paint, size: number, palette: Palette, alpha: number) {
  ctx.save();
  ctx.scale(size, size);
  for (let arm = 0; arm < 6; arm++) {
    ctx.rotate(Math.PI / 3);
    line(ctx, [[0, -4], [0, -40]], rgba(palette.ink, alpha * .88), 1.55);
    line(ctx, [[-8, -23], [0, -31], [8, -23]], rgba(palette.ink, alpha * .78), 1.2);
    navette(ctx, -48, 9, rgba(palette.accent, alpha), rgba(palette.glaze, alpha * .85));
  }
  disk(ctx, 0, 0, 5.1, rgba(palette.ink, alpha));
  ctx.restore();
}

function decoRain(ctx: Paint, palette: Palette, time: number, storm: boolean) {
  for (let lane = -6; lane <= 6; lane++) {
    const start = ((time * (.24 + Math.abs(lane) * .019) + Math.abs(lane) * .27) % 1);
    const y = (storm ? 53 : -96) + start * (storm ? 70 : 187);
    const x = lane * (20 + start * 8);
    const alpha = Math.sin(Math.PI * start);
    const width = Math.abs(lane) % 3 === 0 ? 10 : 6.4;
    line(ctx, [[x - lane * .20, y - width - 21], [x, y - width - 3]], rgba(palette.ink, alpha * .39), 1.35);
    ctx.save();
    ctx.translate(x, 0);
    navette(ctx, y, width, rgba(palette.ink, alpha * .85), rgba(palette.accent, alpha));
    ctx.restore();
  }
}

const paintDeco: WeatherPreviewStyle["paint"] = (ctx, kind, day, time, palette) => {
  const { ink, accent, glaze } = palette;
  switch (kind) {
    case "clear": {
      const glow = .82 + .16 * Math.sin(time * .86);
      for (let ray = 0; ray < 19; ray++) {
        const angle = Math.PI * (1 + ray / 18);
        const inner = 76;
        const outer = 145 + (ray % 2 ? -16 : 14) + ((ray + 1) % 3 === 0 ? 7 : 0);
        const x = Math.cos(angle);
        const y = Math.sin(angle);
        line(ctx, [[x * inner, y * inner + 29], [x * outer, y * outer * .91 + 29]], rgba(accent, glow * .83), ray % 2 ? 1.5 : 3.4);
      }
      const face = new Path2D();
      face.arc(0, 28, 62, Math.PI, Math.PI * 2);
      face.closePath();
      if (day) fill(ctx, face, rgba(accent, .62));
      else {
        ctx.save();
        ctx.translate(2, -14);
        ctx.rotate(-.43);
        ctx.scale(.59, .59);
        fill(ctx, bauhausMoon, rgba(accent, 1));
        ctx.restore();
      }
      arc(ctx, 0, 28, 64, Math.PI, Math.PI * 2, rgba(ink, .72), 1.75);
      line(ctx, [[-142, 32], [-109, 47], [109, 47], [142, 32]], rgba(ink, .85), 2.6);
      line(ctx, [[-103, 54], [-89, 65], [89, 65], [103, 54]], rgba(ink, .58), 1.6);
      line(ctx, [[-68, 72], [68, 72]], rgba(accent, .91), 3.1);
      return;
    }
    case "cloudy":
      decoCloud(ctx, palette, time);
      return;
    case "rain":
      decoRain(ctx, palette, time, false);
      return;
    case "snow": {
      const flakes: readonly [number, number, number][] = [[-143, 33, .69], [1, -16, 1.25], [142, 49, .72], [105, -78, .44], [-93, -70, .39]];
      flakes.forEach(([x, y, size], index) => {
        ctx.save();
        ctx.translate(x, y + Math.sin(time * .69 + index) * 11);
        ctx.rotate(time * (index % 2 ? .08 : -.07));
        decoSnow(ctx, size, palette, index === 1 ? .96 : .65);
        ctx.restore();
      });
      return;
    }
    case "fog": {
      const midline = Math.sin(time * .41) * 25;
      for (let band = 0; band < 7; band++) {
        const x = midline * (band % 2 ? -1 : 1);
        const y = -70 + band * 22;
        const span = 106 + Math.sin((band + 1) * Math.PI / 8) * 126;
        const ribbon = new Path2D();
        ribbon.moveTo(-span + x, y + 4);
        ribbon.bezierCurveTo(-span * .64 + x, y - 39, -13 + x, y + 29, span * .44 + x, y - 6);
        ribbon.quadraticCurveTo(span * .75 + x, y - 27, span + x, y - 10);
        stroke(ctx, ribbon, rgba(band % 2 ? ink : accent, band > 4 ? .31 : .68), band % 2 ? 3.0 : 1.3);
        if (band % 2 === 0) disk(ctx, x + span + 8, y - 10, 1.75, rgba(ink, .56));
      }
      return;
    }
    case "storm": {
      ctx.save();
      ctx.translate(0, -61);
      ctx.scale(.77, .77);
      decoCloud(ctx, palette, time);
      ctx.restore();
      const glow = .71 + .29 * Math.pow(Math.sin(time * .77), 10);
      const zigzag: Point[] = [[37, -37], [-23, 14], [13, 14], [-34, 85], [48, -1], [7, -1], [51, -37]];
      facet(ctx, zigzag, rgba(accent, glow));
      line(ctx, [[-69, 48], [-108, 76], [-143, 76]], rgba(glaze, .94), 3.5);
      line(ctx, [[70, 31], [103, 64], [145, 64]], rgba(glaze, .94), 3.5);
      decoRain(ctx, palette, time, true);
    }
  }
};

const pixelCloud = [
  "........hhhh...........",
  "......hhllllhh..hhh....",
  "..hhhhlllllllhhhllhh...",
  ".hllllllmlmlllllllmhh..",
  "hllllmmmllllmmmmmmmh...",
  ".mmmmmmmlmmmmmmmmmmmmh.",
  "..hmmmmmmmmmmmdddmmmmm.",
  "....ddmdmddmdmdddddd...",
  "......d.d..........d...",
];
const pixelSun = [
  "....hhhhh....", "..hhhhhhlhh..", ".hhllllllmhh.", "hllllmlmmmmlh",
  "hlllmmmmmmmmh", "hlmmmmmmmmmmh", "hlmmmmmmmmmdh", "hmmmmmmmmmddh",
  "hmmdmddmmdddh", ".hmddddddddh.", "..hddddddhh..", "....hhhhh....",
];
const pixelMoon = [
  "...hh.....", "..hlh.....", ".hlh......", "hllh......", "hlld......",
  "hllmd.....", "hlllmd....", ".hllllmddh", ".hmllllmh.", "..hmmmhh..", "....hh....",
];
const pixelFlake = [
  "...m...m...", "..m.m.m.m..", ".....m.....", "m..m.m.m..m", ".mm.mmm.mm.",
  "..mmmmmmm..", ".mm.mmm.mm.", "m..m.m.m..m", ".....m.....", "..m.m.m.m..", "...m...m...",
];
const pixelBolt = [
  ".......hhhh", "......hmmmh", ".....hmmmh.", "....hmmmh..", "...hmmmhh..",
  "..hmmmmh...", ".hmmmmmmh..", "hhhhmmmmh..", "...hmmmh...", "..hmmmh....",
  "..hmmh.....", ".hmmh......", ".hmh.......", "hh.........",
];

function sprite(ctx: Paint, pixels: readonly string[], x: number, y: number, unit: number, tones: Record<string, string>) {
  const left = Math.round(x / unit) * unit;
  const top = Math.round(y / unit) * unit;
  pixels.forEach((row, index) => {
    for (let column = 0; column < row.length;) {
      const mark = row[column];
      let end = column + 1;
      while (end < row.length && row[end] === mark) end++;
      if (mark !== ".") rect(ctx, left + column * unit, top + index * unit, (end - column) * unit, unit, tones[mark]);
      column = end;
    }
  });
}

function chunkierCloud(ctx: Paint, palette: Palette, time: number, storm: boolean) {
  const tones = {
    h: rgba(palette.ink, .86),
    l: rgba(palette.glaze, .87),
    m: rgba(mix(palette.glaze, palette.ink, storm ? .70 : .39), .94),
    d: rgba(palette.ink, .73),
  };
  const offset = 4 * Math.round(Math.sin(time * .39) * 4);
  sprite(ctx, pixelCloud, -202 - offset, -54 - (storm ? 43 : 0), 6, { ...tones, h: rgba(palette.ink, .41) });
  sprite(ctx, pixelCloud, -129 + offset, -42 - (storm ? 43 : 0), 12, tones);
  sprite(ctx, pixelCloud, 86 - offset, 29 - (storm ? 43 : 0), 6, { ...tones, h: rgba(palette.ink, .48) });
}

function pixelRain(ctx: Paint, palette: Palette, time: number, storm: boolean) {
  const count = storm ? 9 : 19;
  for (let i = 0; i < count; i++) {
    const [a, b, size, speed] = precipitation[i];
    const cycle = (b + time * (.21 + speed * .17)) % 1;
    const x = 9 * Math.round((-202 + a * 404 - cycle * 32) / 9);
    const y = 9 * Math.round(((storm ? 49 : -125) + cycle * (storm ? 70 : 226)) / 9);
    const alpha = Math.sin(cycle * Math.PI) * (.40 + .54 * size);
    rect(ctx, x + 9, y - 9, 7, 9, rgba(palette.accent, alpha * .49));
    rect(ctx, x, y, 8, 13 + Math.round(size * 6), rgba(palette.ink, alpha));
    if (size > .56) rect(ctx, x - 9, y + 17, 8, 11, rgba(palette.ink, alpha * .56));
  }
}

const paintPixel: WeatherPreviewStyle["paint"] = (ctx, kind, day, time, palette) => {
  const { ink, accent, glaze } = palette;
  switch (kind) {
    case "clear": {
      const offset = 8 * Math.round(Math.sin(time * .58) * 1.2);
      const tones = { h: rgba(ink, .94), l: rgba(glaze, .95), m: rgba(accent, 1), d: rgba(ink, .76) };
      sprite(ctx, day ? pixelSun : pixelMoon, day ? -66 : -51, -80 + offset, 12, tones);
      for (let mark = 0; mark < 8; mark++) {
        const a = mark * Math.PI / 4;
        const x = 8 * Math.round(Math.cos(a) * 16);
        const y = 8 * Math.round(Math.sin(a) * 13);
        const alpha = .45 + .4 * Math.sin(time * 1.2 + mark) ** 2;
        rect(ctx, x, y, mark % 2 ? 9 : 13, mark % 2 ? 9 : 13, rgba(accent, alpha));
        if (mark % 2) rect(ctx, x - 4, y + 4, 17, 3, rgba(ink, alpha * .68));
      }
      return;
    }
    case "cloudy":
      chunkierCloud(ctx, palette, time, false);
      return;
    case "rain":
      pixelRain(ctx, palette, time, false);
      return;
    case "snow": {
      for (let i = 0; i < 16; i++) {
        const [a, b, size, speed] = precipitation[i];
        const cycle = (b + time * (.041 + speed * .032)) % 1;
        const x = 8 * Math.round((-207 + a * 401 + Math.sin(time * 1.2 + i) * 12) / 8);
        const y = 8 * Math.round((-112 + cycle * 211) / 8);
        const alpha = Math.sin(cycle * Math.PI) * (.35 + size * .6);
        if (i % 4 === 0) {
          sprite(ctx, pixelFlake, x - 18, y - 18, size > .5 ? 4 : 3, { m: rgba(ink, alpha) });
        } else {
          rect(ctx, x, y, size > .4 ? 8 : 4, size > .4 ? 8 : 4, rgba(accent, alpha));
        }
      }
      return;
    }
    case "fog": {
      for (let y = -7; y <= 7; y++) {
        const wave = Math.round(Math.sin(time * .7 + y * .7) * 3);
        for (let x = -20; x <= 20; x++) {
          const center = Math.sin((x - wave) * .19) * 2.7 + wave * .13;
          const fade = Math.max(0, 1 - Math.abs(y - center) * .24 - Math.abs(x) * .023);
          const dither = ((x + 20) * 5 + (y + 7) * 7) % 17 / 16;
          if (fade > dither) rect(ctx, x * 10, y * 10, 9, 8, rgba(y % 3 ? ink : accent, fade * .79));
        }
      }
      return;
    }
    case "storm": {
      chunkierCloud(ctx, palette, time, true);
      const alpha = .72 + .27 * Math.pow(Math.sin(Math.floor(time * 5) * .23), 12);
      sprite(ctx, pixelBolt, -37, -16, 8, { h: rgba(ink, alpha), m: rgba(accent, alpha) });
      pixelRain(ctx, palette, time, true);
    }
  }
};

export const modernWeatherStyles: readonly WeatherPreviewStyle[] = [
  {
    id: "bauhaus", name: "包豪斯", detail: "德国现代主义 · 几何构成", position: [513, 226], frameScale: .097,
    paint: paintBauhaus,
    trim(ctx, { ink, accent, glaze }) {
      rect(ctx, 6, 101, 4, 36, rgba(ink, .88));
      rect(ctx, 6, 139, 58, 7, rgba(accent, .91));
      rect(ctx, 9, 149, 32, 4, rgba(ink, .56));
      rect(ctx, 135, 139, 17, 7, rgba(glaze, 1));
      disk(ctx, 149, 128, 4.1, rgba(ink, .87));
    },
  },
  {
    id: "art-deco", name: "装饰艺术", detail: "二十世纪 · 放射刻线", position: [525, 218], frameScale: .098,
    paint: paintDeco,
    trim(ctx, { ink, accent }) {
      line(ctx, [[8, 111], [8, 129], [27, 149], [56, 149], [64, 155], [95, 155], [103, 149], [133, 149], [152, 129], [152, 110]], rgba(ink, .86), 2.3);
      line(ctx, [[13, 119], [13, 129], [27, 143], [58, 143], [67, 149], [92, 149], [101, 143], [133, 143], [147, 129], [147, 120]], rgba(accent, .93), 1.5);
    },
  },
  {
    id: "retro-pixel", name: "复古像素", detail: "掌机年代 · 点阵天气", position: [507, 211], frameScale: .101,
    paint: paintPixel,
    trim(ctx, { ink, accent, glaze }) {
      rect(ctx, 5, 102, 6, 27, rgba(ink, .88));
      rect(ctx, 10, 129, 7, 12, rgba(accent, .94));
      rect(ctx, 17, 141, 12, 7, rgba(ink, .91));
      rect(ctx, 29, 147, 28, 6, rgba(ink, .75));
      rect(ctx, 117, 147, 13, 6, rgba(glaze, 1));
      rect(ctx, 130, 141, 17, 7, rgba(accent, .94));
      rect(ctx, 147, 132, 6, 10, rgba(ink, .88));
    },
  },
];
