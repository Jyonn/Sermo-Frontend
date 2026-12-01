import type { WeatherKind, WeatherStyle } from "../lib/cityWeather";

type Paint = CanvasRenderingContext2D;
type Pigment = readonly [number, number, number];
type Point = readonly [number, number];

export const weatherCanvasSize = { width: 900, height: 540 };
export const weatherFrameSize = 160;

const pigments: Record<WeatherStyle, { day: Pigment; night: Pigment; diffusion: number; line: number }> = {
  "weather-ink": { day: [58, 64, 74], night: [204, 206, 214], diffusion: .66, line: 1.12 },
  "weather-print": { day: [46, 89, 102], night: [156, 199, 216], diffusion: .60, line: 1.4 },
  "weather-paper": { day: [101, 94, 83], night: [224, 219, 206], diffusion: .43, line: .80 },
  "weather-pixel": { day: [116, 102, 117], night: [213, 194, 215], diffusion: 1, line: .91 },
};

function rgba(color: Pigment, opacity: number) {
  return `rgba(${color.join(",")},${opacity})`;
}

function samples(count: number, seed: number) {
  const next = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  return Array.from({ length: count }, () => [next(), next(), next(), next()] as const);
}

const paperGrain = samples(7400, 308);
const loosePigment = samples(630, 421);
const drift = samples(38, 612);

function ellipse(ctx: Paint, x: number, y: number, rx: number, ry: number, color: string | CanvasGradient) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, 2 * Math.PI);
  ctx.fillStyle = color;
  ctx.fill();
}

function wash(ctx: Paint, x: number, y: number, width: number, height: number, rotation: number,
  color: Pigment, opacity: number, density: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.scale(width, height);
  const stain = ctx.createRadialGradient(-.12, -.23, 0, 0, 0, 1);
  stain.addColorStop(0, rgba(color, opacity));
  stain.addColorStop(.45, rgba(color, opacity * density));
  stain.addColorStop(.81, rgba(color, opacity * .24));
  stain.addColorStop(1, rgba(color, 0));
  ellipse(ctx, 0, 0, 1, 1, stain);
  ctx.restore();
}

function brokenArc(ctx: Paint, x: number, y: number, radius: number, start: number, end: number, width: number,
  color: Pigment, opacity: number) {
  for (let index = 0; index < 28; index++) {
    const step = index / 28;
    const angle = start + (end - start) * step;
    const grain = drift[index][3];
    const spread = Math.sin(Math.PI * step);
    const r = radius + (grain - .5) * width * 1.7;
    ellipse(ctx, x + Math.cos(angle) * r, y + Math.sin(angle) * r, .31 + width * grain * spread,
      .28 + width * grain * spread, rgba(color, opacity * spread * (.33 + grain * .67)));
  }
}

function sun(ctx: Paint, x: number, y: number, r: number, color: Pigment) {
  const disk = ctx.createRadialGradient(x - r * .21, y - r * .31, r * .07, x, y, r);
  disk.addColorStop(0, rgba(color, .91));
  disk.addColorStop(.73, rgba(color, .74));
  disk.addColorStop(.96, rgba(color, .49));
  disk.addColorStop(1, rgba(color, .26));
  ellipse(ctx, x, y, r, r, disk);
  for (const [turn, radial, size, alpha] of loosePigment) {
    const a = turn * 2 * Math.PI;
    const d = r * Math.sqrt(radial);
    const grain = .24 + size * Math.max(1, r * .023);
    ellipse(ctx, x + d * Math.cos(a), y + d * Math.sin(a), grain, grain * .76, rgba([255, 238, 205], alpha * .28));
  }
}

function moon(ctx: Paint, x: number, y: number, r: number, color: Pigment) {
  const light = ctx.createLinearGradient(x, y - r, x, y + r);
  light.addColorStop(0, rgba(color, .97));
  light.addColorStop(1, rgba(color, .53));
  ctx.beginPath();
  ctx.arc(x, y, r, -1.2, 1.02, true);
  ctx.quadraticCurveTo(x - r * .62, y + r * .21, x + r * Math.cos(-1.2), y + r * Math.sin(-1.2));
  ctx.fillStyle = light;
  ctx.fill();
}

function cloud(ctx: Paint, x: number, y: number, size: number, color: Pigment, opacity: number, density: number) {
  wash(ctx, x - size * .51, y + size * .09, size * .69, size * .24, -.02, color, opacity * .62, density);
  wash(ctx, x, y - size * .12, size * .56, size * .35, .07, color, opacity, density);
  wash(ctx, x + size * .55, y + size * .05, size * .76, size * .19, -.09, color, opacity * .69, density);
  wash(ctx, x + size * .02, y + size * .16, size * 1.3, size * .15, .015, color, opacity * .72, density);
}

function fogRibbon(ctx: Paint, x: number, y: number, span: number, thickness: number, breath: number,
  color: Pigment, opacity: number, density: number) {
  wash(ctx, x, y, span * .52, thickness * .84, -.048, color, opacity * .65, density);
  const gradient = ctx.createLinearGradient(x - span * .5, y, x + span * .5, y);
  gradient.addColorStop(0, rgba(color, 0));
  gradient.addColorStop(.42, rgba(color, opacity * .53));
  gradient.addColorStop(.7, rgba(color, opacity * .26));
  gradient.addColorStop(1, rgba(color, 0));
  ctx.beginPath();
  ctx.moveTo(x - span * .5, y + thickness * .23);
  ctx.bezierCurveTo(x - span * .21, y + thickness * breath * .30, x + span * .11, y - thickness, x + span * .5, y);
  ctx.bezierCurveTo(x + span * .12, y - thickness * .60, x - span * .2, y + thickness * (.31 + breath * .26), x - span * .5, y + thickness * .23);
  ctx.fillStyle = gradient;
  ctx.fill();
}

function rainStroke(ctx: Paint, x: number, y: number, length: number, slant: number, width: number,
  color: Pigment, opacity: number) {
  const stroke = ctx.createLinearGradient(x, y, x + slant, y + length);
  stroke.addColorStop(0, rgba(color, 0));
  stroke.addColorStop(.66, rgba(color, opacity));
  stroke.addColorStop(1, rgba(color, opacity * .19));
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x + slant * .39, y + length * .49, x + slant, y + length);
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.strokeStyle = stroke;
  ctx.stroke();
}

function snowCrystal(ctx: Paint, x: number, y: number, radius: number, angle: number, color: Pigment, opacity: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.beginPath();
  for (let arm = 0; arm < 6; arm++) {
    ctx.rotate(Math.PI / 3);
    const tip = radius * (.91 + (arm % 3) * .05);
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -tip);
    ctx.moveTo(-tip * .23, -tip * .74);
    ctx.lineTo(0, -tip * .52);
    ctx.lineTo(tip * .21, -tip * .76);
  }
  ctx.lineWidth = Math.max(.73, radius * .078);
  ctx.lineCap = "round";
  ctx.strokeStyle = rgba(color, opacity);
  ctx.stroke();
  ctx.restore();
}

function lightning(ctx: Paint, x: number, y: number, scale: number, color: Pigment, opacity: number) {
  const paths: Point[][] = [
    [[13, 0], [1, 28], [12, 26], [-8, 49], [-13, 64]],
    [[1, 28], [-12, 37], [-25, 51]],
  ];
  for (const path of paths) {
    ctx.beginPath();
    path.forEach(([px, py], index) => index ? ctx.lineTo(x + px * scale, y + py * scale) : ctx.moveTo(x + px * scale, y + py * scale));
    ctx.strokeStyle = rgba(color, opacity);
    ctx.lineJoin = "round";
    ctx.lineWidth = scale * (path.length === 5 ? 2.3 : 1);
    ctx.stroke();
  }
}

export function paintWeatherScene(ctx: Paint, style: WeatherStyle, kind: WeatherKind, daylight: boolean) {
  const { width, height } = weatherCanvasSize;
  const { day, night, diffusion } = pigments[style];
  const color = daylight ? day : night;
  ctx.fillStyle = daylight ? "#f7f3e9" : "#22272e";
  ctx.fillRect(0, 0, width, height);
  const precipitation = kind === "rain" || kind === "snow" || kind === "storm";
  if (precipitation) wash(ctx, 558, 218, 365, 232, -.22, color, daylight ? .15 : .10, diffusion);

  ctx.fillStyle = rgba(color, daylight ? .071 : .05);
  for (const [x, y, size, dot] of paperGrain) {
    const grain = .23 + size * 1.28;
    ctx.fillRect(x * width, y * height, grain + dot * .84, grain * .70);
  }

  if (kind === "clear") {
    if (daylight) sun(ctx, 547, 190, 69, [177, 68, 49]);
    else moon(ctx, 547, 190, 60, [244, 226, 180]);
  }
}

export function paintWeatherFrame(ctx: Paint, style: WeatherStyle, kind: WeatherKind, daylight: boolean) {
  const { day, night, line } = pigments[style];
  const color = daylight ? day : night;
  ctx.beginPath();
  ctx.moveTo(9, 80);
  ctx.lineTo(9, 118);
  ctx.quadraticCurveTo(9, 150, 42, 151);
  ctx.lineTo(78, 151);
  ctx.moveTo(152, 78);
  ctx.lineTo(152, 119);
  ctx.quadraticCurveTo(150, 146, 119, 150);
  const stroke = ctx.createLinearGradient(7, 110, 153, 149);
  stroke.addColorStop(0, rgba(color, .23));
  stroke.addColorStop(.26, rgba(color, .63));
  stroke.addColorStop(.59, rgba(color, .02));
  stroke.addColorStop(.88, rgba(color, .47));
  stroke.addColorStop(1, rgba(color, .13));
  ctx.strokeStyle = stroke;
  ctx.lineWidth = line * 2.85;
  ctx.lineCap = "round";
  ctx.stroke();

  if (kind === "clear") {
    if (daylight) sun(ctx, 136, 21, 13, [177, 68, 49]);
    else moon(ctx, 136, 22, 13, [244, 226, 180]);
  }
}

export function paintWeatherMotion(ctx: Paint, style: WeatherStyle, kind: WeatherKind, daylight: boolean, seconds: number, frame: boolean) {
  const { day, night, diffusion, line } = pigments[style];
  const color = daylight ? day : night;
  const breeze = Math.sin(seconds * .32);
  const x = frame ? 131 : 547;
  const y = frame ? 22 : 190;

  if (kind === "clear") {
    const tint: Pigment = daylight ? [179, 76, 47] : [241, 215, 162];
    const pulse = .75 + .24 * breeze;
    brokenArc(ctx, x, y, (frame ? 17 : 93) + (frame ? 1 : 4) * breeze, -.85, .69, frame ? 1 : 2.8, tint, .61 * pulse);
    brokenArc(ctx, x, y, (frame ? 17 : 97) + (frame ? 1 : 4) * breeze, 1.78, 3.9, frame ? 1 : 3.2, tint, .62 * pulse);
    return;
  }

  if (kind === "cloudy" || kind === "storm") {
    const storm = kind === "storm";
    const size = frame ? 19 : 157;
    const shift = breeze * (frame ? 3 : 21);
    cloud(ctx, x + shift, y - (storm ? size * .24 : 0), size, color, storm ? .53 : .43, diffusion);
    if (!frame) cloud(ctx, x - 154 - shift * .7, y + 68, size * .63, color, .22, diffusion);
    if (!storm) return;

    const phase = (seconds + 1) % 9;
    const flare = phase < .74 ? Math.sin(Math.PI * phase / .74) : 0;
    lightning(ctx, x + (frame ? 5 : 18), y + (frame ? 4 : 23), frame ? .26 : 1.46,
      daylight ? [64, 67, 100] : [223, 221, 250], .38 + .48 * flare);
  }

  if (kind === "fog") {
    const span = frame ? 47 : 465;
    const band = frame ? 9 : 37;
    fogRibbon(ctx, x - breeze * span * .06, y, span, band, breeze, color, .41, diffusion);
    fogRibbon(ctx, x - span * .15 + breeze * span * .08, y + band, span * .87, band * .61, -breeze, color, .33, diffusion);
    if (!frame) fogRibbon(ctx, x - span * .24 - breeze * 16, y + 86, span * .65, band * .4, breeze, color, .22, diffusion);
    return;
  }

  const snow = kind === "snow";
  for (let index = 0; index < (frame ? 7 : drift.length); index++) {
    const [a, b, size, speed] = drift[index];
    const position = (b + seconds * (snow ? .031 + speed * .018 : .32 + speed * .17)) % 1;
    const fade = Math.sin(Math.PI * position) * (.44 + a * .27);
    const left = frame ? 110 + a * 34 : x - 246 + a * 421;
    const top = frame ? 7 + position * 27 : 82 + position * 320;
    if (snow) {
      const sx = left + Math.sin(seconds * .46 + index) * (frame ? 3 : 15);
      if (index % (frame ? 3 : 7) === 0) {
        snowCrystal(ctx, sx, top, frame ? 5.6 : 9 + size * 7, a + seconds * .06, color, fade);
      } else {
        const radius = (frame ? 1 : 1.15) + size * (frame ? 1.1 : 1.9);
        ellipse(ctx, sx, top, radius, radius * .87, rgba(color, fade * .72));
      }
    } else {
      const length = frame ? 7 + size * 9 : 19 + size * 46;
      rainStroke(ctx, left - length * .32 * position, top, length, -length * .29,
        line * (frame ? 2.2 : .78 + size * 1.12), color, fade * (kind === "storm" ? .72 : 1));
    }
  }
}
