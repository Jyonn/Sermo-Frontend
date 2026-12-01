import type { WeatherKind, WeatherStyle } from "../lib/cityWeather";

type Paint = CanvasRenderingContext2D;
type Point = readonly [number, number];
type Pigment = readonly [number, number, number];

export const weatherCanvasSize = { width: 900, height: 540 };
export const weatherFrameSize = 160;

const ink: Record<WeatherStyle, { day: Pigment; night: Pigment }> = {
  "weather-ink": { day: [52, 62, 59], night: [183, 191, 179] },
  "weather-print": { day: [43, 93, 77], night: [138, 183, 164] },
  "weather-paper": { day: [80, 83, 66], night: [178, 192, 166] },
  "weather-pixel": { day: [50, 66, 66], night: [153, 178, 174] },
};

function pigment(color: Pigment, opacity: number) {
  return `rgba(${color.join(",")},${opacity})`;
}

function random(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function shape(ctx: Paint, points: readonly Point[], fill: string | CanvasGradient) {
  ctx.beginPath();
  points.forEach(([x, y], index) => index ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function dot(ctx: Paint, x: number, y: number, radius: number, fill: string | CanvasGradient) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

// The brush holds more pigment near its center and breaks at the dry edge.
function brush(ctx: Paint, points: readonly Point[], size: number, color: Pigment, opacity: number, seed: number) {
  const next = random(seed);
  const count = points.length - 1;
  for (let section = 0; section < count; section++) {
    const [x, y] = points[section];
    const [endX, endY] = points[section + 1];
    const length = Math.hypot(endX - x, endY - y);
    const steps = Math.max(1, Math.ceil(length / Math.max(1.6, size * .28)));
    for (let step = 0; step <= steps; step++) {
      const progress = step / steps;
      const position = (section + progress) / count;
      const taper = Math.sin(Math.PI * (.025 + position * .95)) ** .55;
      const radius = Math.max(.19, taper * size * (.39 + next() * .20));
      const cx = x + (endX - x) * progress + (next() - .5) * size * .29;
      const cy = y + (endY - y) * progress + (next() - .5) * size * .22;
      dot(ctx, cx, cy, radius, pigment(color, opacity * (.28 + next() * .39)));
      if (next() < .34) dot(ctx, cx + radius * (next() - .5) * 3, cy - radius * .82, radius * .16, pigment(color, opacity * .24));
    }
  }
}

function ridge(ctx: Paint, points: readonly Point[], floor: number, color: Pigment, opacity: number, seed: number) {
  const { width } = weatherCanvasSize;
  const next = random(seed);
  const [firstX] = points[0];
  const [lastX] = points[points.length - 1];
  const contour = points.flatMap(([x, y], index): Point[] => {
    const end = points[index + 1];
    if (!end) return [[x, y]];
    const [nextX, nextY] = end;
    return [[x, y], [.64 * x + .36 * nextX, .64 * y + .36 * nextY + 4 * (next() - .5)],
      [.28 * x + .72 * nextX, .28 * y + .72 * nextY + 3 * (next() - .5)]];
  });
  const top = Math.min(...points.map(([, y]) => y));
  const wash = ctx.createLinearGradient(0, top, 0, floor);
  wash.addColorStop(0, pigment(color, opacity));
  wash.addColorStop(.43, pigment(color, opacity * .64));
  wash.addColorStop(1, pigment(color, 0));
  const left = Math.max(0, firstX - 67);
  const right = Math.min(width + 1, lastX + 65);
  shape(ctx, [[left, floor], ...contour, [right, floor]], wash);
  brush(ctx, contour, 1.8, color, opacity * .75, seed);
}

function riverStroke(ctx: Paint, x: number, y: number, span: number, color: Pigment, opacity: number) {
  ctx.beginPath();
  ctx.moveTo(x, y + 1.4);
  ctx.bezierCurveTo(x + span * .32, y - 2.5, x + span * .76, y - 1, x + span, y);
  ctx.strokeStyle = pigment(color, opacity);
  ctx.lineWidth = .75;
  ctx.stroke();
}

function cloudMountains(ctx: Paint, color: Pigment) {
  ridge(ctx, [[354, 440], [403, 423], [455, 410], [507, 376], [542, 362], [572, 370], [618, 341],
    [653, 301], [673, 294], [699, 324], [724, 323], [744, 349], [782, 358], [837, 403], [900, 406]], 471, color, .38, 22);
  ridge(ctx, [[548, 485], [592, 466], [648, 458], [691, 435], [724, 416], [760, 412],
    [781, 392], [807, 380], [832, 394], [860, 428], [900, 441]], 524, color, .54, 71);
  riverStroke(ctx, 371, 467, 113, color, .15);
  riverStroke(ctx, 588, 511, 187, color, .18);
}

function jadeRiver(ctx: Paint, color: Pigment) {
  ridge(ctx, [[0, 360], [56, 335], [92, 338], [121, 319], [145, 325], [179, 340], [201, 310],
    [230, 291], [254, 310], [277, 306], [306, 335], [341, 346], [399, 395], [450, 409]], 466, color, .32, 81);
  ridge(ctx, [[0, 428], [50, 398], [75, 412], [106, 416], [162, 458], [232, 469], [309, 474]], 511, color, .57, 36);
  riverStroke(ctx, 200, 490, 223, color, .16);
  riverStroke(ctx, 321, 460, 137, color, .12);
}

const bambooStems: Point[][] = [
  [[65, 527], [72, 480], [85, 433], [99, 389], [122, 341], [142, 303], [159, 278]],
  [[90, 527], [96, 484], [107, 436], [126, 396], [150, 360], [170, 331], [191, 310]],
];

const bambooTips: Point[][] = [
  [[151, 290], [167, 271], [183, 264], [205, 268]],
  [[153, 357], [167, 361], [190, 372], [212, 383]],
  [[191, 311], [207, 308], [230, 313], [245, 323]],
];

function bamboo(ctx: Paint, color: Pigment) {
  bambooStems.forEach((stem, index) => brush(ctx, stem, index ? 3.4 : 4.8, color, .61, 14 + index));
  const leaves: Point[][] = [
    [[103, 381], [91, 358], [69, 333], [40, 319]], [[99, 390], [83, 373], [53, 370], [23, 365]],
    [[132, 326], [152, 322], [173, 325], [199, 335]], [[122, 405], [140, 393], [167, 390], [193, 399]],
    [[90, 437], [74, 412], [46, 397], [26, 398]],
  ];
  leaves.forEach((leaf, index) => brush(ctx, leaf, index % 3 ? 4.7 : 6.1, color, .68, 84 + index));
  brush(ctx, [[21, 518], [81, 511], [162, 514], [236, 518]], 2.5, color, .24, 39);
  riverStroke(ctx, 693, 487, 167, color, .17);
}

function waterfall(ctx: Paint, color: Pigment) {
  ridge(ctx, [[465, 489], [533, 469], [592, 454], [628, 421], [656, 385], [690, 364],
    [707, 298], [735, 235], [748, 230], [765, 272], [781, 288], [792, 322], [828, 344], [860, 375], [901, 388]], 526, color, .55, 55);
  ridge(ctx, [[603, 517], [657, 486], [682, 462], [718, 441], [742, 441], [766, 409],
    [811, 405], [853, 426], [901, 413]], 540, color, .27, 105);
  brush(ctx, [[728, 264], [718, 297], [709, 325], [693, 362], [676, 377]], 2, color, .37, 824);
  riverStroke(ctx, 510, 524, 202, color, .19);
}

const landscape = {
  "weather-ink": cloudMountains,
  "weather-print": jadeRiver,
  "weather-paper": bamboo,
  "weather-pixel": waterfall,
};

export function paintWeatherScene(ctx: Paint, style: WeatherStyle, kind: WeatherKind, daylight: boolean) {
  const { width, height } = weatherCanvasSize;
  const paper = ctx.createLinearGradient(0, 0, width * .3, height);
  paper.addColorStop(0, daylight ? "#fbf8ef" : "#202929");
  paper.addColorStop(1, daylight ? (kind === "rain" || kind === "storm" ? "#eeefe6" : "#f3efdf") : "#303933");
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, width, height);
  const color = ink[style][daylight ? "day" : "night"];
  const next = random(118);
  for (let i = 0; i < 3800; i++) {
    const x = next() * width;
    const y = next() * height;
    dot(ctx, x, y, .18 + next() * .57, pigment(color, .07 * next()));
  }
  ctx.globalAlpha = kind === "fog" ? .61 : 1;
  landscape[style](ctx, color);
  ctx.globalAlpha = 1;
}

export function paintWeatherFrame(ctx: Paint, style: WeatherStyle, daylight: boolean) {
  const color = ink[style][daylight ? "day" : "night"];
  const inkCurve: Point[] = [[9, 82], [8, 108], [11, 126], [20, 140], [35, 149], [56, 152], [86, 150]];
  const upperCurve: Point[] = [[79, 10], [102, 8], [122, 10], [137, 18], [145, 30], [151, 49], [152, 66]];
  const isReed = style === "weather-paper";
  brush(ctx, inkCurve, isReed ? 3.7 : 7.3, color, .67, 87);
  brush(ctx, upperCurve, isReed ? 2.4 : 4.6, color, .53, 9);
  if (isReed) {
    brush(ctx, [[13, 129], [7, 115], [7, 93], [12, 76]], 3.6, color, .73, 21);
    brush(ctx, [[9, 105], [14, 95], [23, 91]], 3.2, color, .63, 22);
  } else if (style === "weather-pixel") {
    brush(ctx, [[153, 72], [148, 87], [150, 104], [144, 131]], 2.8, color, .58, 181);
  }
}

const particles = Array.from({ length: 14 }, (() => {
  const draw = random(8951);
  return () => [draw(), draw(), draw()];
})());

function mist(ctx: Paint, x: number, y: number, span: number, color: Pigment, opacity: number) {
  const wash = ctx.createLinearGradient(x, y, x + span, y);
  wash.addColorStop(0, pigment(color, 0));
  wash.addColorStop(.46, pigment(color, opacity));
  wash.addColorStop(1, pigment(color, 0));
  ctx.beginPath();
  ctx.ellipse(x + span * .50, y, span * .5, 2.8 + span / 120, -.035, 0, Math.PI * 2);
  ctx.fillStyle = wash;
  ctx.fill();
}

function sunOrMoon(ctx: Paint, x: number, y: number, radius: number, daylight: boolean, phase: number) {
  const tint: Pigment = daylight ? [174, 71, 50] : [236, 225, 189];
  const disk = ctx.createRadialGradient(x - radius * .21, y - radius * .29, radius * .15, x, y, radius);
  disk.addColorStop(0, pigment(tint, .86));
  disk.addColorStop(.72, pigment(tint, .74));
  disk.addColorStop(1, pigment(tint, .45 + Math.sin(phase) * .05));
  dot(ctx, x, y, radius, disk);
}

export function paintWeatherMotion(ctx: Paint, style: WeatherStyle, kind: WeatherKind, daylight: boolean, seconds: number, frame: boolean) {
  const color = ink[style][daylight ? "day" : "night"];
  const { width, height } = weatherCanvasSize;
  const breeze = Math.sin(seconds * .21);
  const isRain = kind === "rain" || kind === "storm";

  if (kind === "clear") {
    sunOrMoon(ctx, frame ? 130 : (style === "weather-print" ? 344 : 590), frame ? 15 : 139, frame ? 7 : 19, daylight, seconds * .37);
    if (!frame) mist(ctx, 407 + 12 * breeze, 372, 156, color, .06);
  }
  if (kind === "cloudy" || kind === "fog") {
    const opacity = kind === "fog" ? .14 : .23;
    if (frame) {
      mist(ctx, 119 + breeze * 3, 14, 30, color, opacity * 1.7);
    } else {
      mist(ctx, 318 + breeze * 19, kind === "fog" ? 388 : 209, 232, color, opacity);
      mist(ctx, 577 - breeze * 21, kind === "fog" ? 430 : 224, 141, color, opacity * .64);
      if (kind === "fog") mist(ctx, 471 + breeze * 21, 469, 295, color, opacity * .48);
    }
  }
  if (isRain || kind === "snow") {
    particles.slice(0, frame ? 4 : isRain ? 14 : 10).forEach(([a, b, c], index) => {
      const travel = (b + seconds * (isRain ? .29 + c * .09 : .033 + c * .03)) % 1;
      const x = frame ? 109 + a * 34 : 214 + a * (width - 320) + Math.sin(seconds * .36 + index) * 9;
      const y = frame ? 8 + travel * 21 : 126 + travel * (height - 182);
      const alpha = Math.sin(Math.PI * travel) * (isRain ? .40 : .50);
      if (isRain) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - (frame ? 2 : 4), y + (frame ? 5 : 13 + c * 9));
        ctx.strokeStyle = pigment(color, alpha);
        ctx.lineWidth = frame ? 1.6 : 1.25;
        ctx.stroke();
      } else {
        dot(ctx, x, y, frame ? 1.5 + c : 1.2 + c * 1.35, pigment(color, alpha * .76));
      }
    });
  }
  if (kind === "storm") {
    const phase = seconds % 13;
    if (phase > 11.9) {
      ctx.globalAlpha = Math.sin((phase - 11.9) / 1.1 * Math.PI) * .55;
      const x = frame ? 135 : 648;
      const y = frame ? 12 : 163;
      const size = frame ? .33 : 1;
      shape(ctx, [[x, y], [x + 4 * size, y + 8 * size], [x - 8 * size, y + 20 * size],
        [x - 3 * size, y + 20 * size], [x - 15 * size, y + 41 * size], [x - 12 * size, y + 23 * size],
        [x - 16 * size, y + 23 * size]], pigment(color, .56));
      ctx.globalAlpha = 1;
    }
  }
  if (!frame && style === "weather-print") {
    const x = 586 + breeze * 14;
    const y = 433 + Math.sin(seconds * .35) * 1.3;
    shape(ctx, [[x, y], [x + 8, y + 4], [x + 28, y + 4], [x + 36, y - 2]], pigment(color, .66));
    shape(ctx, [[x + 17, y - 2], [x + 20, y - 22], [x + 27, y - 2]], pigment(color, .48));
    riverStroke(ctx, x - 21, y + 10, 65, color, .15);
  }
  if (!frame && style === "weather-paper") {
    bambooTips.forEach((tip, leaf) => {
      const bend = Math.sin(seconds * .68 + leaf * .54);
      const bent = tip.map(([x, y], index): Point => [x + index * .8 * bend, y + index * 1.6 * bend]);
      brush(ctx, bent, 4.8, color, .64, 152 + leaf);
    });
  }
  if (!frame && style === "weather-pixel") {
    brush(ctx, [[753, 287], [749, 315], [738, 345], [731, 375], [719, 414]], 3.3,
      daylight ? [255, 251, 236] : [222, 230, 209], .53 + .17 * breeze, 81);
  }
}
