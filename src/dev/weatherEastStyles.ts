import { disk, fill, line, mix, points, rgba, stroke, type WeatherPreviewStyle } from "./weatherPreviewPaint";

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

const printCurl = new Path2D(
  "M-239 70 C-177 59-191 34-130 23 C-107 19-91 20-64 5 " +
  "C-90 4-117-11-117-38 C-116-66-88-83-57-72 C-34-65-20-47-29-31 " +
  "C-38-15-56-22-62-33 C-61-17-46-6-26-8 C8-12 10-48 40-61 C71-79 110-66 122-44 " +
  "C135-23 122-5 101-5 C85-5 77-16 80-27 C65-24 65-4 75 7 " +
  "C112 52 165 25 220-1 C190 50 138 69 105 64 C74 61 40 37 13 42 " +
  "C-54 48-82 66-134 67 C-178 67-197 83-239 70Z",
);
const printCurlLines = new Path2D(
  "M-227 71 C-157 73-161 54-111 50 C-61 46-36 28 9 29 C55 33 72 55 108 55 C150 55 177 37 202 17 " +
  "M-158 43 C-120 38-72 37-43 17 C-68 27-119 11-121-28 C-124-56-93-74-71-66 " +
  "M-78-56 C-102-54-98-18-65-15 C-43-13-31-23-34-37 " +
  "M-9 10 C17 1 26-42 52-50 C77-61 101-57 112-38 " +
  "M46-1 C41 16 74 41 104 42 C132 42 154 29 164 25",
);
const printFragments = [
  new Path2D("M-132 81 C-87 79-58 63-28 66 C9 70 18 82 56 80 C13 100-13 97-43 89 C-77 80-105 94-132 81Z"),
  new Path2D("M113-92 C127-106 150-98 158-112 C164-115 171-114 173-110 C166-92 137-88 113-92Z"),
  new Path2D("M131 79 C161 68 176 79 213 56 C202 80 164 89 131 79Z"),
];
const printFog = [
  new Path2D("M-219-50 H18 Q38-50 38-65 Q38-82 68-82 H212 Q231-82 231-74 Q231-62 214-62 H152 Q137-62 137-53 Q137-39 117-39 H49 Q32-39 32-30 Q32-20 18-20 H-192 Q-229-20-229-34 Q-229-48-219-50Z"),
  new Path2D("M-235 16 H-114 Q-99 16-99 4 Q-99-7-81-7 H114 Q136-7 136 2 Q136 12 115 12 H55 Q36 12 36 22 Q36 34 16 34 H-66 Q-83 34-83 44 Q-83 56-101 56 H-216 Q-243 56-243 39 Q-243 21-235 16Z"),
  new Path2D("M-37 85 H60 Q76 85 76 75 Q76 66 93 66 H228 Q242 66 242 74 Q242 84 225 84 H168 Q151 84 151 92 Q151 101 131 101 H-25 Q-50 101-50 95 Q-50 86-37 85Z"),
];
const printFogCuts = [
  new Path2D("M-205-37 H20 M55-51 H117 M157-71 H208"),
  new Path2D("M-216 40 H-113 M-101 25 H-37 M-63 5 H15 M58 4 H94"),
  new Path2D("M-26 94 H63 M109 76 H211"),
];
const printQuietSun = new Path2D("M-188 56 C-128 29-96 55-54 54 C2 54 19 26 73 31 C132 41 171 43 213 18 C192 48 169 54 128 54 C79 52 72 44 28 58 C-10 75-66 73-112 61 C-139 54-157 56-188 56Z");
const printCrescent = crescent(59);
const printBolt = new Path2D("M88-12 10 50 50 40 10 116 106 25 62 29Z");

function printedCurl(ctx: Paint, palette: SkyPalette, x: number, y: number, storm: boolean) {
  ctx.save();
  ctx.translate(x, y);
  const pigment = ctx.createLinearGradient(0, -69, 0, 72);
  pigment.addColorStop(0, rgba(mix(palette.ink, palette.glaze, .27), .93));
  pigment.addColorStop(.8, rgba(palette.glaze, .64));
  pigment.addColorStop(1, rgba(palette.glaze, .39));
  fill(ctx, printCurl, pigment);
  stroke(ctx, printCurl, rgba(palette.ink, storm ? .89 : .69), 2.4);
  stroke(ctx, printCurlLines, rgba(palette.paper, .87), 2.8);
  printFragments.forEach((path, index) => fill(ctx, path, rgba(palette.ink, .31 - index * .05)));
  ctx.restore();
}

const ukiyoe: Painter = (ctx, kind, day, time, palette) => {
  const drift = Math.sin(time * .31);
  if (kind === "cloudy" || kind === "storm") {
    printedCurl(ctx, palette, drift * 22, kind === "storm" ? -47 : 1, kind === "storm");
    if (kind === "cloudy") return;
    fill(ctx, printBolt, rgba(palette.accent, strike(time)));
  }

  if (kind === "clear") {
    ctx.save();
    ctx.translate(74, -30 + 5 * drift);
    const sun = day ? oval(0, 0, 66, 66) : printCrescent;
    const tint = ctx.createLinearGradient(0, -76, 0, 55);
    tint.addColorStop(0, rgba(palette.accent, .97));
    tint.addColorStop(1, rgba(mix(palette.accent, palette.glaze, .44), .72));
    fill(ctx, sun, tint);
    ctx.restore();
    ctx.translate(drift * 15, 6);
    fill(ctx, printQuietSun, rgba(palette.paper, .91));
    stroke(ctx, printQuietSun, rgba(palette.ink, .36), 1.8);
    return;
  }

  if (kind === "fog") {
    printFog.forEach((path, index) => {
      ctx.save();
      ctx.translate(Math.sin(time * .37 + index) * (20 + index * 9), 0);
      const fade = ctx.createLinearGradient(0, -68 + index * 63, 0, -24 + index * 61);
      fade.addColorStop(0, rgba(mix(palette.ink, palette.glaze, .46), .69));
      fade.addColorStop(1, rgba(palette.glaze, .46));
      fill(ctx, path, fade);
      stroke(ctx, printFogCuts[index], rgba(palette.paper, .77), 1.9);
      ctx.restore();
    });
    return;
  }

  if (kind === "snow") {
    ctx.rotate(-.27);
    ctx.save();
    ctx.translate(drift * 21 - 17, 44);
    ctx.scale(.78, .49);
    fill(ctx, printQuietSun, rgba(palette.glaze, .58));
    ctx.restore();
    grains.slice(0, 40).forEach(([x, y, size, speed], index) => {
      const across = fallingTime(time, .023 + speed * .047, x);
      const cx = -223 + across * 461;
      const cy = -107 + y * 214 + Math.sin(time + index * 2.3) * 10;
      const opacity = Math.sin(across * Math.PI);
      const shape = oval(cx, cy, 2.3 + size * 6.3, 1.4 + size * 5.1, -.32);
      fill(ctx, shape, rgba(index % 4 === 0 ? palette.ink : palette.glaze, opacity * .93));
      if (index % 6 === 0) stroke(ctx, shape, rgba(palette.ink, opacity * .4), 1.4);
    });
    return;
  }

  const storm = kind === "storm";
  const rain = new Path2D();
  const fineRain = new Path2D();
  grains.slice(0, storm ? 23 : 42).forEach(([x, y, size, speed], index) => {
    const fall = fallingTime(time, .28 + speed * .11, y);
    const dx = 22 + size * (storm ? 40 : 71);
    const dy = dx * .71;
    const cx = -225 + x * 455 + fall * 45;
    const cy = (storm ? 43 : -115) + fall * (storm ? 80 : 226);
    const path = index % 4 ? fineRain : rain;
    path.moveTo(cx, cy);
    path.lineTo(cx - dx, cy + dy);
  });
  stroke(ctx, fineRain, rgba(palette.ink, .46), 1.45);
  stroke(ctx, rain, rgba(palette.ink, .83), 2.8);
};

const printTrim: Trim = (ctx, palette) => {
  const fold = new Path2D("M8 102 C7 134 12 140 28 146 Q48 155 62 147 L76 151 Q47 162 22 152 Q5 147 6 129Z M150 91 Q156 123 147 140 Q137 153 116 151 L110 147 Q133 150 142 135 Q148 127 150 91Z");
  fill(ctx, fold, rgba(palette.ink, .77));
  stroke(ctx, new Path2D("M11 122 Q12 145 37 150 Q48 153 58 150 M151 115 Q149 145 122 149"), rgba(palette.paper, .81), 1.4);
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

export const eastWeatherStyles: readonly WeatherPreviewStyle[] = [
  { id: "dunhuang", name: "敦煌壁画", detail: "矿物颜料 · 流云", position: [527, 221], frameScale: .10, paint: dunhuang, trim: muralTrim },
  { id: "ukiyoe", name: "日本浮世绘", detail: "套印晕染 · 卷风", position: [507, 213], frameScale: .098, paint: ukiyoe, trim: printTrim },
  { id: "persian-miniature", name: "波斯细密画", detail: "细描轮廓 · 云卷", position: [511, 226], frameScale: .105, paint: persian, trim: miniatureTrim },
];
