import { disk, fill, line, mix, points, rgba, stroke, type WeatherPreviewStyle } from "./weatherStylePaint";

type Painter = WeatherPreviewStyle["paint"];
type Trim = WeatherPreviewStyle["trim"];
type SkyPalette = Parameters<Painter>[4];
type Paint = CanvasRenderingContext2D;

const tau = Math.PI * 2;
const grains = points(42, 729);

function fallingTime(time: number, speed: number, offset: number) {
  return (time * speed + offset) % 1;
}

function strike(time: number) {
  const phase = (time + 1.7) % 9;
  return phase < .8 ? .62 + Math.sin(phase / .8 * Math.PI) * .3 : .62;
}

function oval(x: number, y: number, width: number, height: number, angle = 0) {
  const path = new Path2D();
  path.ellipse(x, y, width, height, angle, 0, tau);
  return path;
}

function crescent(radius: number) {
  const path = new Path2D();
  path.arc(0, 0, radius, -.99, 1.14, true);
  path.bezierCurveTo(-radius * .65, radius * .37, -radius * .69, -radius * .28, radius * Math.cos(-.99), radius * Math.sin(-.99));
  path.closePath();
  return path;
}

const muralCrescent = crescent(62);

const muralCloud = new Path2D(
  "M-221 60 C-191 30-147 42-114 22 C-86 5-97-17-111-15 C-127-12-128-2-120 2 " +
  "C-144 4-160-21-145-47 C-133-68-94-74-74-49 C-62-75-41-95-3-92 " +
  "C42-89 57-55 43-29 C61-46 85-42 104-24 C126-60 161-60 173-32 " +
  "C184-5 156 15 139-1 C131 30 105 46 79 48 C34 47 8 27-24 30 " +
  "C-102 31-120 72-221 60Z",
);
const muralFold = new Path2D(
  "M-219 60 C-126 63-112 24-54 21 C-6 19 28 46 81 45 C112 46 131 23 139-1 " +
  "C123 13 113 11 102 5 C66 43 23 8-15 10 C-59 12-77 28-112 42 C-154 59-194 51-219 60Z",
);
const muralRim = new Path2D(
  "M-147-30 C-143-66-100-74-75-46 M-75-45 C-53-106 20-109 41-55 " +
  "M103-21 C127-65 165-60 173-36",
);
const muralWisps = [
  new Path2D("M-186 93 C-117 76-98 103-43 89 C17 73 20 54 65 64 C46 67 50 76 21 89 C-22 107-51 104-81 103 C-119 101-139 112-186 93Z"),
  new Path2D("M38 103 C77 96 94 104 132 86 C166 69 191 53 223 64 C185 69 181 81 160 90 C113 119 71 113 38 103Z"),
];
const muralFog = [
  new Path2D("M-225-34 C-149-67-74-13-30-20 C34-26 72-64 140-61 C180-60 206-38 232-45 C204-14 169-35 145-29 C75-35 31 3-23 2 C-82 8-153-45-225-34Z"),
  new Path2D("M-229 30 C-151-4-90 62-17 34 C62 4 92 9 129 23 C171 43 193 40 226 18 C213 51 182 61 141 49 C80 34 71 37 5 61 C-75 85-116 12-229 30Z"),
  new Path2D("M-175 79 C-93 63-46 123 30 89 C61 75 104 72 157 83 C92 78 53 108 4 113 C-44 121-120 88-175 79Z"),
];
const muralBolt = new Path2D("M64 10 8 58 50 54-14 128 4 78-28 81 33 25Z");
const muralDust = new Path2D();
for (const [x, y, w, h] of points(406, 81)) {
  muralDust.rect(-228 + x * 466, -142 + y * 273, 1.2 + w * 5, .65 + h * 2.4);
}

function mineral(ctx: Paint, layer: Path2D, palette: SkyPalette, opacity = .86) {
  fill(ctx, layer, rgba(palette.glaze, opacity));
  ctx.save();
  ctx.clip(layer);
  fill(ctx, muralDust, rgba(palette.paper, .46));
  ctx.translate(-2.6, 3.5);
  fill(ctx, muralDust, rgba(palette.ink, .16));
  ctx.restore();
}

const dunhuang: Painter = (ctx, kind, day, time, palette) => {
  const float = Math.sin(time * .42);
  const ink = rgba(palette.ink, .74);
  const accent = rgba(palette.accent, .84);
  if (kind === "clear") {
    ctx.translate(10, -11 + float * 6);
    const orb = day ? oval(0, 0, 63, 65, -.1) : muralCrescent;
    fill(ctx, orb, accent);
    ctx.save();
    ctx.clip(orb);
    fill(ctx, muralDust, rgba(palette.paper, .53));
    ctx.restore();
    for (let i = 0; i < 3; i++) {
      const arc = new Path2D();
      arc.ellipse(0, 0, 78 + i * 15, 79 + i * 15, -.24, .12 + i * .56, 2.72 + i * .40);
      stroke(ctx, arc, rgba(palette.ink, (.43 - i * .12) * (.90 + .1 * float)), 4 - i * .8);
    }
    return;
  }

  if (kind === "cloudy" || kind === "storm") {
    ctx.save();
    ctx.translate(float * 12, kind === "storm" ? -39 : -10);
    mineral(ctx, muralCloud, palette);
    fill(ctx, muralFold, rgba(kind === "storm" ? palette.ink : palette.accent, .74));
    stroke(ctx, muralRim, ink, 2.8);
    muralWisps.forEach((wisp, index) => {
      ctx.save();
      ctx.translate(Math.cos(time * .36 + index * 2) * (17 + index * 6), 0);
      mineral(ctx, wisp, palette, kind === "storm" ? .54 : .7);
      ctx.restore();
    });
    ctx.restore();
    if (kind === "cloudy") return;
    fill(ctx, muralBolt, rgba(palette.accent, strike(time)));
  }

  if (kind === "fog") {
    muralFog.forEach((wisp, index) => {
      ctx.save();
      ctx.translate(Math.sin(time * .39 + index * 1.6) * (24 + index * 4), 0);
      mineral(ctx, wisp, palette, .78 - index * .15);
      ctx.restore();
    });
    return;
  }

  if (kind === "snow") {
    grains.slice(0, 31).forEach(([x, y, size, speed], index) => {
      const drop = fallingTime(time, .029 + speed * .023, y);
      const cx = -215 + x * 448 + Math.sin(time * .52 + index) * (10 + size * 21);
      const cy = -116 + drop * 251;
      const fleck = oval(cx, cy, 1.5 + size * 12, 1 + size * 7.8, x * tau);
      mineral(ctx, fleck, palette, Math.sin(Math.PI * drop) * (.40 + size * .60));
      if (size > .69) disk(ctx, cx + 1, cy - 1, 1.6, rgba(palette.ink, .46));
    });
    return;
  }

  const rainTop = kind === "storm" ? 43 : -111;
  const rainSpan = kind === "storm" ? 91 : 246;
  grains.slice(0, kind === "storm" ? 19 : 33).forEach(([x, y, size, speed], index) => {
    const drop = fallingTime(time, .19 + speed * .17, y);
    const cx = -211 + x * 442 - drop * 25;
    const cy = rainTop + drop * rainSpan;
    const length = 13 + size * (kind === "storm" ? 23 : 57);
    const dropInk = rgba(index % 3 === 0 ? palette.ink : palette.accent, Math.sin(Math.PI * drop) * .64);
    line(ctx, [[cx, cy], [cx - length * .2, cy + length * .65]], dropInk, 1.4 + size * 5);
    line(ctx, [[cx - length * .23, cy + length * .76], [cx - length * .32, cy + length]], dropInk, 1.4 + size * 2.6);
  });
};

const muralTrim: Trim = (ctx, palette) => {
  const bead = new Path2D("M8 94 Q6 132 20 143 Q31 154 75 151 M151 102 Q153 129 139 145 Q128 152 108 151");
  stroke(ctx, bead, rgba(palette.glaze, .94), 5);
  stroke(ctx, bead, rgba(palette.ink, .64), 1.5);
  for (const [x, y] of [[25, 147], [37, 150], [50, 151], [62, 151], [132, 147], [143, 138]]) {
    disk(ctx, x, y, 2.2, rgba(palette.accent, .89));
  }
};

const miniatureCloud = new Path2D(
  "M-137 36 C-127 11-148 6-140-9 C-131-23-113-18-97-12 C-99-39-74-45-57-35 " +
  "C-50-74-19-79-2-53 C13-78 52-68 56-42 C75-51 104-40 107-17 " +
  "C122-29 147-26 151-5 C179-2 180 24 158 30 C172 41 154 62 132 53 " +
  "C126 72 100 73 84 55 C71 79 39 84 18 62 C2 84-34 80-47 63 " +
  "C-61 80-89 76-96 59 C-113 69-138 63-137 36Z",
);
const miniatureContours = new Path2D(
  "M-113 37 C-122 13-95 0-83 20 C-71 40-102 47-108 31 C-115 16-89 15-92 32 " +
  "M-73-13 C-60-29-38-19-44 1 C-49 22-19 28-11 7 C-4-11-26-21-34-8 " +
  "M-24-46 C-14-65 7-49 9-33 C12-20 24-15 31-24 C36-34 27-40 22-36 " +
  "M38-5 C58-20 77-5 76 11 C74 26 49 34 47 16 C46 5 64 4 61 17 " +
  "M83-23 C103-16 96 7 121 9 C133 10 138-2 134-12 " +
  "M112 35 C130 47 157 31 148 19 " +
  "M-72 52 C-63 41-47 39-41 51 C-33 65-12 63-5 52 " +
  "M7 43 C18 27 35 31 39 48 C44 66 70 62 78 47 C85 32 97 36 100 43",
);
const miniatureFog = [
  new Path2D("M-217-28 C-155-55-115 12-62-5 C-18-17-22-51 6-41 C25-36 14-13-1-21 C38 0 77-38 107-49 C142-62 189-42 220-57"),
  new Path2D("M-222 7 C-174-8-120 37-62 25 C-12 14-3-8 31-5 C55-2 48 26 30 21 C74 43 113-5 148-7 C173-8 190 5 219-11"),
  new Path2D("M-170 56 C-111 39-78 83-25 65 C-2 57 23 31 49 38 C71 44 68 61 51 62 C94 69 124 48 180 49"),
];
const miniatureDrop = new Path2D("M0-19 C-5-6-9-2-9 6 C-9 19 9 19 9 6 C9 0 3-8 0-19Z");
const miniatureBolt = new Path2D("M39-1 Q37 30 5 55 L34 48 Q21 69-28 110 L2 70-20 75 Q5 45 39-1Z");
const miniatureCrescent = crescent(50);
const lobe = new Path2D("M-2-62 C-17-82-12-89 0-106 C12-89 17-82 2-62Z");

function rosette(ctx: Paint, x: number, y: number, radius: number, phase: number, palette: SkyPalette) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(phase);
  const petals = new Path2D();
  const inner = new Path2D();
  for (let i = 0; i < 8; i++) {
    const a = i * tau / 8;
    const vx = Math.cos(a);
    const vy = Math.sin(a);
    const shoulder = radius * .15;
    petals.moveTo(vx * radius * .21, vy * radius * .21);
    petals.quadraticCurveTo(vx * radius * .63 - vy * shoulder, vy * radius * .63 + vx * shoulder, vx * radius, vy * radius);
    petals.quadraticCurveTo(vx * radius * .63 + vy * shoulder, vy * radius * .63 - vx * shoulder, vx * radius * .21, vy * radius * .21);
    inner.moveTo(vx * radius * .43, vy * radius * .43);
    inner.lineTo(vx * radius * .65, vy * radius * .65);
  }
  fill(ctx, petals, rgba(palette.glaze, .73));
  stroke(ctx, petals, rgba(palette.ink, .78), 1.4);
  stroke(ctx, inner, rgba(palette.accent, .86), 1);
  disk(ctx, 0, 0, radius * .19, rgba(palette.accent, .88));
  ctx.restore();
}

function illuminatedCloud(ctx: Paint, x: number, y: number, size: number, palette: SkyPalette, opacity: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  ctx.globalAlpha *= opacity;
  fill(ctx, miniatureCloud, rgba(mix(palette.glaze, palette.paper, .35), .92));
  stroke(ctx, miniatureCloud, rgba(palette.accent, .78), 6.3);
  stroke(ctx, miniatureCloud, rgba(palette.ink, .94), 1.65);
  stroke(ctx, miniatureContours, rgba(palette.ink, .72), 1.75);
  for (const [px, py] of [[-84, 41], [-21, 38], [20, -5], [66, 29], [119, 27], [-65, 20]]) {
    disk(ctx, px, py, 2.9, rgba(palette.accent, .88));
  }
  ctx.restore();
}

const persian: Painter = (ctx, kind, day, time, palette) => {
  const breath = Math.sin(time * .43);
  if (kind === "clear") {
    ctx.translate(0, -2);
    if (day) {
      ctx.save();
      ctx.rotate(time * .029);
      for (let index = 0; index < 12; index++) {
        ctx.rotate(tau / 12);
        fill(ctx, lobe, rgba(palette.glaze, .74));
        stroke(ctx, lobe, rgba(palette.ink, .74), 1.35);
      }
      ctx.restore();
      disk(ctx, 0, 0, 60, rgba(palette.accent, .75));
      stroke(ctx, oval(0, 0, 51.5, 51.5), rgba(palette.paper, .92), 1.7);
      rosette(ctx, 0, 0, 33 + 1.5 * breath, -.08, palette);
    } else {
      fill(ctx, miniatureCrescent, rgba(palette.accent, .87));
      stroke(ctx, miniatureCrescent, rgba(palette.ink, .91), 1.8);
      rosette(ctx, 56 + 3.5 * breath, -26, 14, time * .045, palette);
      rosette(ctx, -76, 48 + 4.9 * breath, 9, -.2, palette);
    }
    return;
  }

  if (kind === "cloudy" || kind === "storm") {
    const storm = kind === "storm";
    illuminatedCloud(ctx, -12 + 8 * breath, storm ? -47 : -13, .93, palette, 1);
    illuminatedCloud(ctx, -165 - 13 * breath, storm ? 12 : 52, .30, palette, .90);
    illuminatedCloud(ctx, 173 + 11 * breath, storm ? -83 : -58, .36, palette, .86);
    if (!storm) return;
    fill(ctx, miniatureBolt, rgba(palette.accent, strike(time)));
    stroke(ctx, miniatureBolt, rgba(palette.ink, .59), 1.8);
  }

  if (kind === "fog") {
    miniatureFog.forEach((path, index) => {
      ctx.save();
      ctx.translate(Math.sin(time * .38 + index) * (18 + index * 6), 0);
      stroke(ctx, path, rgba(palette.glaze, .86 - index * .15), 11 - index * 2);
      stroke(ctx, path, rgba(palette.ink, .61 - index * .09), 1.4);
      ctx.restore();
    });
    return;
  }

  if (kind === "snow") {
    grains.slice(0, 13).forEach(([x, y, scale, turn], index) => {
      const fall = fallingTime(time, .024 + turn * .012, y);
      ctx.save();
      ctx.globalAlpha *= .35 + Math.sin(fall * Math.PI) * .65;
      rosette(ctx, -225 + x * 444 + 12 * Math.sin(time * .5 + index), -115 + fall * 246, 6 + scale * 15, turn * tau - time * .074, palette);
      ctx.restore();
    });
    return;
  }

  const storm = kind === "storm";
  grains.slice(0, storm ? 17 : 26).forEach(([x, y, size, speed], index) => {
    const progress = fallingTime(time, .113 + speed * .086, y);
    ctx.save();
    ctx.translate(-208 + x * 426 - progress * 39, (storm ? 54 : -119) + progress * (storm ? 72 : 244));
    ctx.rotate(.22 + (index % 4) * .08);
    const scale = .24 + size * .54;
    ctx.scale(scale, scale);
    ctx.globalAlpha *= Math.sin(progress * Math.PI) * (.61 + size * .39);
    fill(ctx, miniatureDrop, rgba(palette.glaze, .77));
    stroke(ctx, miniatureDrop, rgba(palette.ink, .95), 2.6);
    disk(ctx, 0, -30, 2.25, rgba(palette.accent, .89));
    ctx.restore();
  });
};

const miniatureTrim: Trim = (ctx, palette) => {
  const trim = new Path2D("M7 101 V123 Q7 153 42 153 H68 M151 92 V121 Q151 152 119 152 H108");
  stroke(ctx, trim, rgba(palette.accent, .84), 3.6);
  stroke(ctx, trim, rgba(palette.ink, .91), 1.05);
  rosette(ctx, 28, 150, 6.5, Math.PI / 8, palette);
  rosette(ctx, 140, 143, 6.8, 0, palette);
};

export const dunhuangWeatherStyle: WeatherPreviewStyle = {
  id: "weather-dunhuang", name: "敦煌壁画", detail: "矿物颜料 · 流云", position: [527, 221], frameScale: .10,
  paint: dunhuang, trim: muralTrim,
};

export const persianWeatherStyle: WeatherPreviewStyle = {
  id: "weather-persian", name: "波斯细密画", detail: "细描轮廓 · 云卷", position: [511, 226], frameScale: .105,
  paint: persian, trim: miniatureTrim,
};
