import type { WeatherKind } from "../lib/cityWeather";
import { disk, line, points, rgba, stroke, type WeatherPreviewStyle } from "./weatherPreviewPaint";

const width = 248;
const height = 144;
const markings = points(48, 307);
const rasters = new Map<string, { image: HTMLCanvasElement; contours: Path2D[] }>();

const clamp = (value: number) => Math.max(0, Math.min(1, value));
type Palette = Parameters<WeatherPreviewStyle["paint"]>[4];

function vapor(kind: WeatherKind, x: number, y: number) {
  const alongFront = x * .94 - y * .34;
  const acrossFront = x * .34 + y * .94;
  const xy = Math.hypot(x * 1.19, y);
  const angle = Math.atan2(y, x * 1.19);
  const grain = .083 * Math.sin(34 * x + 18 * y) * Math.cos(40 * y - 10 * x)
    + .067 * Math.sin(52 * x - 35 * y) * Math.sin(19 * x + 63 * y);

  switch (kind) {
    case "clear":
      return clamp(.64 * Math.exp(-Math.pow((xy - .33) / .12, 2))
        + .26 * Math.exp(-Math.pow((xy - .65) / .065, 2)) * (.7 + .3 * Math.sin(angle * 3)));
    case "cloudy": {
      const creek = acrossFront - .17 * Math.sin(alongFront * 5.2) - .062 * Math.sin(alongFront * 12.4);
      const front = creek / (.37 + .09 * Math.sin(alongFront * 7 + y * 4));
      const bank = Math.exp(-front * front - Math.pow(alongFront / .86, 4));
      const turbulence = Math.sin(x * 14 + y * 18) * Math.sin(y * 16 - x * 11);
      const rolls = .57 + .20 * Math.cos(51 * creek + turbulence * 2.9)
        + .14 * Math.cos(alongFront * 19 + creek * 33 + turbulence * 2);
      const fringe = .30 * Math.exp(-Math.pow((creek + .33) / .21, 2) - Math.pow((alongFront - .43) / .33, 2));
      return clamp(bank * (rolls + grain) + fringe);
    }
    case "rain": {
      const front = Math.exp(-Math.pow((acrossFront + .13 * Math.cos(alongFront * 4)) / .42, 2)
        - Math.pow(alongFront / .86, 4));
      const showers = .58 + .22 * Math.cos(alongFront * 14 + acrossFront * 12 + .9 * Math.cos(y * 21 + x * 6))
        + .15 * Math.sin(alongFront * 19 - acrossFront * 22 + .7 * Math.cos(x * 29));
      return clamp(front * (showers + grain));
    }
    case "snow": {
      const bank = Math.exp(-Math.pow(x / .9, 4) - Math.pow(y / .58, 2));
      return clamp(bank * (.45 + .23 * Math.cos(x * 23 + y * 13) * Math.cos(y * 31)
        + .20 * Math.sin(x * 39 - y * 29) + grain));
    }
    case "fog": {
      const wisps = .57 + .24 * Math.sin(y * 36 - .46 * Math.sin(x * 8)) + .12 * Math.cos(y * 59 - x * 2);
      return clamp(wisps * Math.exp(-Math.pow(x / .93, 6) - Math.pow(y / .51, 4)));
    }
    case "storm": {
      const eyewall = Math.exp(-Math.pow((xy - .24) / .098, 2));
      const outerBank = Math.exp(-Math.pow((xy - .5) / .34, 2));
      const spiral = Math.cos(angle * 3 - xy * 23 + 1.4 * Math.sin(x * 6));
      return clamp(eyewall * .69 + outerBank * (.26 + spiral * .42 + grain) - Math.exp(-xy * xy / .017) * .38);
    }
  }
}

function drawContours(values: Float32Array) {
  return [.33, .47, .61, .77].map(level => {
    const path = new Path2D();
    const step = 2;
    for (let y = 0; y < height - step; y += step) {
      for (let x = 0; x < width - step; x += step) {
        const a = values[y * width + x];
        const b = values[y * width + x + step];
        const c = values[(y + step) * width + x + step];
        const d = values[(y + step) * width + x];
        const crossings: [number, number][] = [];
        if ((a >= level) !== (b >= level)) crossings.push([x + step * (level - a) / (b - a), y]);
        if ((b >= level) !== (c >= level)) crossings.push([x + step, y + step * (level - b) / (c - b)]);
        if ((d >= level) !== (c >= level)) crossings.push([x + step * (level - d) / (c - d), y + step]);
        if ((a >= level) !== (d >= level)) crossings.push([x, y + step * (level - a) / (d - a)]);
        for (let i = 0; i + 1 < crossings.length; i += 2) {
          path.moveTo(...crossings[i]);
          path.lineTo(...crossings[i + 1]);
        }
      }
    }
    return path;
  });
}

function satelliteRaster(kind: WeatherKind, day: boolean, palette: Palette) {
  const key = `${kind}:${day}`;
  const cached = rasters.get(key);
  if (cached) return cached;

  const image = document.createElement("canvas");
  image.width = width;
  image.height = height;
  const ctx = image.getContext("2d");
  if (!ctx) return null;
  const imageData = ctx.createImageData(width, height);
  const values = new Float32Array(width * height);
  const dense = kind === "clear" ? palette.accent : palette.ink;
  for (let i = 0; i < values.length; i++) {
    const x = (i % width - width / 2) / (width / 2 - 1);
    const y = (Math.floor(i / width) - height / 2) / (height / 2 - 1);
    const value = vapor(kind, x, y) * clamp((1 - Math.max(Math.abs(x), Math.abs(y))) * 11);
    values[i] = value;
    const color = clamp((value - .24) * 1.72);
    const pixel = i * 4;
    for (let channel = 0; channel < 3; channel++) {
      imageData.data[pixel + channel] = palette.glaze[channel] + (dense[channel] - palette.glaze[channel]) * color;
    }
    imageData.data[pixel + 3] = 235 * clamp((value - .09) * 1.56);
  }
  ctx.putImageData(imageData, 0, 0);

  const result = { image, contours: drawContours(values) };
  rasters.set(key, result);
  return result;
}

const quarterMarks = new Path2D("M-222-112v-13h23 M196-125h24v13 M220 111v13h-24 M-198 124h-24v-13");
const avatarTrim = new Path2D("M8 120v15q0 17 18 17h22 M11 139v3q3 7 15 7h10 M151 114v20q0 17-19 17h-26 M148 132v4q-2 11-17 12h-10");

export const satelliteWeatherStyle: WeatherPreviewStyle = {
  id: "weather-satellite",
  name: "卫星云图",
  detail: "现代 · 俯视云带与水汽",
  position: [518, 224],
  frameScale: .098,
  paint(ctx, kind, day, time, palette) {
    const raster = satelliteRaster(kind, day, palette);
    if (!raster) return;

    ctx.save();
    const drift = Math.sin(time * .21) * 8;
    ctx.translate(drift, 0);
    ctx.rotate(kind === "storm" ? time * -.085 : Math.sin(time * .24) * .018);
    ctx.scale(1.9, 1.9);
    ctx.translate(-width / 2, -height / 2);
    ctx.drawImage(raster.image, 0, 0);
    raster.contours.forEach((path, index) => {
      stroke(ctx, path, rgba(palette.ink, .18 + index * .075), .30 + index * .055);
    });
    ctx.restore();

    stroke(ctx, quarterMarks, rgba(palette.ink, .29), 1.65);
    const scan = Math.sin(time * .32) * 89;
    line(ctx, [[-215, scan], [215, scan]], rgba(palette.ink, .12), 1);
    if (kind === "snow" || kind === "rain" || kind === "storm") {
      const count = kind === "storm" ? 8 : 21;
      markings.slice(0, count).forEach(([x, y, size, offset]) => {
        const live = Math.sin(time * (1 + offset) + size * 14);
        const alpha = .12 + Math.max(0, live) * .50;
        const tint = kind === "storm" ? palette.accent : palette.ink;
        const positionY = (y - .5) * 190;
        disk(ctx, (x - .5) * 357, positionY, 1.25 + 1.6 * size, rgba(tint, alpha));
      });
    }
  },
  trim(ctx, { ink, accent }) {
    stroke(ctx, avatarTrim, rgba(ink, .74), 1.9);
    for (let i = 0; i < 7; i++) {
      const x = 52 + i * 8;
      line(ctx, [[x, 152], [x, 152 - (i % 3 ? 2 : 4)]], rgba(accent, .64), 1.25);
    }
  },
};
