import { disk, fill, mix, points, rgba, stroke, type WeatherPreviewStyle } from "./weatherPreviewPaint";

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

export const mosaicWeatherStyle: WeatherPreviewStyle = {
  id: "roman-mosaic",
  name: "古罗马马赛克",
  detail: "沿天气轮廓嵌排细碎石片",
  position: [526, 224],
  frameScale: .11,
  paint: ancientMosaic,
  trim(ctx, palette) {
    tileRibbon(ctx, palette, step => {
      const angle = Math.PI * (.27 + step * .69);
      return [79 + 74 * Math.cos(angle), 82 + 71 * Math.sin(angle)];
    }, 5, 7, 23, .87, 33);
  },
};
