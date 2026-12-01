import { disk, fill, line, mix, points, rgba, stroke, type WeatherPreviewStyle } from "./weatherPreviewPaint";

type Paint = CanvasRenderingContext2D;
type Palette = Parameters<WeatherPreviewStyle["paint"]>[4];
type Point = readonly [number, number];

function polygon(vertices: readonly Point[]) {
  const path = new Path2D();
  vertices.forEach(([x, y], index) => index === 0 ? path.moveTo(x, y) : path.lineTo(x, y));
  path.closePath();
  return path;
}

function lightningPulse(seconds: number) {
  const phase = (seconds + 1.7) % 10;
  return phase < 1.2 ? Math.sin(phase * Math.PI / 1.2) : 0;
}

const tileSizes = points(256, 571);

function tessera(ctx: Paint, x: number, y: number, width: number, height: number, angle: number, color: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  const halfWidth = width * .5;
  const halfHeight = height * .5;
  fill(ctx, polygon([
    [-halfWidth, -halfHeight + 1], [halfWidth - 1, -halfHeight], [halfWidth, halfHeight - 1],
    [-halfWidth + 1, halfHeight],
  ]), color);
  ctx.restore();
}

function tileRibbon(ctx: Paint, palette: Palette, ribbon: (step: number) => Point, width: number, length: number,
  tileCount: number, opacity: number, phase: number, warm = false) {
  const stone = warm ? palette.accent : palette.ink;
  for (let index = 0; index < tileCount; index++) {
    const step = index / tileCount;
    const [x, y] = ribbon(step);
    const [nextX, nextY] = ribbon(step + .01);
    const [weight, irregular, angle, chips] = tileSizes[(index + Math.floor(phase)) % tileSizes.length];
    const direction = Math.atan2(nextY - y, nextX - x);
    const tone = mix(palette.glaze, stone, .33 + weight * .58);
    tessera(ctx, x, y, length * (.72 + irregular * .27), width * (.79 + chips * .22), direction + (angle - .5) * .24,
      rgba(tone, opacity));
  }
}

const mosaicCloudOutline = new Path2D("M-209 37 Q-218 4-167-9 Q-151-48-100-43 Q-79-94-13-85 Q26-117 70-89 Q117-82 126-39 Q185-40 196-7 Q221 7 220 32 Q202 62 152 64 H-146 Q-191 63-209 37Z");

function cloudMosaic(ctx: Paint, palette: Palette, time: number, storm: boolean) {
  const drift = Math.sin(time * .26) * 10;
  ctx.save();
  ctx.translate(drift, storm ? -31 : 0);
  fill(ctx, mosaicCloudOutline, rgba(palette.glaze, .48));
  ctx.save();
  ctx.clip(mosaicCloudOutline);
  for (let row = 0; row < 14; row++) {
    const y = -108 + row * 13;
    const shade = .26 + row * .038;
    tileRibbon(ctx, palette, step => {
      const x = -223 + step * 461 + (row % 2) * 5;
      return [x, y + Math.cos((x - row * 7) / 65) * (12 + row * .44)];
    }, 11, 15, 33, shade, row * 17);
  }
  ctx.restore();
  stroke(ctx, mosaicCloudOutline, rgba(palette.ink, .56), 1.6);
  tileRibbon(ctx, palette, step => {
    const x = -208 + 411 * step;
    return [x, 70 + Math.sin(step * Math.PI) * 5];
  }, 9, 12, 31, .55, 14);
  ctx.restore();
}

const ancientMosaic: WeatherPreviewStyle["paint"] = (ctx, kind, day, time, palette) => {
  if (kind === "cloudy" || kind === "storm") {
    cloudMosaic(ctx, palette, time, kind === "storm");
    if (kind === "cloudy") return;
    const y = 39 + Math.sin(time * .7) * 4;
    const strokeColor = rgba(palette.accent, .69 + lightningPulse(time) * .25);
    const bolt: readonly Point[] = [[-3, y], [-23, y + 34], [4, y + 30], [-22, y + 70]];
    bolt.slice(0, -1).forEach(([x, z], index) => {
      const [endX, endY] = bolt[index + 1];
      const distance = Math.hypot(endX - x, endY - z);
      for (let index = 0; index < distance; index += 7) {
        tessera(ctx, x + (endX - x) * index / distance, z + (endY - z) * index / distance, 6.1, 7.2,
          Math.atan2(endY - z, endX - x), strokeColor);
      }
    });
    for (let column = 0; column < 8; column++) {
      if (column > 2 && column < 5) continue;
      const travel = (time * .42 + column * .273) % 1;
      tessera(ctx, -162 + column * 47 - travel * 15, 51 + travel * 61, 6.5, 12, -.26, rgba(palette.ink, .43));
    }
    return;
  }
  if (kind === "clear") {
    const shimmer = Math.sin(time * .73) * .065;
    for (let ring = 1; ring <= 7; ring++) {
      const radius = ring * 14.2;
      tileRibbon(ctx, palette, step => {
        const angle = step * Math.PI * 2 + ring * .13;
        return [Math.cos(angle) * radius, Math.sin(angle) * radius];
      }, 11, 12, Math.ceil(radius * .44), ring > 5 ? .62 + shimmer : .87 - ring * .03, ring * 29, day);
    }
    disk(ctx, 0, 0, 5, rgba(palette.accent, .83));
    if (!day) {
      const crescent = new Path2D("M28-74 C-27-65-44 40 25 67 C-26 81-77 46-76-7 C-76-56-18-88 28-74Z");
      stroke(ctx, crescent, rgba(palette.accent, .68), 3);
    }
    return;
  }
  if (kind === "fog") {
    for (let row = 0; row < 5; row++) {
      tileRibbon(ctx, palette, step => {
        const x = -204 + step * 410;
        const y = 24 * Math.sin(step * Math.PI * 2 + row * .58 + time * .15) + row * 16 - 39;
        return [x, y];
      }, 9, 12, 33, .31 + row * .105, 31 * row);
    }
    return;
  }
  if (kind === "snow") {
    ctx.save();
    ctx.rotate(Math.sin(time * .15) * .065);
    for (let spoke = 0; spoke < 6; spoke++) {
      ctx.save();
      ctx.rotate(spoke * Math.PI / 3);
      tileRibbon(ctx, palette, step => [0, -12 - step * 85], 12, 12, 7, .88, 31 * spoke);
      for (const side of [-1, 1]) {
        tileRibbon(ctx, palette, step => [side * (6 + 26 * step), -56 - 20 * step], 10, 11, 3, .82, 13 * spoke);
      }
      tessera(ctx, 0, -114, 10, 10, Math.PI / 4, rgba(palette.accent, .64));
      ctx.restore();
    }
    disk(ctx, 0, 0, 9, rgba(palette.accent, .8));
    ctx.restore();
    return;
  }
  for (let column = 0; column < 10; column++) {
    const distance = (time * .38 + column * .371) % 1;
    const x = -196 + column * 42 - distance * 37;
    const y = -93 + distance * 158;
    const opacity = Math.sin(distance * Math.PI) * .8;
    tileRibbon(ctx, palette, step => [x - step * 17, y + step * 57], 9, 11, 5, opacity, 21 * column);
  }
};

const topPane = new Path2D("M-114 8 V-24 C-114-77-67-113 0-139 C67-113 114-77 114-24 V8 Q64 22 0 14 Q-64 23-114 8Z");
const mainCloudPane = new Path2D("M-157 12 Q-157-14-130-19 Q-125-69-80-68 Q-59-89-31-72 Q-13-110 26-102 Q64-106 72-70 Q108-78 121-47 Q157-43 157-11 Q164 11 140 26 Q103 54 0 50 Q-105 53-151 29Z");
const cloudPaneLeft = new Path2D("M-157 12 Q-157-14-130-19 Q-125-69-80-68 Q-59-89-31-72 Q-59-43-32-11 Q-15 18-38 47 Q-104 48-151 29Z");
const cloudPaneRight = new Path2D("M-31-72 Q-13-110 26-102 Q64-106 72-70 Q68-35 41-25 Q28-1 58 45 Q5 57-38 47 Q-15 18-32-11 Q-59-43-31-72Z");
const glassBottom = new Path2D("M-225 15 Q-163 12-132 61 Q-132 86-97 106 Q-168 97-225 15Z");
const glassDrop = new Path2D("M0-46 Q21-18 25 3 Q29 34 0 43 Q-28 38-24 5 Q-18-22 0-46Z");
const glassDropHighlight = new Path2D("M0-34 Q15-16 18 2 Q0 2-7 22 Q-14 5 0-34Z");
const glassPetal = new Path2D("M0-96 C27-72 36-47 22-28 Q11-14 0-17 Q-11-14-22-28 C-36-47-27-72 0-96Z");
const glassLace = new Path2D("M0-87 C13-64 13-45 0-25 C-13-45-13-64 0-87Z");

function windowPane(ctx: Paint, shape: Path2D, palette: Palette, light: number, tone: number, width = 2.6) {
  const glass = ctx.createLinearGradient(-141, -104, 125, 103);
  glass.addColorStop(0, rgba(mix(palette.paper, palette.accent, tone * .46), .68));
  glass.addColorStop(.48, rgba(mix(palette.glaze, palette.ink, tone * .63), .53 + light * .31));
  glass.addColorStop(1, rgba(mix(palette.glaze, palette.ink, .56 * tone), .6 + light * .2));
  fill(ctx, shape, glass);
  stroke(ctx, shape, rgba(palette.ink, .81), width);
}

function cloudGlass(ctx: Paint, palette: Palette, time: number, storm: boolean) {
  const glint = .45 + Math.sin(time * .43) * .25;
  ctx.save();
  ctx.translate(0, storm ? -17 : 0);
  windowPane(ctx, topPane, palette, glint, .13, 1.5);
  windowPane(ctx, mainCloudPane, palette, glint, .63, 3);
  windowPane(ctx, cloudPaneLeft, palette, glint, .29, 2.2);
  windowPane(ctx, cloudPaneRight, palette, glint, .21, 2.2);
  windowPane(ctx, glassBottom, palette, glint, .31, 1.9);
  ctx.scale(-1, 1);
  windowPane(ctx, glassBottom, palette, glint, .31, 1.9);
  ctx.restore();
}

const gothicGlass: WeatherPreviewStyle["paint"] = (ctx, kind, day, time, palette) => {
  const gleam = .48 + Math.sin(time * .62) * .31;
  if (kind === "cloudy" || kind === "storm") {
    cloudGlass(ctx, palette, time, kind === "storm");
    if (kind === "cloudy") return;
    const bolt = polygon([[-44, 18], [-13, 12], [-27, 48], [9, 41], [-34, 115], [-25, 65], [-55, 77]]);
    fill(ctx, bolt, rgba(palette.accent, .48 + lightningPulse(time) * .47));
    stroke(ctx, bolt, rgba(palette.ink, .88), 2.5);
    ctx.save();
    ctx.translate(76, 69 + Math.sin(time * .52) * 7);
    ctx.scale(.34, .59);
    windowPane(ctx, glassDrop, palette, gleam, .59, 3.1);
    ctx.restore();
    return;
  }
  if (kind === "clear" || kind === "snow") {
    const snow = kind === "snow";
    ctx.save();
    ctx.rotate(Math.sin(time * .22) * .055);
    const arms = snow ? 6 : 8;
    for (let index = 0; index < arms; index++) {
      ctx.rotate(Math.PI * 2 / arms);
      windowPane(ctx, glassPetal, palette, gleam, .35 + index % 2 * .31);
      windowPane(ctx, glassLace, palette, gleam, .11, 1.45);
      const tips = new Path2D("M-12-105 Q0-122 12-105 Q0-91-12-105Z");
      fill(ctx, tips, rgba(palette.accent, .64 + gleam * .26));
      stroke(ctx, tips, rgba(palette.ink, .82), 1.5);
    }
    ctx.restore();
    disk(ctx, 0, 0, 23, rgba(palette.ink, .86));
    disk(ctx, 0, 0, 19, rgba(day ? palette.accent : palette.glaze, .65 + gleam * .2));
    return;
  }
  if (kind === "fog") {
    for (let level = 0; level < 3; level++) {
      const left = -224 + level * 18;
      const y = -62 + level * 48;
      const displacement = Math.sin(time * .41 + level) * 16;
      const pane = new Path2D();
      pane.moveTo(left, y + 3);
      pane.quadraticCurveTo(-126 + displacement, y - 57, -18, y - 6);
      pane.quadraticCurveTo(58, y + 39, 211, y - 16);
      pane.quadraticCurveTo(133, y + 62, 11, y + 32);
      pane.quadraticCurveTo(-58 + displacement, y + 6, left, y + 3);
      windowPane(ctx, pane, palette, gleam, .17 + level * .11, 1.8);
    }
    return;
  }
  for (let index = 0; index < 7; index++) {
    const swing = Math.sin(time * .5 + index * .8);
    const x = -184 + index * 60;
    const y = 37 - Math.sin(index / 6 * Math.PI) * 69 + swing * 12;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(.11 + swing * .07);
    ctx.scale(index % 2 ? .72 : .54, index % 2 ? 1.26 : .82);
    windowPane(ctx, glassDrop, palette, gleam, .42, 3);
    windowPane(ctx, glassDropHighlight, palette, gleam, .18, 1.4);
    ctx.restore();
  }
};

const oilSeeds = points(155, 55283);
const frostSeeds = points(20, 729);

const oilStroke = new Path2D("M-1-.11 Q-.88-.55-.42-.53 Q.43-.61 1-.25 L.92-.03 1 .13 Q.74.57.23.51 L.08.57-.07.47 Q-.69.64-.99.23 L-.89.08Z");
const oilRake = new Path2D("M-.89-.25 Q-.27-.57.71-.38 M-.93-.13 Q-.23-.43.88-.21 M-.76.06 Q.12-.22.82-.06 M-.81.29 Q.28.14.91.28 M-.51.38 Q.14.28.66.38");

function brushload(ctx: Paint, x: number, y: number, width: number, height: number, rotation: number, pigment: string,
  ridge?: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.scale(width, height);
  fill(ctx, oilStroke, pigment);
  if (ridge) stroke(ctx, oilRake, ridge, .09);
  ctx.restore();
}

// Each bank follows its own flow and tapers at both ends, leaving the canvas fabric visible.
function scumble(ctx: Paint, palette: Palette, seeds: typeof oilSeeds, x: number, y: number, width: number, height: number,
  tilt: number, depth: number, strength: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  seeds.forEach(([travel, radius, rake, grit], index) => {
    const angle = travel * Math.PI * 2;
    const extent = Math.sqrt(radius);
    const along = Math.cos(angle) * extent;
    const cross = Math.sin(angle) * extent;
    const pigment = mix(palette.paper, palette.ink, Math.min(.88, depth + (cross + 1) * .17 + grit * .13));
    const opacity = (.20 + (1 - extent) * .54 + rake * .22) * strength;
    const highlight = rgba(mix(palette.paper, palette.accent, .23 + grit * .22), opacity * .48);
    brushload(ctx, along * width, cross * height + Math.sin(along * 3.5) * height * .23, 14 + rake * width * .24,
      2.4 + grit * height * .17, Math.cos(along * 2.2) * -.17 + (grit - .5) * .31,
      rgba(pigment, opacity), index % 5 === 0 ? highlight : undefined);
  });
  ctx.restore();
}

const backOil = oilSeeds.slice(0, 76);
const middleOil = oilSeeds.slice(33, 123);
const foregroundOil = oilSeeds.slice(76);
const cloudUnderpainting = new Path2D("M-205 49 C-175 17-157 30-134 8 C-115-8-104 4-89-22 C-74-43-47-35-31-52 C-10-82 24-72 35-58 C59-69 103-49 104-32 C144-32 155-12 176-1 C205 7 210 20 190 26 C148 52 118 37 95 54 C36 85 18 60-21 74 C-75 90-80 61-116 69 C-155 81-202 73-205 49Z");
const cloudLightcuts: readonly [number, number, number, number, number][] = [
  [-129, 12, 39, 13, -.39], [-90, -15, 36, 17, -.46], [-47, -33, 43, 22, -.28],
  [-6, -55, 54, 28, -.31], [32, -53, 54, 24, -.14], [82, -40, 56, 21, -.13], [126, -24, 45, 17, .04],
];

function cloudOil(ctx: Paint, time: number, palette: Palette, storm: boolean) {
  const movement = Math.sin(time * .24);
  scumble(ctx, palette, backOil, 3 - movement * 19, -37, 190, 48, -.166, .11, .58);
  ctx.save();
  ctx.translate(movement * 14, 10);
  const underpaint = ctx.createLinearGradient(63, -64, -126, 83);
  underpaint.addColorStop(0, rgba(palette.glaze, .46));
  underpaint.addColorStop(.5, rgba(mix(palette.glaze, palette.ink, storm ? .54 : .40), .54));
  underpaint.addColorStop(1, rgba(palette.ink, storm ? .42 : .26));
  fill(ctx, cloudUnderpainting, underpaint);
  cloudLightcuts.forEach(([x, y, width, height, angle], index) => {
    const light = .31 + Math.sin(time * .54 + index * .42) * .07;
    brushload(ctx, x, y, width, height, angle, rgba(mix(palette.glaze, palette.paper, .66), light),
      rgba(palette.paper, light * .72));
  });
  ctx.restore();
  scumble(ctx, palette, middleOil, -37 + movement * 14, 12, 177, 55, -.14, storm ? .47 : .29, .65);
  scumble(ctx, palette, foregroundOil, 77 + movement * 8, -9, 123, 29, -.33, storm ? .35 : .18, .64);
}

const romanticOil: WeatherPreviewStyle["paint"] = (ctx, kind, day, time, palette) => {
  const roll = Math.sin(time * .26);
  if (kind === "cloudy") {
    cloudOil(ctx, time, palette, false);
    return;
  }
  if (kind === "clear") {
    scumble(ctx, palette, backOil, 23, -10, 156, 69, -.39, .05, .36);
    const corona = ctx.createRadialGradient(34, -14, 20, 34, -14, 111 + roll * 6);
    corona.addColorStop(0, rgba(palette.accent, .79));
    corona.addColorStop(.48, rgba(palette.accent, .42));
    corona.addColorStop(1, rgba(palette.accent, 0));
    disk(ctx, 34, -14, 112 + roll * 6, corona);
    disk(ctx, 34, -14, 24, rgba(mix(palette.paper, palette.accent, day ? .44 : .87), .93));
    oilSeeds.slice(0, 38).forEach(([spin, distance, pressure, grain]) => {
      const angle = spin * Math.PI * 2;
      const radius = 27 + distance * 102;
      brushload(ctx, 34 + Math.cos(angle) * radius, -14 + Math.sin(angle) * radius, 9 + grain * 24, 2 + pressure * 5,
        angle + (grain - .5) * .23, rgba(palette.accent, (1 - distance) * .37));
    });
    return;
  }
  if (kind === "fog") {
    scumble(ctx, palette, backOil, -44 - roll * 22, -28, 177, 29, -.08, .09, .52);
    scumble(ctx, palette, middleOil, 18 + roll * 15, 25, 196, 25, -.12, .18, .59);
    scumble(ctx, palette, foregroundOil, 56 - roll * 9, 59, 127, 14, -.14, .14, .46);
    return;
  }
  if (kind === "snow") {
    scumble(ctx, palette, backOil, 14 + roll * 18, 6, 184, 69, -.28, .14, .28);
    frostSeeds.forEach(([x, phase, size, lift], index) => {
      const position = (phase + time * .044 * (.67 + lift)) % 1;
      const drift = Math.sin(time * .54 + index) * 15;
      const alpha = Math.sin(position * Math.PI);
      brushload(ctx, (x - .5) * 430 + drift, -122 + position * 243, 2.5 + size * 6.8, 2 + size * 7.5,
        lift * Math.PI, rgba(mix(palette.glaze, palette.ink, .23), .72 * alpha), rgba(palette.ink, .26 * alpha));
    });
    return;
  }
  const storm = kind === "storm";
  ctx.save();
  ctx.translate(0, -46);
  cloudOil(ctx, time, palette, storm);
  ctx.restore();
  const streaks = oilSeeds.slice(0, storm ? 34 : 47);
  streaks.forEach(([x, phase, size, swirl]) => {
    const progress = (phase + time * .32 * (.74 + swirl)) % 1;
    brushload(ctx, -205 + 410 * x - progress * 36, progress * 155 - 13, 19 + size * 34, .9 + size * 3.08,
      1.99, rgba(palette.ink, Math.sin(progress * Math.PI) * (.12 + size * .34)));
  });
  if (storm) {
    const bolt = [[26, -34], [-26, 11], [-2, 3], [-45, 51], [-36, 25]] as const;
    const glow = .39 + lightningPulse(time) * .45;
    line(ctx, bolt, rgba(palette.accent, glow * .21), 11);
    line(ctx, bolt, rgba(palette.accent, glow), 2.1);
  }
};

const glassTrimPane = new Path2D("M6 103 Q25 117 27 134 Q39 131 50 146 L63 153 H36 Q5 151 6 121Z");
const glassTrimVein = new Path2D("M10 111 Q17 137 29 141 Q38 147 50 149 M27 134 Q25 145 36 152");
const oilTrimPositions = points(18, 870191);

export const historicWeatherStyles: readonly WeatherPreviewStyle[] = [
  {
    id: "roman-mosaic",
    name: "古罗马马赛克",
    detail: "沿云团轮廓嵌排细碎石片",
    position: [526, 224],
    frameScale: .11,
    paint: ancientMosaic,
    trim(ctx, palette) {
      tileRibbon(ctx, palette, step => {
        const angle = Math.PI * (.27 + step * .69);
        return [79 + 74 * Math.cos(angle), 82 + 71 * Math.sin(angle)];
      }, 5, 7, 23, .87, 33);
    },
  },
  {
    id: "gothic-glass",
    name: "哥特彩窗",
    detail: "仰看透光窗片与铅条",
    position: [544, 216],
    frameScale: .11,
    paint: gothicGlass,
    trim(ctx, palette) {
      windowPane(ctx, glassTrimPane, palette, .39, .27, 1.24);
      stroke(ctx, glassTrimVein, rgba(palette.ink, .65), 1.05);
      ctx.save();
      ctx.translate(160, 0);
      ctx.scale(-1, 1);
      windowPane(ctx, glassTrimPane, palette, .39, .42, 1.24);
      stroke(ctx, glassTrimVein, rgba(palette.ink, .65), 1.05);
      ctx.restore();
    },
  },
  {
    id: "romantic-oil",
    name: "浪漫主义油画",
    detail: "近看厚涂、干擦与逆光",
    position: [526, 218],
    frameScale: .12,
    paint: romanticOil,
    trim(ctx, palette) {
      oilTrimPositions.forEach(([turn, distance, size, pressure]) => {
        const angle = Math.PI * (.12 + turn * .78);
        brushload(ctx, 80 + Math.cos(angle) * (69 + distance * 8), 83 + Math.sin(angle) * (63 + distance * 7),
          4 + size * 6, 1.3 + size * 1.8, angle + Math.PI / 2, rgba(mix(palette.glaze, palette.ink, .35 + size * .5),
            .45 + pressure * .28));
      });
    },
  },
];
