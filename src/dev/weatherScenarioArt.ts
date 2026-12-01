import type { SkyPalette } from "../components/weatherPainting";
import type { WeatherKind } from "../lib/cityWeather";
import { disk, fill, line, mix, points, rgba, stroke, type WeatherPreviewStyle } from "./weatherPreviewPaint";
import type { Band, Particle, WeatherFigure, WeatherScenario } from "./weatherScenarios";

type Paint = CanvasRenderingContext2D;
type Point = readonly [number, number];
type Material = "mural" | "miniature" | "mosaic";
type Ribbon = (progress: number) => Point;
type Sample = { ctx: Paint; time: number; palette: SkyPalette; material: Material };

const grain = points(78, 78431);
const tau = Math.PI * 2;
const chip = new Path2D("M-.91-.76 .32-.96 1-.24 .67.83-.38.96-1 .10Z");
const facet = new Path2D("M0-1 .91-.53 .84.48 0 1-.92.43-.84-.62Z");
const cut = new Path2D("M-.91-.83 .75-1 1 .67-.78 1Z");
const teardrop = new Path2D("M0-1 C-.4-.60-.70-.12-.68.38 C-.65 1.16.61 1.14.68.38 C.75-.13.34-.62 0-1Z");
const facetCuts = new Path2D("M0-1 .09.02.84.48 M.09.02-.84-.62 M.09.02 0 1");

function ribbon(sample: Sample, curve: Ribbon, width: number, opacity: number, phase = 0) {
  const { ctx, palette, material } = sample;
  if (material === "mosaic") {
    const count = width < 6 ? 35 : 43;
    for (let i = 0; i < count; i++) {
      const progress = i / count;
      const [x, y] = curve(progress);
      const [nextX, nextY] = curve(progress + .015);
      const [tint, size, turn] = grain[(i + phase) % grain.length];
      const step = Math.hypot(nextX - x, nextY - y) * .59;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.atan2(nextY - y, nextX - x) + (turn - .5) * .27);
      ctx.scale(Math.max(1.6, step), Math.max(1.55, width * (.34 + .13 * size)));
      fill(ctx, cut, rgba(mix(palette.glaze, palette.ink, .35 + tint * .56), opacity));
      ctx.restore();
    }
    return;
  }

  const wave = new Path2D();
  const lower = new Path2D();
  const upper = new Path2D();
  for (let i = 0; i <= 30; i++) {
    const p = i / 30;
    const [x, y] = curve(p);
    const taper = Math.sin(p * Math.PI) ** .52;
    const wobble = material === "mural" ? Math.sin(i * 2.17 + phase) * width * .066 : 0;
    if (i === 0) {
      wave.moveTo(x, y);
      lower.moveTo(x, y);
      upper.moveTo(x, y);
    } else {
      wave.lineTo(x, y);
      lower.lineTo(x, y + width * taper * .47 + wobble);
      upper.lineTo(x, y - width * taper * .48 + wobble);
    }
  }
  const pigment = new Path2D();
  for (let i = 0; i <= 60; i++) {
    const p = i <= 30 ? i / 30 : (60 - i) / 30;
    const [x, y] = curve(p);
    const spread = Math.sin(p * Math.PI) ** .55 * width * .50 * (i <= 30 ? -1 : 1);
    const wobble = material === "mural" ? Math.sin(i * 2.1 + phase) * width * .07 : 0;
    if (i) pigment.lineTo(x, y + spread + wobble);
    else pigment.moveTo(x, y);
  }
  pigment.closePath();
  fill(ctx, pigment, rgba(material === "mural" ? palette.accent : palette.glaze, opacity * .69));
  if (material === "miniature") {
    stroke(ctx, upper, rgba(palette.ink, opacity), 1.55);
    stroke(ctx, lower, rgba(palette.ink, opacity * .70), 1.15);
    stroke(ctx, wave, rgba(palette.accent, opacity * .64), 1.03);
  } else {
    stroke(ctx, upper, rgba(palette.ink, opacity * .61), Math.max(1.1, width * .11));
    stroke(ctx, lower, rgba(palette.paper, opacity * .54), Math.max(.9, width * .093));
  }
}

function snowCrystal(ctx: Paint, palette: SkyPalette, material: Material) {
  for (let branch = 0; branch < 6; branch++) {
    ctx.rotate(Math.PI / 3);
    if (material === "mosaic") {
      for (const y of [-.27, -.54, -.80]) {
        ctx.fillStyle = rgba(palette.ink, .86);
        ctx.fillRect(-.092, y, .184, .16);
      }
    } else {
      line(ctx, [[0, 0], [0, -1]], rgba(palette.ink, .93), .11);
      line(ctx, [[-.24, -.71], [0, -.54], [.24, -.71]], rgba(palette.accent, .89), .095);
    }
  }
}

function particle(sample: Sample, kind: Particle, x: number, y: number, size: number, angle: number, opacity: number) {
  if (opacity <= .015) return;
  const { ctx, palette, material } = sample;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(size, size);
  ctx.globalAlpha *= opacity;
  if (kind === "flake") {
    if (material === "mural") {
      fill(ctx, chip, rgba(palette.glaze, .90));
      disk(ctx, -.18, -.28, .19, rgba(palette.paper, .95));
      disk(ctx, .29, .38, .12, rgba(palette.ink, .69));
    } else snowCrystal(ctx, palette, material);
  } else if (kind === "rain" || kind === "drizzle") {
    const fine = kind === "drizzle";
    if (material === "mural") {
      line(ctx, [[.18, -1.5], [-.11, fine ? .24 : 1.1]], rgba(palette.ink, fine ? .70 : .89), fine ? .20 : .34);
      if (!fine) line(ctx, [[-.16, 1.33], [-.25, 1.75]], rgba(palette.accent, .84), .25);
    } else if (material === "miniature") {
      if (fine) line(ctx, [[0, -.68], [0, .55]], rgba(palette.ink, .84), .11);
      else {
        fill(ctx, teardrop, rgba(palette.glaze, .62));
        stroke(ctx, teardrop, rgba(palette.ink, .93), .16);
        disk(ctx, -.16, .25, .115, rgba(palette.paper, .86));
      }
    } else {
      for (let i = 0; i < (fine ? 2 : 4); i++) {
        ctx.fillStyle = rgba(i % 2 ? palette.ink : palette.accent, .85);
        ctx.fillRect(-.25, -1.4 + i * .63, .5, .49);
      }
    }
  } else if (kind === "ice" || kind === "hail") {
    const color = mix(palette.glaze, palette.paper, kind === "hail" ? .21 : .51);
    fill(ctx, material === "mosaic" ? cut : facet, rgba(color, .96));
    stroke(ctx, material === "mosaic" ? cut : facet, rgba(palette.ink, .91), material === "mosaic" ? .18 : .14);
    stroke(ctx, facetCuts, rgba(material === "miniature" ? palette.ink : palette.accent, .80), .105);
  } else if (material === "mosaic" || kind === "ash") {
    fill(ctx, material === "mosaic" ? cut : chip, rgba(kind === "snow-grain" ? palette.accent : palette.ink, .81));
  } else {
    disk(ctx, 0, 0, 1, rgba(kind === "dust" ? palette.accent : palette.ink, material === "miniature" ? .59 : .71));
    if (kind === "snow-grain" && material === "miniature") disk(ctx, -.25, -.23, .3, rgba(palette.paper, .82));
  }
  ctx.restore();
}

type Transform = { x: number; y: number; scale: number; opacity?: number };

function base(sample: Sample, style: WeatherPreviewStyle, kind: WeatherKind, day: boolean, { x, y, scale, opacity = 1 }: Transform) {
  const { ctx, time, palette } = sample;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.globalAlpha *= opacity;
  style.paint(ctx, kind, day, time, palette);
  ctx.restore();
}

function frost(sample: Sample, y: number, extent: number) {
  const { time } = sample;
  for (let index = 0; index < 14; index++) {
    const [x, lift, width] = grain[index];
    const opacity = .42 + .24 * Math.sin(time * .61 + x * tau) ** 2;
    particle(sample, "flake", (x * 2 - 1) * extent, y - lift * 26, 3.1 + width * 7.8, index * .27, opacity);
  }
}

function flash(sample: Sample, strong: boolean) {
  const { ctx, palette, time, material } = sample;
  const flicker = Math.max(0, 1 - Math.abs((time + 1.3) % 7.4 - 1.8) * 2.3);
  const opacity = .55 + flicker * .37;
  const branches = new Path2D("M37-64-5-6 36-16-16 72 M-5-6-48 13-68 44 M26-2 61 23 69 44");
  if (material === "mosaic") {
    const points: Point[] = [[37, -64], [-5, -6], [36, -16], [-16, 72]];
    for (let i = 0; i < points.length - 1; i++) {
      const [x, y] = points[i];
      const [ex, ey] = points[i + 1];
      const length = Math.hypot(ex - x, ey - y);
      for (let j = 0; j < length; j += 7.4) {
        particle(sample, "ice", x + (ex - x) * j / length, y + (ey - y) * j / length, strong ? 4.4 : 3.6, -.4, opacity);
      }
    }
  } else {
    stroke(ctx, branches, rgba(palette.accent, opacity), strong ? 7 : 4.5);
    if (material === "miniature") stroke(ctx, branches, rgba(palette.paper, opacity * .94), 1.25);
  }
}

const fallSpeeds: Record<Particle, number> = {
  rain: .29, drizzle: .18, flake: .052, "snow-grain": .106, ice: .26, hail: .38, dust: .17, ash: .081,
};

function precipitation(sample: Sample, figure: Extract<WeatherFigure, { type: "fall" }>) {
  const { time, material } = sample;
  const { particles, amount, wind = 0, passing, background, frost: frozen } = figure;
  const count = Math.round(25 * amount);
  const windShift = wind * 76;
  const active = passing ? .58 + .42 * Math.sin(time * .77 + .2) ** 2 : 1;
  const high = background !== undefined;
  const placement = material === "mural" ? 0 : material === "miniature" ? 21 : 39;
  for (let index = 0; index < count; index++) {
    const [x, start, scale, speed] = grain[(index + placement) % grain.length];
    const kind = particles[index % particles.length];
    const progress = (start + time * fallSpeeds[kind] * (.84 + speed * .54) * Math.min(1.45, .82 + amount * .23)) % 1;
    const isSnow = kind === "flake" || kind === "snow-grain";
    const drift = isSnow ? 15 * Math.sin(time * .82 + start * tau) : 0;
    const extent = passing ? 310 : 408;
    const front = passing ? Math.sin(time * .38) * 43 : 0;
    const lean = material === "mural" ? -45 : material === "miniature" ? 0 : 26;
    const column = material === "miniature" ? Math.floor(x * 11) / 10 : x;
    const gx = (column - .5) * extent + (progress - .5) * (windShift + lean) + front + drift;
    let gy = high ? -4 + progress * 163 : -117 + progress * 236;
    if (wind > 1.2 && isSnow) gy = -106 + start * 202 + progress * (high ? 74 : 49) + drift;
    if (kind === "hail") gy -= Math.sin(Math.max(0, progress - .86) / .14 * Math.PI) * 32;
    const size = kind === "drizzle" ? 3 + scale * 4
      : kind === "snow-grain" ? 1.8 + scale * 4.4
        : kind === "hail" ? 7.3 + scale * 9.2
          : (isSnow ? 4.9 : 4.2) + scale * (isSnow ? 10 : 11) * Math.min(amount, 1.42);
    const opacity = (kind === "hail" ? .47 + Math.sin(progress * Math.PI) * .46 : Math.sin(progress * Math.PI) * .92) * active;
    particle(sample, kind, gx, gy, size, isSnow ? scale * tau + time * .41 : -.04 - wind * .40, opacity);
  }
  if (frozen) {
    const edge = material === "mosaic" ? 114 : 122;
    ribbon(sample, p => [(p - .5) * 340, edge + Math.sin(p * tau * 1.3) * 8], 8, .52, 8);
    for (let i = 0; i < 12; i++) {
      const [x, y, size] = grain[i + placement];
      const p = .10 + x * .81;
      particle(sample, "ice", (p - .5) * 340, edge + Math.sin(p * tau * 1.3) * 8 + 5 + y * 9,
        1.9 + size * 5.2, y * 2.7, .47 + .39 * Math.sin(time * .51 + x * tau) ** 2);
    }
  }
}

function airBands(sample: Sample, band: Band, amount: number, wind: number) {
  const { time, material } = sample;
  const curl = band === "smoke";
  const heat = band === "heat";
  const height = curl ? 47 : band === "mist" ? 8 : heat ? 20 : 17 + wind * 8;
  const levels = band === "haze" ? 3 : Math.max(2, Math.round(2.6 * amount));
  const span = band === "mist" ? 371 : curl ? 282 : 440;
  const profile = material === "mural" ? { angle: -.25, height: 1.28, width: 1.44, phase: .4 }
    : material === "miniature" ? { angle: 0, height: .84, width: .83, phase: 2.12 }
      : { angle: .23, height: .48, width: 1.08, phase: 3.24 };
  for (let row = 0; row < levels; row++) {
    const shift = Math.sin(time * (.31 + wind * .27) + row * 1.1);
    const y = row * (curl ? 14 : 96 / levels) - (curl ? 42 : 43) + (band === "mist" ? 50 : 0);
    const width = band === "fog" ? 19 + amount * 13 : band === "haze" ? 14 : curl ? 17 : 5 + Math.min(wind, 1.4) * 9;
    const opacity = band === "haze" ? .18 + row * .09 : Math.min(.76, .33 + amount * .13) - row * .036;
    ribbon(sample, p => {
      const x = (p - .5) * (span - row * 9);
      const phase = p * tau * (heat ? 1.64 : 1.03) + time * .46 + row * .68 + profile.phase;
      const scroll = material === "miniature" ? Math.sin(phase * 2.2) * 5 * Math.sin(p * Math.PI) : 0;
      return [
        x + shift * (10 + wind * 13) + (curl ? row * 18 : 0),
        y + Math.sin(phase) * height * profile.height * (.42 + Math.sin(p * Math.PI) * .58)
          + x * profile.angle + scroll - (curl ? 57 * p : 0),
      ];
    }, width * profile.width, opacity, row * 11);
  }
}

function suspended(sample: Sample, kind: "ash" | "dust" | "haze", amount: number, wind: number) {
  const { time } = sample;
  const count = Math.min(grain.length, Math.round(30 * amount));
  for (let i = 0; i < count; i++) {
    const [dx, dy, scale, spin] = grain[i];
    const movement = (dx + time * (.039 + wind * .12 + spin * .027)) % 1;
    const x = (movement - .5) * 474;
    const y = kind === "ash" ? ((dy + time * .05 * (scale + .4)) % 1 - .5) * 240
      : (dy - .5) * (kind === "haze" ? 148 : 201) + Math.sin(time + i) * (8 + 8 * wind);
    const opacity = Math.sin(movement * Math.PI) * (kind === "haze" ? .21 : .37 + scale * .34);
    particle(sample, kind === "ash" ? "ash" : "dust", x, y, .8 + scale * (kind === "haze" ? 3.1 : 5.2), spin * 4 + time * .32, opacity);
  }
}

function vortex(sample: Sample, shape: "tropical" | "hurricane" | "tornado") {
  const { time, material } = sample;
  if (shape === "tornado") {
    const mural = material === "mural";
    const mosaic = material === "mosaic";
    const turns = mural ? 6 : mosaic ? 9 : 8;
    for (let row = 0; row < turns; row++) {
      const progress = row / (turns - 1);
      const ry = -106 + progress * 198;
      const radius = (mural ? 178 : mosaic ? 146 : 154) * (1 - progress * .89);
      const bend = mural ? -86 * Math.sin(progress * 1.44) : mosaic ? 54 * progress ** 1.5 : -31 * progress ** 2;
      ribbon(sample, p => {
        const angle = p * Math.PI * (mural ? 1.19 : mosaic ? 1.8 : row % 2 ? 1.52 : 1.81) + time * .6 + row * .36;
        return [Math.cos(angle) * radius + bend + Math.sin(time * .47) * progress * 8,
          ry + Math.sin(angle) * radius * (mural ? .24 : mosaic ? .11 : .18)];
      }, (mural ? 21 : mosaic ? 13 : 10) * (1 - progress * .56), .54 + progress * .18, row * 7);
    }
    return;
  }

  const strong = shape === "hurricane";
  const arms = (strong ? 4 : 3) + (material === "mosaic" ? 1 : 0);
  const tilt = material === "mural" ? -.19 : material === "miniature" ? .12 : .29;
  for (let row = 0; row < arms; row++) {
    ribbon(sample, p => {
      const angle = p * tau * ((strong ? 1.14 : .76) + tilt * .78) + row * tau / arms + time * .30;
      const radius = (strong ? 30 : 15) + p * 184;
      const x = Math.cos(angle) * radius;
      return [x, Math.sin(angle) * radius * (.61 + tilt * .19) + x * tilt * .28];
    }, strong ? 23 : 14, strong ? .70 : .51, row * 12);
  }
}

function paintScenario(sample: Sample, scenario: WeatherScenario, style: WeatherPreviewStyle, day: boolean) {
  const figure = scenario.figure;
  switch (figure.type) {
    case "original":
      style.paint(sample.ctx, scenario.family, day, sample.time, sample.palette);
      return;
    case "sky":
      if (figure.cover < 4) {
        base(sample, style, "clear", day, { x: -66, y: -42, scale: figure.cover === 1 ? .81 : .72 });
        base(sample, style, "cloudy", day, { x: figure.cover === 1 ? 108 : 60, y: 34, scale: figure.cover === 1 ? .46 : .69 });
      } else {
        base(sample, style, "cloudy", day, { x: -68, y: -62, scale: .74, opacity: .66 });
        base(sample, style, "cloudy", day, { x: 42, y: -18, scale: 1.04 });
        base(sample, style, "cloudy", day, { x: -37, y: 72, scale: .74, opacity: .83 });
      }
      return;
    case "fall":
      if (figure.background) {
        const sun = figure.background === "sun";
        base(sample, style, sun ? "clear" : "cloudy", day, { x: sun ? -113 : 10, y: -90, scale: sun ? .58 : .75, opacity: .87 });
        if (figure.background === "thunder") flash(sample, figure.amount > 1.7);
      }
      if ((figure.wind ?? 0) > 1.2) airBands(sample, "wind", figure.amount, figure.wind ?? 0);
      precipitation(sample, figure);
      return;
    case "air":
      airBands(sample, figure.band, figure.amount, figure.wind ?? 0);
      if (figure.particles || figure.band === "haze") suspended(sample, figure.particles ?? "haze", figure.amount, figure.wind ?? 0);
      if (figure.frost) frost(sample, 119, 202);
      return;
    case "thunder":
      base(sample, style, "cloudy", day, { x: 0, y: -65, scale: .81 });
      flash(sample, false);
      return;
    case "vortex":
      vortex(sample, figure.shape);
      return;
    case "temperature":
      if (figure.frozen) {
        for (let index = 0; index < 5; index++) {
          particle(sample, "flake", -183 + index * 89, 22 * Math.cos(index * 1.67 + sample.time * .3), index === 2 ? 77 : 30,
            -index * .13 + sample.time * .06, index === 2 ? .89 : .49);
        }
        frost(sample, 112, 191);
      } else {
        base(sample, style, "clear", day, { x: 12, y: -60, scale: .79 });
        sample.ctx.save();
        sample.ctx.translate(0, 63);
        airBands(sample, "heat", 1.32, .42);
        sample.ctx.restore();
      }
      return;
    case "unavailable":
      // The paper and avatar trim are enough to indicate an unknown forecast.
      return;
  }
}

export function scenarioArtwork(style: WeatherPreviewStyle, material: Material, scenario: WeatherScenario): WeatherPreviewStyle {
  if (scenario.figure.type === "original") return style;
  return {
    ...style,
    paint(ctx, _kind, day, time, palette) {
      paintScenario({ ctx, time, palette, material }, scenario, style, day);
    },
  };
}
