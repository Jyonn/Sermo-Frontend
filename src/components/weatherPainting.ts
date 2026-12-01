import type { WeatherKind, WeatherStyle } from "../lib/cityWeather";

type Paint = CanvasRenderingContext2D;
type Point = readonly [number, number];
type Palette = { sky: string; horizon: string; far: string; near: string; deep: string; light: string };

const width = 900;
const height = 540;
const colors: Record<WeatherStyle, Palette> = {
  "weather-ink": { sky: "#bed9d4", horizon: "#eee4c5", far: "#879b8d", near: "#4e7e75", deep: "#254f48", light: "#f6d18e" },
  "weather-print": { sky: "#ef9a6d", horizon: "#f9d5a1", far: "#db8558", near: "#a9574a", deep: "#62383e", light: "#ffe2a0" },
  "weather-paper": { sky: "#b4cfeb", horizon: "#f5e8e0", far: "#b7b1d7", near: "#688da9", deep: "#3e597c", light: "#fff2c7" },
  "weather-pixel": { sky: "#778aa7", horizon: "#eed5a0", far: "#8e9a91", near: "#526978", deep: "#303950", light: "#ffd29a" },
};
const weatherColors: Partial<Record<WeatherKind, Palette>> = {
  cloudy: { sky: "#a1b1b6", horizon: "#e5e2d5", far: "#a0abaa", near: "#688483", deep: "#3b565c", light: "#efe4c6" },
  rain: { sky: "#637b91", horizon: "#b8c9ce", far: "#7e9fa8", near: "#55778c", deep: "#2c485e", light: "#d8eef1" },
  snow: { sky: "#a1b9d2", horizon: "#f2eee7", far: "#acbdd2", near: "#7897b5", deep: "#455b7e", light: "#fff6e7" },
  fog: { sky: "#b6bfc1", horizon: "#ebdfcd", far: "#b1b9b1", near: "#809b94", deep: "#526e6a", light: "#f7eee1" },
  storm: { sky: "#394262", horizon: "#a0a2bb", far: "#777c9a", near: "#575c7c", deep: "#2a2e4e", light: "#e9ddaa" },
};
const night: Palette = { sky: "#28344f", horizon: "#766676", far: "#57617c", near: "#405473", deep: "#283548", light: "#f7db9e" };

function mix(from: string, to: string, amount: number) {
  const channels = [1, 3, 5].map(offset => {
    const left = parseInt(from.slice(offset, offset + 2), 16);
    const right = parseInt(to.slice(offset, offset + 2), 16);
    return Math.round(left + (right - left) * amount);
  });
  return `rgb(${channels.join(",")})`;
}

const palettes = new Map<string, Palette>();
function palette(style: WeatherStyle, kind: WeatherKind, daylight: boolean) {
  if (kind === "clear") return daylight ? colors[style] : night;
  const key = `${style}:${kind}:${daylight}`;
  const existing = palettes.get(key);
  if (existing) return existing;
  const base = colors[style];
  const condition = weatherColors[kind]!;
  const blend = daylight ? (style === "weather-print" ? .26 : .14) : .58;
  const source = daylight ? base : night;
  const result = {
    sky: mix(condition.sky, source.sky, blend),
    horizon: mix(condition.horizon, source.horizon, blend),
    far: mix(condition.far, source.far, blend),
    near: mix(condition.near, source.near, blend),
    deep: mix(condition.deep, source.deep, blend),
    light: condition.light,
  };
  palettes.set(key, result);
  return result;
}

function random(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function disk(ctx: Paint, x: number, y: number, radius: number, fill: string) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}

function polygon(ctx: Paint, points: readonly Point[], fill: string) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  points.forEach(([x, y], index) => index === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y));
  ctx.closePath();
  ctx.fill();
}

function horizon(ctx: Paint, points: readonly Point[], fill: string, smooth: boolean) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(-1, height);
  ctx.lineTo(points[0][0], points[0][1]);
  points.slice(1).forEach(([x, y], index) => {
    if (smooth) {
      const [previousX, previousY] = points[index];
      ctx.bezierCurveTo((previousX + x) / 2, previousY, (previousX + x) / 2, y, x, y);
    } else {
      ctx.lineTo(x, y);
    }
  });
  ctx.lineTo(width + 1, height);
  ctx.closePath();
  ctx.fill();
}

function stroke(ctx: Paint, points: readonly Point[], color: string, weight: number) {
  ctx.strokeStyle = color;
  ctx.lineWidth = weight;
  ctx.lineCap = "round";
  ctx.beginPath();
  points.forEach(([x, y], index) => index === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y));
  ctx.stroke();
}

function grain(ctx: Paint, count: number, radius: number, opacity: number, color: string, seed: number) {
  const next = random(seed);
  ctx.globalAlpha = opacity;
  for (let i = 0; i < count; i++) {
    const x = next() * width;
    const y = next() * height;
    disk(ctx, x, y, 0.4 + next() * radius, color);
  }
  ctx.globalAlpha = 1;
}

function ink(ctx: Paint, p: Palette) {
  const hills: Point[][] = [
    [[-1, 286], [68, 252], [155, 283], [232, 218], [288, 242], [390, 196], [478, 242], [590, 256], [650, 219], [776, 163], [900, 243]],
    [[-1, 290], [70, 270], [111, 312], [185, 308], [261, 347], [342, 330], [420, 382], [595, 375], [701, 308], [831, 324], [900, 275]],
    [[-1, 356], [122, 342], [195, 396], [322, 441], [454, 415], [577, 432], [678, 376], [801, 357], [900, 391]],
  ];
  const next = random(102);
  hills.forEach((contour, index) => {
    ctx.globalAlpha = 0.22 + index * .11;
    for (let wash = 0; wash < 4; wash++) {
      const edge = contour.map(([x, y]) => [x, y + (next() - .5) * (9 + wash * 3)] as const);
      horizon(ctx, edge, [p.far, p.near, p.deep][index], true);
    }
  });
  ctx.globalAlpha = 1;
  horizon(ctx, [[-1, 480], [138, 477], [250, 502], [402, 468], [538, 497], [710, 466], [900, 487]], p.deep, true);
  ctx.globalAlpha = .25;
  for (let i = 0; i < 105; i++) {
    const x = next() * width;
    const y = 344 + next() * 186;
    stroke(ctx, [[x, y], [x + 6 + next() * 57, y - next() * 4]], i % 3 ? p.horizon : p.deep, .7 + next() * 2);
  }
  ctx.globalAlpha = 1;
  // Brush-and-ink reeds in the foreground.
  for (let i = 0; i < 26; i++) {
    const x = next() * 135 + (i < 13 ? 0 : 770);
    const y = 508 + next() * 38;
    const bend = -17 + next() * 45;
    const length = 28 + next() * 80;
    ctx.strokeStyle = i % 5 ? p.deep : p.near;
    ctx.lineWidth = 1.4 + next() * 3.1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + bend * .14, y - length * .65, x + bend, y - length);
    ctx.stroke();
  }
  grain(ctx, 3600, 1.3, .12, p.deep, 123);
  grain(ctx, 2500, 1.1, .19, "#fff1df", 442);
}

function print(ctx: Paint, p: Palette) {
  horizon(ctx, [[-1, 361], [146, 241], [224, 224], [342, 290], [552, 334], [733, 247], [900, 307]], p.far, false);
  horizon(ctx, [[-1, 420], [164, 337], [276, 299], [450, 401], [622, 396], [775, 348], [900, 336]], p.near, false);
  polygon(ctx, [[0, 459], [135, 418], [278, 425], [412, 468], [601, 447], [745, 393], [900, 388], [900, 540], [0, 540]], p.deep);
  const next = random(73);
  ctx.globalAlpha = .38;
  for (let i = 0; i < 102; i++) {
    const x = next() * width;
    const y = 464 + next() * 76;
    stroke(ctx, [[x, y], [x + 25 * next(), y - 3]], p.light, 1);
  }
  ctx.globalAlpha = 1;
  for (const [x, y, size] of [[105, 455, 26], [128, 456, 17], [766, 418, 18], [795, 413, 27], [830, 405, 12]]) {
    ctx.fillStyle = p.deep;
    ctx.fillRect(x, y - size, size, size);
    polygon(ctx, [[x - 4, y - size], [x + size * .55, y - size * 1.65], [x + size + 4, y - size]], p.deep);
    ctx.fillStyle = p.light;
    ctx.fillRect(x + size * .42, y - size * .63, size * .21, size * .27);
  }
  grain(ctx, 7800, 1, .17, p.deep, 999);
}

function paper(ctx: Paint, p: Palette) {
  const layers: Array<[Point[], string]> = [
    [[[-1, 289], [147, 242], [285, 313], [390, 291], [566, 338], [727, 242], [901, 270]], p.far],
    [[[-1, 390], [130, 331], [280, 417], [384, 370], [532, 415], [685, 331], [901, 362]], p.near],
    [[[-1, 421], [140, 428], [314, 471], [567, 493], [741, 410], [901, 408]], p.deep],
  ];
  layers.forEach(([edge, color]) => {
    ctx.shadowColor = "#18203058";
    ctx.shadowBlur = 16;
    ctx.shadowOffsetY = -6;
    horizon(ctx, edge, color, true);
    ctx.shadowBlur = ctx.shadowOffsetY = 0;
    ctx.globalAlpha = .28;
    horizon(ctx, edge.map(([x, y]) => [x, y + 3]), p.light, true);
    horizon(ctx, edge.map(([x, y]) => [x, y + 6]), color, true);
    ctx.globalAlpha = 1;
  });
  ctx.shadowColor = "#18203055";
  ctx.shadowOffsetY = 3;
  ctx.shadowBlur = 8;
  for (const [x, y, size] of [[169, 164, 19], [473, 216, 13], [766, 130, 22]]) {
    ctx.globalAlpha = .38;
    ctx.fillStyle = p.horizon;
    ctx.beginPath();
    ctx.ellipse(x, y, size * 3.4, size * .65, 0, 0, Math.PI * 2);
    ctx.ellipse(x + size * .15, y - size * .49, size * 1.23, size * .92, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.shadowOffsetY = ctx.shadowBlur = 0;
  for (const [x, y, size] of [[24, 506, 65], [78, 493, 42], [818, 466, 45], [886, 498, 74]]) {
    for (let i = 1; i <= 3; i++) {
      const half = size * (.21 + i * .051);
      polygon(ctx, [[x - half, y - size * (1.07 - i * .23)], [x, y - size * (1.36 - i * .19)], [x + half, y - size * (1.07 - i * .23)]], i < 3 ? p.near : p.far);
    }
  }
  grain(ctx, 4500, 1, .10, "#fff7e5", 584);
}

function pixels(ctx: Paint, p: Palette, snowy: boolean) {
  const next = random(387);
  [p.far, p.near, p.deep].forEach((color, layer) => {
    const y = 288 + layer * 73;
    ctx.fillStyle = color;
    for (let x = 0; x < width; x += 8) {
      const hill = Math.floor((Math.sin(x / (78 + layer * 70)) * 28) / 8) * 8;
      ctx.fillRect(x, y + hill, 8, height - y - hill);
    }
    for (let x = 14; x < width; x += 20 + Math.floor(next() * 45)) {
      if (layer === 2 && x > 132 && x < 755) continue;
      const buildingWidth = 8 + Math.floor(next() * 6) * 4;
      const buildingHeight = 8 + Math.floor(next() * 11) * 4;
      const baseline = y + 28;
      ctx.fillStyle = color;
      ctx.fillRect(x, baseline - buildingHeight, buildingWidth, buildingHeight);
      ctx.fillStyle = snowy ? "#f8eee0" : p.light;
      if (snowy) ctx.fillRect(x, baseline - buildingHeight, buildingWidth, 3);
      for (let row = baseline - buildingHeight + 8; row < baseline; row += 8) {
        for (let column = x + 4; column < x + buildingWidth - 4; column += 8) {
          if (next() > .55) ctx.fillRect(column, row, 3, 3);
        }
      }
    }
  });
  ctx.globalAlpha = .38;
  ctx.fillStyle = p.light;
  for (let i = 0; i < 52; i++) ctx.fillRect(8 * Math.floor(next() * 112), (59 + Math.floor(next() * 8)) * 8, 4 + Math.floor(next() * 3) * 4, 2);
  ctx.globalAlpha = 1;
}

function celestial(ctx: Paint, p: Palette, style: WeatherStyle, daylight: boolean) {
  const x = style === "weather-print" ? 281 : 681;
  const y = style === "weather-ink" ? 144 : 131;
  const radius = style === "weather-print" ? 92 : 53;
  if (style === "weather-pixel") {
    ctx.fillStyle = p.light;
    for (let row = -radius; row < radius; row += 5) {
      const size = 5 * Math.floor(Math.sqrt(radius ** 2 - row ** 2) / 5);
      ctx.fillRect(x - size, y + row, size * 2, 5);
    }
  } else {
    disk(ctx, x, y, radius, p.light);
    if (style === "weather-print") {
      ctx.save();
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.clip();
      for (let line = 0; line < 7; line++) stroke(ctx, [[x - radius, y + line * 11], [x + radius, y + line * 11]], p.sky, 1.5 + line * .65);
      ctx.restore();
    }
  }
  if (!daylight) disk(ctx, x + radius * .48, y - radius * .3, radius * .86, p.sky);
}

export function paintWeatherScene(ctx: Paint, style: WeatherStyle, kind: WeatherKind, daylight: boolean) {
  const p = palette(style, kind, daylight);
  const sky = ctx.createLinearGradient(0, 0, 0, height * .85);
  sky.addColorStop(0, p.sky);
  sky.addColorStop(1, p.horizon);
  ctx.fillStyle = style === "weather-print" ? p.sky : sky;
  ctx.fillRect(0, 0, width, height);
  if (style === "weather-print") {
    for (let y = 18; y < 270; y += 13) {
      ctx.globalAlpha = .13;
      stroke(ctx, [[0, y], [width, y]], p.horizon, 2);
    }
    ctx.globalAlpha = 1;
  }
  if (kind === "clear" || kind === "cloudy") {
    ctx.globalAlpha = kind === "cloudy" ? .40 : 1;
    celestial(ctx, p, style, daylight);
    ctx.globalAlpha = 1;
  }
  if (style === "weather-ink") ink(ctx, p);
  if (style === "weather-print") print(ctx, p);
  if (style === "weather-paper") paper(ctx, p);
  if (style === "weather-pixel") pixels(ctx, p, kind === "snow");
}

const particles = Array.from({ length: 72 }, (() => {
  const next = random(6095);
  return () => [next(), next(), next()];
})());

export function paintWeatherMotion(ctx: Paint, style: WeatherStyle, kind: WeatherKind, daylight: boolean, seconds: number, avatar: boolean) {
  const p = palette(style, kind, daylight);
  const pixel = style === "weather-pixel";
  const rain = kind === "rain" || kind === "storm";
  const snow = kind === "snow";
  if (snow || rain || (kind === "clear" && !daylight)) {
    const count = avatar ? 29 : particles.length;
    for (let i = 0; i < count; i++) {
      const [u, v, w] = particles[i];
      const motion = rain ? 160 + w * 190 : snow ? 19 + w * 28 : 0;
      const y = (v * height + seconds * motion) % height;
      const x = (u * width + width + (rain ? -seconds * 55 % width : Math.sin(seconds + w * 9) * 23)) % width;
      ctx.globalAlpha = .30 + w * .46 + (avatar ? .12 : 0);
      const size = (avatar ? 1.6 : 1) * (1 + 3 * w);
      if (pixel) {
        ctx.fillStyle = p.light;
        ctx.fillRect(Math.round(x / 5) * 5, Math.round(y / 5) * 5, size + 1, rain ? 14 + w * 16 : size + 1);
      } else if (rain) {
        stroke(ctx, [[x, y], [x - (avatar ? 15 : 8), y + (avatar ? 38 : 21) * (.6 + w)]], p.light, 1.4 + w * 2.1);
      } else {
        disk(ctx, x, y, size, p.light);
      }
    }
  }
  if (kind === "fog" || kind === "cloudy" || kind === "clear" || kind === "storm") {
    for (let i = 0; i < 6; i++) {
      const x = ((i * 263 + (seconds * (5 + i % 2)) + 270) % 1430) - 270;
      const y = (kind === "fog" ? 270 : 92) + i * (kind === "fog" ? 42 : 28);
      ctx.globalAlpha = (kind === "fog" ? .32 : kind === "clear" ? .14 : .27) * (i % 2 ? .7 : 1);
      ctx.fillStyle = p.horizon;
      if (pixel) {
        ctx.fillRect(x, y, 140, 9);
        ctx.fillRect(x + 19, y - 8, 95, 9);
      } else {
        ctx.beginPath();
        ctx.ellipse(x, y, kind === "fog" ? 220 : 108, kind === "fog" ? 12 : 9 + i % 3 * 4, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  if (kind === "storm" && seconds % 11.2 > 10.88) {
    ctx.globalAlpha = .73 * (11.2 - seconds % 11.2) / .32;
    stroke(ctx, [[665, 94], [637, 188], [671, 184], [614, 278]], p.light, avatar ? 8 : 3);
  }
  ctx.globalAlpha = 1;
}

export function finishWeatherFrame(ctx: Paint, style: WeatherStyle, kind: WeatherKind, daylight: boolean) {
  const p = palette(style, kind, daylight);
  ctx.save();
  ctx.translate(width / 2, 0);
  ctx.scale(width / height, 1);
  ctx.translate(-width / 2, 0);
  const opening = () => {
    ctx.beginPath();
    const radii = style === "weather-paper" ? [132, 112, 100, 100] : style === "weather-pixel" ? 79 : 108;
    ctx.roundRect(240, 62, 420, 416, radii);
  };
  opening();
  ctx.strokeStyle = p.light;
  ctx.lineWidth = style === "weather-print" ? 16 : 10;
  ctx.stroke();
  ctx.globalCompositeOperation = "destination-out";
  opening();
  ctx.fill();
  ctx.restore();
  const x = 730;
  const y = 113;
  if (kind === "clear") {
    disk(ctx, x, y, 40, p.light);
    if (!daylight) disk(ctx, x + 18, y - 14, 32, p.sky);
  } else if (kind === "snow") {
    for (let index = 0; index < 3; index++) {
      const angle = index * Math.PI / 3;
      const dx = Math.cos(angle) * 51;
      const dy = Math.sin(angle) * 37;
      stroke(ctx, [[x - dx, y - dy], [x + dx, y + dy]], p.light, 10);
    }
  } else if (kind === "storm") {
    polygon(ctx, [[x - 1, y - 47], [x - 44, y + 5], [x - 2, y + 5], [x - 19, y + 49], [x + 44, y - 9], [x + 6, y - 9]], p.light);
  } else if (kind === "fog") {
    for (let index = 0; index < 3; index++) stroke(ctx, [[x - 44, y + index * 21], [x + 27 - index * 7, y + index * 21]], p.light, 9);
  } else {
    disk(ctx, x - 22, y, 20, p.light);
    disk(ctx, x + 9, y - 13, 30, p.light);
    disk(ctx, x + 34, y + 2, 16, p.light);
    if (kind === "rain") {
      for (let index = 0; index < 3; index++) stroke(ctx, [[x - 23 + index * 24, y + 25], [x - 32 + index * 24, y + 41]], p.light, 8);
    }
  }
}

export const weatherCanvasSize = { width, height };
