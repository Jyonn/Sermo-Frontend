import type { WeatherKind, WeatherStyle } from "../lib/cityWeather";

type Paint = CanvasRenderingContext2D;
type Point = readonly [number, number];
type Color = readonly [number, number, number];
type SkyPalette = { paper: Color; ink: Color; glaze: Color; accent: Color };
type Atmosphere = (ctx: Paint, kind: WeatherKind, day: boolean, time: number, palette: SkyPalette) => void;

export type WeatherArtRecipe = {
  id: string;
  position?: Point;
  frameScale?: number;
  paint: Atmosphere;
  trim: (ctx: Paint, palette: SkyPalette) => void;
};

export const weatherCanvasSize = { width: 900, height: 540 };
export const weatherFrameSize = 160;

const palettes: Record<WeatherKind, { day: SkyPalette; night: SkyPalette }> = {
  clear: {
    day: { paper: [250, 239, 221], ink: [131, 64, 46], glaze: [238, 176, 133], accent: [178, 75, 49] },
    night: { paper: [39, 37, 49], ink: [212, 190, 159], glaze: [116, 98, 115], accent: [247, 222, 170] },
  },
  cloudy: {
    day: { paper: [233, 236, 237], ink: [63, 81, 97], glaze: [176, 189, 201], accent: [126, 151, 171] },
    night: { paper: [37, 48, 61], ink: [181, 199, 215], glaze: [90, 110, 130], accent: [138, 163, 188] },
  },
  rain: {
    day: { paper: [224, 237, 228], ink: [40, 98, 91], glaze: [161, 195, 181], accent: [88, 144, 125] },
    night: { paper: [32, 50, 47], ink: [142, 195, 176], glaze: [65, 112, 102], accent: [102, 163, 151] },
  },
  snow: {
    day: { paper: [241, 238, 248], ink: [98, 86, 136], glaze: [197, 188, 222], accent: [137, 124, 183] },
    night: { paper: [51, 46, 67], ink: [217, 206, 241], glaze: [115, 105, 148], accent: [177, 165, 221] },
  },
  fog: {
    day: { paper: [242, 236, 222], ink: [113, 100, 82], glaze: [207, 195, 174], accent: [162, 139, 110] },
    night: { paper: [52, 47, 43], ink: [197, 185, 166], glaze: [111, 102, 91], accent: [166, 147, 119] },
  },
  storm: {
    day: { paper: [215, 222, 237], ink: [57, 66, 104], glaze: [147, 156, 191], accent: [136, 87, 43] },
    night: { paper: [30, 35, 54], ink: [170, 178, 218], glaze: [79, 90, 137], accent: [243, 192, 107] },
  },
};

function weatherPalette(kind: WeatherKind, day: boolean) {
  return palettes[kind][day ? "day" : "night"];
}

function rgba(color: Color, alpha: number) {
  return `rgba(${color.join(",")},${alpha})`;
}

function randomPoints(count: number, seed: number) {
  const next = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  return Array.from({ length: count }, () => [next(), next(), next(), next()] as const);
}

const grain = randomPoints(7200, 308);
const weatherMarks = randomPoints(39, 918);

function fill(ctx: Paint, path: Path2D, color: string | CanvasGradient) {
  ctx.fillStyle = color;
  ctx.fill(path);
}

function stroke(ctx: Paint, path: Path2D, color: string | CanvasGradient, width: number) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke(path);
}

function disk(ctx: Paint, x: number, y: number, radius: number, color: string | CanvasGradient) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
}

function ellipse(x: number, y: number, rx: number, ry: number, angle: number) {
  const path = new Path2D();
  path.ellipse(x, y, rx, ry, angle, 0, 2 * Math.PI);
  return path;
}

function bleed(ctx: Paint, x: number, y: number, width: number, height: number, angle: number, ink: Color, alpha: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(width, height);
  const diffusion = ctx.createRadialGradient(-.23, -.2, .07, 0, 0, 1);
  diffusion.addColorStop(0, rgba(ink, alpha));
  diffusion.addColorStop(.43, rgba(ink, alpha * .81));
  diffusion.addColorStop(.73, rgba(ink, alpha * .40));
  diffusion.addColorStop(1, rgba(ink, 0));
  disk(ctx, 0, 0, 1, diffusion);
  ctx.restore();
}

function line(ctx: Paint, points: readonly Point[], color: string, width: number) {
  const path = new Path2D();
  points.forEach(([x, y], i) => i ? path.lineTo(x, y) : path.moveTo(x, y));
  stroke(ctx, path, color, width);
}

export { rgba, randomPoints as points, fill, stroke, disk, line };

const inkCloud = new Path2D("M-207 12 Q-173-6-146-3 C-137-39-105-53-78-41 C-70-74-42-99-4-88 C17-91 37-74 45-57 C87-76 118-36 113-19 Q166-23 187 9 Q210 40 150 43 Q85 51 49 44 Q14 58-47 50 Q-109 61-159 43 Q-206 38-207 12Z");
const inkPigment = new Path2D("M-173 19 C-142 16-141-11-116-19 C-88-21-95-41-70-51 C-47-54-49-70-14-70 C18-69 25-47 43-42 C77-48 97-32 95-13 C122-10 159-11 172 14 C125 23 148 29 70 32 C35 43-15 29-43 39 C-95 44-138 25-173 19Z");

function wetCloud(ctx: Paint, color: Color, opacity: number) {
  bleed(ctx, 1, -7, 240, 96, -.04, color, opacity * .76);
  const wash = ctx.createLinearGradient(-14, -92, 14, 55);
  wash.addColorStop(0, rgba(color, opacity * .59));
  wash.addColorStop(.5, rgba(color, opacity * .37));
  wash.addColorStop(1, rgba(color, 0));
  fill(ctx, inkCloud, wash);
  ctx.save();
  ctx.clip(inkPigment);
  bleed(ctx, -45, -32, 166, 74, .07, color, opacity * .56);
  bleed(ctx, 66, 0, 131, 56, -.13, color, opacity * .45);
  bleed(ctx, -94, 18, 107, 28, .14, color, opacity * .33);
  ctx.restore();
}

const inkBolt = new Path2D("M22-6 3 36 20 32-15 92 0 49-17 51Z");

const paintInk: Atmosphere = (ctx, kind, day, time, { ink, accent, paper }) => {
  const breath = Math.sin(time * .27);
  if (kind === "clear") {
    bleed(ctx, 22, -13, 105 + breath * 8, 105 + breath * 8, -.08, accent, .23);
    const pigment = ctx.createRadialGradient(-4, -45, 8, 22, -13, 69);
    pigment.addColorStop(0, rgba(accent, .91));
    pigment.addColorStop(.82, rgba(accent, .70));
    pigment.addColorStop(1, rgba(accent, .40));
    disk(ctx, 22, -13, 69, pigment);
    for (const [x, y, size, light] of weatherMarks) {
      disk(ctx, 22 + Math.cos(x * Math.PI * 2) * 64 * y, -13 + Math.sin(x * Math.PI * 2) * 64 * y,
        .5 + size * 2, rgba(paper, light * (day ? .28 : .22)));
    }
    return;
  }
  if (kind === "cloudy" || kind === "storm") {
    const storm = kind === "storm";
    ctx.save();
    ctx.translate(breath * 24, storm ? -45 : 0);
    wetCloud(ctx, ink, storm ? .86 : .68);
    ctx.restore();
    bleed(ctx, -174 - breath * 13, 63, 148, 18, -.08, ink, .21);
    if (!storm) {
      bleed(ctx, 106 + breath * 14, 80, 122, 16, -.05, ink, .13);
      return;
    }
    fill(ctx, inkBolt, rgba(accent, .53 + .36 * flash(time)));
  }
  if (kind === "fog") {
    bleed(ctx, -104 + breath * 29, -37, 240, 47, -.12, ink, .23);
    bleed(ctx, 64 - breath * 19, 13, 232, 35, -.14, ink, .37);
    bleed(ctx, -95 + breath * 24, 55, 180, 21, -.06, ink, .16);
    return;
  }

  const snow = kind === "snow";
  weatherMarks.forEach(([a, b, c, d]) => {
    const fall = (b + time * (snow ? .025 : .25) * (.75 + d)) % 1;
    const x = -228 + a * 416 + Math.sin(time * .54 + b * 9) * 13;
    const y = -109 + fall * 246;
    const fade = Math.sin(fall * Math.PI);
    if (snow) {
      disk(ctx, x, y, 1.2 + c * c * 6.2, rgba(ink, fade * (.17 + c * .38)));
      return;
    }
    const length = 18 + c * 58;
    const streak = ctx.createLinearGradient(x, y, x - length * .42, y + length);
    streak.addColorStop(0, rgba(ink, 0));
    streak.addColorStop(.6, rgba(ink, fade * .50));
    streak.addColorStop(1, rgba(ink, fade * .14));
    const path = new Path2D();
    path.moveTo(x, y);
    path.quadraticCurveTo(x - length * .1, y + length * .54, x - length * .42, y + length);
    stroke(ctx, path, streak, 1.1 + c * 3);
  });
};

const gongbiOuter = new Path2D("M-229 70 C-178 63-156 35-112 28 C-130 8-116-17-92-16 C-95-44-73-61-45-59 C-50-89-12-105 13-83 C25-72 29-58 23-45 C49-65 90-49 89-16 C115-23 127-4 124 17 C146 30 188 13 221-8 C212 10 183 35 143 40 C101 49 62 28 26 43 C-32 67-153 90-229 70Z");
const gongbiLines = [
  new Path2D("M-188 73 C-137 60-95 46-67 42 C-39 37-25 21-35 7 C-47-10-68 6-53 16"),
  new Path2D("M-104 34 C-86 37-57 44-47 21 C-39 4-58-17-77-7"),
  new Path2D("M-84-15 C-60-27-32-17-21 5 C-9 25-25 39-37 44"),
  new Path2D("M-56-52 C-27-48-8-32-9-11 C-11 7 12 15 24 1 C33-9 30-22 19-23"),
  new Path2D("M-1-86 C13-71 13-56 4-42 C-9-24-7-14 3-10"),
  new Path2D("M36-38 C59-36 66-14 54 1 C41 17 48 28 61 31 C73 35 86 27 80 15"),
  new Path2D("M83-12 C75 2 92 5 104 14 C111 21 109 28 101 32"),
  new Path2D("M-141 80 C-56 88 3 57 69 54 C113 52 162 66 207 38"),
  new Path2D("M-66 98 C-8 94 31 74 82 68 C111 65 137 71 163 65"),
];

function contourCloud(ctx: Paint, ink: Color, glaze: Color, shift: number) {
  ctx.save();
  ctx.translate(shift, -12);
  ctx.rotate(-.11);
  fill(ctx, gongbiOuter, rgba(glaze, .31));
  stroke(ctx, gongbiOuter, rgba(ink, .79), 2.1);
  gongbiLines.forEach((path, index) => stroke(ctx, path, rgba(ink, index < 7 ? .62 : .37), index < 7 ? 1.45 : 1.16));
  ctx.restore();
}

const fineFog = [
  new Path2D("M-273 32 C-198 4-135 72-53 29 S95-45 187-10 C210 1 229 3 259-5"),
  new Path2D("M-252 56 C-162 33-114 91-18 52 S113-17 169 7"),
  new Path2D("M-186 72 C-82 110 18 67 55 54 C121 30 171 51 220 42"),
  new Path2D("M-119 21 C-43 22 24-35 87-38 C151-43 180-16 215-16"),
];

const snowLines = (() => {
  const branches = new Path2D();
  const arm = new Path2D("M0 0 V-1 M-.33-.78 0-.51 .33-.78");
  for (let i = 0; i < 6; i++) {
    branches.addPath(arm, new DOMMatrix().rotate(i * 60));
  }
  return branches;
})();

const paintGongbi: Atmosphere = (ctx, kind, day, time, { ink, glaze, accent }) => {
  const breeze = Math.sin(time * .35);
  if (kind === "clear") {
    const arc = new Path2D();
    arc.arc(27, -11, 79, .18, 5.92);
    stroke(ctx, arc, rgba(ink, .72), 1.6);
    stroke(ctx, ellipse(27, -11, 97 + 4 * breeze, 97 + 4 * breeze, 0), rgba(ink, .24), 1.05);
    for (let index = 0; index < 15; index++) {
      const angle = index * Math.PI * 2 / 15 + time * .026;
      const inner = 112;
      const outer = index % 3 === 0 ? 139 : 125;
      line(ctx, [[27 + Math.cos(angle) * inner, -11 + Math.sin(angle) * inner],
        [27 + Math.cos(angle) * outer, -11 + Math.sin(angle) * outer]], rgba(ink, .53), 1.7);
    }
    const crescent = new Path2D("M46-64 C-12-57-25 34 39 43 C-39 55-54-71 46-64Z");
    if (day) fill(ctx, ellipse(27, -11, 63, 63, 0), rgba(accent, .15));
    else fill(ctx, crescent, rgba(accent, .73));
    return;
  }
  if (kind === "cloudy" || kind === "storm") {
    contourCloud(ctx, ink, glaze, breeze * 12);
    if (kind === "cloudy") return;
    line(ctx, [[64, 44], [45, 80], [63, 76], [28, 120], [35, 96]], rgba(accent, .66 + .30 * flash(time)), 2.5);
  }
  if (kind === "fog") {
    fineFog.forEach((path, index) => {
      ctx.save();
      ctx.translate(breeze * (index % 2 ? 23 : -18), index * 9);
      stroke(ctx, path, rgba(ink, .57 - index * .09), 1.65);
      ctx.restore();
    });
    return;
  }
  if (kind === "snow") {
    weatherMarks.slice(0, 12).forEach(([x, y, scale, turn], index) => {
      ctx.save();
      ctx.translate(-226 + x * 443 + breeze * (index % 2 ? 15 : -13), -123 + ((y + time * .027) % 1) * 259);
      ctx.rotate(turn * Math.PI + time * .07);
      const radius = 8 + scale * 15;
      ctx.scale(radius, radius);
      stroke(ctx, snowLines, rgba(ink, .47 + scale * .38), 1.28 / radius);
      ctx.restore();
    });
    return;
  }
  for (let index = 0; index < 17; index++) {
    const [x, y, size, speed] = weatherMarks[index];
    const step = (y + time * (.10 + speed * .053)) % 1;
    const px = -230 + index * 28;
    const py = (kind === "storm" ? 55 : -122) + step * (kind === "storm" ? 105 : 235);
    const length = 34 + size * 52;
    const opacity = Math.sin(step * Math.PI) * (.27 + size * .48);
    line(ctx, [[px, py], [px + 2, py + length * .75]], rgba(ink, opacity), 1.6);
    disk(ctx, px + 2, py + length + x * 5, 1.65, rgba(ink, opacity));
  }
};

const woodIslands = [
  new Path2D("M-228-45 Q-221-66-198-67 Q-190-90-165-89 Q-152-103-130-90 Q-106-94-100-72 Q-73-66-82-45 Q-70-20-100-17 Q-110 3-135-7 Q-164 16-186-5 Q-218 2-220-18 Q-243-28-228-45Z"),
  new Path2D("M-154 66 Q-161 48-130 38 Q-113 19-94 24 Q-78 8-59 7 Q-69-17-49-28 Q-35-55-2-50 Q21-77 48-53 Q71-68 89-50 Q111-63 132-51 Q156-55 167-36 Q197-32 178-3 Q189 22 159 25 Q151 47 126 43 Q103 60 76 54 Q65 81 43 75 Q26 100-10 96 Q-40 122-64 101 Q-102 117-115 94 Q-153 94-154 66Z"),
  new Path2D("M132 73 Q128 59 157 58 Q166 34 185 40 Q196 19 218 31 Q242 30 243 48 Q260 63 230 73 Q221 91 198 90 Q183 108 160 104 Q125 108 132 73Z"),
];

const groovesBySpacing = new Map<number, Path2D>();

function woodGrooves(spacing: number) {
  const cached = groovesBySpacing.get(spacing);
  if (cached) return cached;
  const grooves = new Path2D();
  for (let y = -260; y <= 260; y += spacing) {
    const wobble = Math.sin(y * .083) * 9;
    grooves.moveTo(-340, y);
    grooves.bezierCurveTo(-152, y + 58 + wobble, 50, y - 70 + wobble, 334, y + 3);
  }
  groovesBySpacing.set(spacing, grooves);
  return grooves;
}

function carved(ctx: Paint, shape: Path2D, ink: string, cut: string, angle: number, spacing: number) {
  fill(ctx, shape, ink);
  ctx.save();
  ctx.clip(shape);
  ctx.rotate(angle);
  stroke(ctx, woodGrooves(spacing), cut, 1.65);
  ctx.restore();
}

const woodFog = [
  new Path2D("M-265 14 Q-157-69-98-72 Q-28-83 29-106 Q93-130 153-112 Q193-95 230-128 Q186-60 104-62 Q36-58-31-38 Q-88-24-105-26 Q-172-33-265 14Z"),
  new Path2D("M-236 62 Q-138-5-59 5 Q-22 5 33-25 Q69-41 100-36 Q132-32 169-42 Q124-4 80 0 Q56-1 15 22 Q-41 58-104 42 Q-145 33-236 62Z"),
  new Path2D("M-123 121 Q-61 55-10 77 Q22 83 66 45 Q130-6 231 10 Q181 33 140 53 Q72 104 26 109 Q-48 98-123 121Z"),
];

const woodFlare = new Path2D("M-109-5-144-3-111 17-147 31-98 36-122 62-69 53-68 82-32 68-17 105 12 77 39 98 47 68 86 85 87 52 126 57 113 30 154 19 123 4 151-19 107-21 126-56 71-45 69-82 37-69 18-104-7-75-39-92-52-66-101-76-98-43-134-42Z");
const woodMoon = new Path2D("M37-83 C-45-75-62 45 38 74 C-83 108-132-61-19-88 Q12-99 37-83Z");
const woodBolt = new Path2D("M35 2-49 87-7 81-43 153 51 54 8 62 61-1Z");

const paintWoodcut: Atmosphere = (ctx, kind, day, time, palette) => {
  const ink = rgba(palette.ink, .93);
  const cut = rgba(palette.paper, .91);
  const accent = rgba(palette.accent, 1);
  const sweep = Math.sin(time * .24);
  ctx.rotate(-.23);
  if (kind === "clear") {
    ctx.rotate(sweep * .065);
    carved(ctx, woodFlare, accent, cut, -.32, 7);
    fill(ctx, ellipse(0, 0, 65, 65, 0), cut);
    if (day) fill(ctx, ellipse(0, 0, 57, 57, 0), accent);
    else carved(ctx, woodMoon, accent, cut, -.32, 6);
    return;
  }
  if (kind === "cloudy" || kind === "storm") {
    woodIslands.forEach((shape, index) => {
      ctx.save();
      ctx.translate(sweep * (index === 1 ? 14 : -20), kind === "storm" ? -49 : 0);
      ctx.translate(6, 10);
      fill(ctx, shape, rgba(palette.ink, .19));
      ctx.translate(-6, -10);
      carved(ctx, shape, index === 1 ? ink : rgba(palette.accent, .75), cut, -.13, index === 1 ? 8 : 10);
      ctx.restore();
    });
    if (kind === "cloudy") return;
    carved(ctx, woodBolt, rgba(palette.accent, .72 + flash(time) * .28), cut, .44, 8);
  }
  if (kind === "fog") {
    woodFog.forEach((shape, index) => {
      ctx.save();
      ctx.translate(sweep * (index % 2 ? 25 : -17), 0);
      carved(ctx, shape, ink, cut, -.22, 7 + index * 2);
      ctx.restore();
    });
    return;
  }
  if (kind === "rain") {
    const rings = new Path2D();
    const sites: Point[] = [[-169, -46], [-112, 76], [-53, -109], [6, 16], [105, -58], [164, 61]];
    sites.forEach(([x, y], index) => {
      const crest = (time * .46 + index * .51) % 1;
      const radius = 19 + crest * (index % 2 ? 66 : 49);
      const opacity = Math.sin(crest * Math.PI);
      rings.moveTo(x + 2.3, y);
      rings.arc(x, y, 2.3, 0, Math.PI * 2);
      for (let band = 0; band < 3; band++) {
        const rx = radius - band * 6;
        const arc = new Path2D();
        const end = (index * .84 + band * .68) % 5;
        arc.ellipse(x, y, rx, rx * .77, -.12, end + .42, end + Math.PI * 2);
        stroke(ctx, arc, rgba(palette.ink, opacity * (.69 - band * .12)), band === 0 ? 3.15 : 1.8);
      }
    });
    fill(ctx, rings, rgba(palette.ink, .72));
    return;
  }
  const snow = kind === "snow";
  const mark = snow ? new Path2D("M0-21 5-7 21-10 11 1 18 14 4 10 0 23-6 10-20 13-12 0-19-11-5-7Z")
    : new Path2D("M0-32 Q-3-12-9 5 Q-13 15-7 21 Q0 24 5 14 Q10 2 0-32Z");
  const storm = kind === "storm";
  weatherMarks.slice(0, storm ? 8 : 19).forEach(([x, y, weight, speed], index) => {
    const progress = (y + time * (snow ? .029 : .16) * (.80 + speed)) % 1;
    ctx.save();
    ctx.translate(-235 + x * 475, storm ? 42 + progress * 106 : -128 + progress * 264);
    ctx.rotate(snow ? time * .08 + x * 6 : .25 + x * .36);
    const size = .31 + weight * .65;
    ctx.scale(size, size);
    ctx.globalAlpha = Math.sin(progress * Math.PI) * (.34 + weight * .61);
    if (index % 3 === 0) carved(ctx, mark, ink, cut, .24, 5);
    else fill(ctx, mark, ink);
    ctx.restore();
  });
};

const paperCloud = [
  new Path2D("M-93-14-94-45-71-82-40-97-9-94 18-71 29-106 63-124 101-111 129-81 132-55 167-59 193-40 205-7 194 8-79 18Z"),
  new Path2D("M-206 41-197 8-172-18-137-27-105-13-96-58-67-83-23-82 5-55 10-19 41-24 65-9 83 23 117 19 152 33 168 55 150 67-187 71Z"),
  new Path2D("M-141 85-144 66-117 47-88 52-67 26-42 19-8 30 4 52 39 47 68 65 79 87 125 88 148 108-136 112Z"),
];
const paperFog = [
  new Path2D("M-248-49-160-75-92-70-20-60 72-77 162-74 240-91 218-51 155-36 81-28 23-10-70-24-146-23-217-15Z"),
  new Path2D("M-265 22-180 5-97 24-25 15 26-7 96-4 158-17 237-15 207 15 152 32 65 41 14 64-66 69-145 53-206 63Z"),
  new Path2D("M-178 95-115 79-62 96 12 84 72 61 132 64 173 47 228 41 185 81 117 103 61 112 19 135-64 142-127 126Z"),
];
const paperSun = new Path2D("M6-119 56-108 93-75 108-31 98 18 61 56 13 72-35 62-76 25-92-21-81-70-46-103Z");
const paperMoon = new Path2D("M26-107-4-74-16-28 2 13 41 40 79 37 101 21 88 60 52 89 3 96-50 71-80 34-87-19-68-68-26-101Z");
const paperBolt = new Path2D("M22 32-33 104 2 95-26 155 65 68 23 78 57 36Z");
const paperRain = new Path2D("M0-32 9-2 8 18 0 24-9 19-12 5Z");
const paperSnow = new Path2D("M0-23 18-11 22 6 8 22-11 19-22 4-16-12Z");
const paperSnowHole = new Path2D("M0-12 8-6 11 2 5 10-5 8-10 2-8-6Z");

function paperLayer(ctx: Paint, path: Path2D, color: string, shadow: string) {
  ctx.save();
  ctx.translate(2, 6);
  fill(ctx, path, shadow);
  ctx.restore();
  fill(ctx, path, color);
}

const paintPapercut: Atmosphere = (ctx, kind, day, time, palette) => {
  const shades = [rgba(palette.glaze, 1), rgba(palette.ink, day ? .07 : .46), rgba(palette.accent, .51)];
  const shadow = day ? rgba(palette.ink, .19) : "#100e1b60";
  const storm = kind === "storm";
  const wave = Math.sin(time * .30);
  if (kind === "clear") {
    const shape = day ? paperSun : paperMoon;
    ctx.save();
    ctx.translate(-20, 10 + 8 * wave);
    ctx.rotate(-.13);
    ctx.scale(1.10, 1.10);
    paperLayer(ctx, shape, shades[0], shadow);
    ctx.restore();
    paperLayer(ctx, shape, rgba(palette.accent, 1), shadow);
    return;
  }
  if (kind === "cloudy" || kind === "fog" || storm) {
    const layers = kind === "fog" ? paperFog : paperCloud;
    layers.forEach((path, index) => {
      ctx.save();
      ctx.translate(wave * (index - 1) * 12, storm ? -49 : 0);
      fill(ctx, path, rgba(palette.paper, 1));
      paperLayer(ctx, path, shades[index], shadow);
      ctx.restore();
    });
    if (!storm) return;
    paperLayer(ctx, paperBolt, rgba(palette.accent, .68 + flash(time) * .32), shadow);
  }
  const snow = kind === "snow";
  weatherMarks.slice(0, storm ? 9 : 17).forEach(([x, y, size, speed], index) => {
    const progress = (y + time * (snow ? .039 : .21) * (.74 + speed)) % 1;
    ctx.save();
    ctx.translate(-204 + x * 411 + wave * (index % 2 ? 15 : -11), storm ? 63 + progress * 108 : -137 + progress * 280);
    ctx.rotate(snow ? x * 3 + time * .13 : .21 - x * .20);
    ctx.scale(.32 + size * .57, .32 + size * .57);
    ctx.globalAlpha = Math.sin(progress * Math.PI);
    if (snow) {
      paperLayer(ctx, paperSnow, shades[index % 2 ? 0 : 2], shadow);
      fill(ctx, paperSnowHole, rgba(palette.paper, 1));
    } else {
      paperLayer(ctx, paperRain, shades[index % 2 ? 0 : 2], shadow);
    }
    ctx.restore();
  });
};

function flash(time: number) {
  const phase = (time + 1) % 11;
  return phase < .83 ? Math.sin(Math.PI * phase / .83) : 0;
}

export function paintWeatherScene(ctx: Paint, kind: WeatherKind, daylight: boolean) {
  const { width, height } = weatherCanvasSize;
  const { paper, ink } = weatherPalette(kind, daylight);
  ctx.fillStyle = rgba(paper, 1);
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = rgba(ink, daylight ? .083 : .061);
  for (const [x, y, density, fibre] of grain) {
    const size = .24 + density * 1.2;
    ctx.fillRect(x * width, y * height, size + fibre * .85, size * .64);
  }
}

const inkTrim = new Path2D("M7 88 Q4 121 18 139 Q32 157 78 151 M147 84 Q156 120 139 139 Q125 152 107 151");
const carvedTrim = new Path2D("M5 88 12 91 12 121 21 139 40 149 68 149 73 154 36 154 16 145 5 123Z M149 94 155 92 154 126 140 145 122 153 94 154 99 149 122 148 136 139 147 122Z");
const drawnTrim = new Path2D("M8 92 8 118 Q8 152 40 152 H77 M12 108 V123 Q12 148 43 148 H62 M150 84 V117 Q150 152 119 152 H100 M146 99 V119 Q146 146 121 148");
const cutTrim = new Path2D("M5 91 11 97 13 121 23 139 40 147 72 147 67 154 35 154 17 146 6 127Z M152 89 156 95 156 123 147 142 129 153 103 153 109 146 128 146 142 135 148 118Z");

const styles: Record<WeatherStyle, WeatherArtRecipe> = {
  "weather-ink": {
    id: "weather-ink", paint: paintInk, position: [493, 206], frameScale: .098,
    trim(ctx, { ink }) {
      stroke(ctx, inkTrim, rgba(ink, .61), 2.3);
      stroke(ctx, inkTrim, rgba(ink, .14), 5.2);
    },
  },
  "weather-print": {
    id: "weather-print", paint: paintWoodcut, position: [478, 227], frameScale: .089,
    trim: (ctx, { ink, paper }) => carved(ctx, carvedTrim, rgba(ink, .92), rgba(paper, .87), -.53, 3),
  },
  "weather-paper": {
    id: "weather-paper", paint: paintGongbi, position: [560, 231], frameScale: .092,
    trim: (ctx, { ink }) => stroke(ctx, drawnTrim, rgba(ink, .86), 1.65),
  },
  "weather-pixel": {
    id: "weather-pixel", paint: paintPapercut, position: [520, 213], frameScale: .105,
    trim: (ctx, { ink, accent }) => paperLayer(ctx, cutTrim, rgba(accent, .91), rgba(ink, .23)),
  },
};

export function weatherArt(style: WeatherStyle | WeatherArtRecipe) {
  return typeof style === "string" ? styles[style] : style;
}

export function paintWeatherFrame(ctx: Paint, style: WeatherArtRecipe, kind: WeatherKind, daylight: boolean) {
  style.trim(ctx, weatherPalette(kind, daylight));
}

export function paintWeatherMotion(ctx: Paint, style: WeatherArtRecipe, kind: WeatherKind, daylight: boolean, seconds: number, frame: boolean) {
  const { paint, position = [510, 218], frameScale = .095 } = style;
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  if (frame) {
    ctx.translate(132, 22);
    ctx.scale(frameScale, frameScale);
  } else {
    ctx.translate(...position);
  }
  paint(ctx, kind, daylight, seconds, weatherPalette(kind, daylight));
  ctx.restore();
}
