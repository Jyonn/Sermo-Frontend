export const CYCLE = 6;
export const IMAGE_SIZE = [941, 1672];

const clamp = (v, low, high) => Math.max(low, Math.min(v, high));

function spline(a, b, c, d, t) {
  return b.map((value, axis) => (
    value + .5 * t * (
      c[axis] - a[axis] + t * (
        2 * a[axis] - 5 * value + 4 * c[axis] - d[axis] +
        t * (3 * (value - c[axis]) + d[axis] - a[axis])
      )
    )
  ));
}

// Resample by physical distance. The same chip takes the same time to traverse
// a straight or curved stretch of equal length.
export function createPath(course) {
  const raw = [];
  let length = 0;
  for (let index = 0; index < course.points.length - 1; index++) {
    const control = [-1, 0, 1, 2].map(offset =>
      course.points[clamp(index + offset, 0, course.points.length - 1)],
    );
    for (let step = 0; step < 24; step++) {
      const point = spline(...control, step / 24);
      const previous = raw.at(-1);
      if (previous) length += Math.hypot(point[0] - previous.x, point[1] - previous.y);
      raw.push({ x: point[0], y: point[1], width: point[2], length });
    }
  }
  const [x, y, width] = course.points.at(-1);
  length += Math.hypot(x - raw.at(-1).x, y - raw.at(-1).y);
  raw.push({ x, y, width, length });

  let index = 1;
  const count = Math.ceil(length / 2) + 1;
  const spacing = length / (count - 1);
  const samples = Array.from({ length: count }, (_, i) => {
    const distance = i * spacing;
    while (index < raw.length - 1 && raw[index].length < distance) index++;
    const a = raw[index - 1];
    const b = raw[index];
    const t = (distance - a.length) / (b.length - a.length);
    return {
      x: a.x + (b.x - a.x) * t,
      y: a.y + (b.y - a.y) * t,
      width: a.width + (b.width - a.width) * t,
    };
  });
  const knots = samples.map(({ x, y, width }, i) => {
    const a = samples[Math.max(i - 1, 0)];
    const b = samples[Math.min(i + 1, count - 1)];
    const norm = Math.hypot(b.x - a.x, b.y - a.y);
    return { x, y, width, nx: -(b.y - a.y) / norm, ny: (b.x - a.x) / norm };
  });
  return { ...course, knots, length, spacing };
}

export function atDistance(path, distance) {
  const coord = clamp(distance / path.spacing, 0, path.knots.length - 1);
  const i = Math.floor(coord);
  const a = path.knots[i];
  const b = path.knots[Math.min(i + 1, path.knots.length - 1)];
  const t = coord - i;
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    nx: a.nx + (b.nx - a.nx) * t,
    ny: a.ny + (b.ny - a.ny) * t,
    width: a.width + (b.width - a.width) * t,
  };
}

export function travel(path, seconds) {
  return 2 * path.period * seconds / CYCLE + path.offset;
}

// Attach the inspection dot to the middle of a tessera in the main strip.
// These are the same material coordinates as the fragment shader.
export function stoneProbe(path, near) {
  const angle = arc => 2 * Math.PI * arc / path.period;
  const columns = Math.round(path.period / 15);
  const lane = Math.floor(path.rows / 2);
  const column = arc => arc * columns / path.period + lane * .43 +
    .20 * Math.sin(angle(arc) * 3 + lane) + .11 * Math.cos(angle(arc) * 5 - lane);
  const target = Math.floor(column(near)) + .5;
  let low = near - 20;
  let high = near + 20;
  for (let step = 0; step < 16; step++) {
    const mid = (low + high) / 2;
    if (column(mid) < target) low = mid;
    else high = mid;
  }
  const arc = (low + high) / 2;
  const skew = .094 * Math.sin(angle(arc) * 3) + .051 * Math.cos(angle(arc) * 9);
  const side = (lane + .5 - skew) * 2 / path.rows - 1;
  const ridge = .76 * Math.sin(angle(arc) + 1.5) + .24 * Math.sin(angle(arc) * 2);
  const smooth = t => { const q = clamp(t, 0, 1); return q * q * (3 - 2 * q); };
  return seconds => {
    const distance = arc + travel(path, seconds);
    if (distance > path.length) return undefined;
    const center = atDistance(path, distance);
    const amount = smooth((distance - 24) / 84) * smooth((path.length - distance - 1) / 53);
    const span = center.width * side * (1 + .16 * amount * ridge);
    return { ...center, distance, x: center.x + span * center.nx, y: center.y + span * center.ny };
  };
}
