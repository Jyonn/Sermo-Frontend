import {addSelectedPhotoMetadata, type PhotoMetadata} from './photoMetadata.ts';

export interface PhotoPoint { x: number; y: number }
export interface PhotoRect extends PhotoPoint { width: number; height: number }
export interface PhotoText extends PhotoPoint {
  id: string;
  text: string;
  color: string;
  weight: 400 | 600 | 800;
  size: number;
}
export type PhotoTextBox = PhotoRect & {id: string};
export type MarkerTip = 'round' | 'chisel' | 'highlighter';
type PhotoStroke = { points: PhotoPoint[]; diameter: number } & (
  | {type: 'mosaic'}
  | {type: MarkerTip; color: string}
);

export interface PhotoEdit {
  turns: number;
  flipX: boolean;
  flipY: boolean;
  angle: number;
  crop: PhotoRect;
  strokes: PhotoStroke[];
  texts: PhotoText[];
  keepLocation: boolean;
  keepDescription: boolean;
  flash: boolean;
}

export const fullPhoto: PhotoRect = {x: 0, y: 0, width: 1, height: 1};
export const initialPhotoEdit = (): PhotoEdit => ({
  turns: 0, flipX: false, flipY: false, angle: 0, crop: fullPhoto, strokes: [], texts: [],
  keepLocation: true, keepDescription: true, flash: false,
});

export const clampPhoto = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

export function centeredPhotoCrop(crop: PhotoRect, width: number, height: number, anchor: PhotoPoint = {x: .5, y: .5}, shift: PhotoPoint = {x: 0, y: 0}): PhotoRect {
  width = clampPhoto(width, .04, 1);
  height = clampPhoto(height, .04, 1);
  return {
    x: clampPhoto(crop.x + (crop.width - width) * anchor.x + shift.x, 0, 1 - width),
    y: clampPhoto(crop.y + (crop.height - height) * anchor.y + shift.y, 0, 1 - height),
    width, height,
  };
}

export function rotatePhoto(edit: PhotoEdit): PhotoEdit {
  const {x, y, width, height} = edit.crop;
  return {...edit, turns: (edit.turns + 1) % 4, flipX: edit.flipY, flipY: edit.flipX,
    crop: {x: 1 - y - height, y: x, width: height, height: width}};
}

export function flipPhoto(edit: PhotoEdit, axis: 'x' | 'y'): PhotoEdit {
  const {crop} = edit;
  return axis === 'x'
    ? {...edit, flipX: !edit.flipX, crop: {...crop, x: 1 - crop.x - crop.width}}
    : {...edit, flipY: !edit.flipY, crop: {...crop, y: 1 - crop.y - crop.height}};
}

export function straightenPhoto(angle: number, aspect: number) {
  const radians = clampPhoto(angle, -45, 45) * Math.PI / 180;
  const cos = Math.cos(radians), sin = Math.sin(radians);
  return {radians, cos, sin, scale: cos + Math.abs(sin) * Math.max(aspect, 1 / aspect)};
}

export function photoSourcePoint(point: PhotoPoint, edit: PhotoEdit, aspect = 1): PhotoPoint {
  const {cos, sin, scale} = straightenPhoto(edit.angle, aspect);
  const dx = (point.x - .5) * aspect, dy = point.y - .5;
  const unrotated = {x: (cos * dx + sin * dy) / (scale * aspect) + .5, y: (-sin * dx + cos * dy) / scale + .5};
  const x = edit.flipX ? 1 - unrotated.x : unrotated.x;
  const y = edit.flipY ? 1 - unrotated.y : unrotated.y;
  switch (edit.turns) {
    case 1: return {x: y, y: 1 - x};
    case 2: return {x: 1 - x, y: 1 - y};
    case 3: return {x: 1 - y, y: x};
    default: return {x, y};
  }
}

function canvas2d(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas unavailable');
  return {canvas, context};
}

export function photoLayers(image: HTMLImageElement, maximum: number) {
  const scale = Math.min(1, maximum / Math.max(image.naturalWidth, image.naturalHeight));
  const {canvas: source, context} = canvas2d(image.naturalWidth * scale, image.naturalHeight * scale);
  context.drawImage(image, 0, 0, source.width, source.height);
  const block = Math.max(6, Math.round(Math.max(source.width, source.height) / 55));
  const {canvas: tiles, context: tileContext} = canvas2d(source.width / block, source.height / block);
  tileContext.drawImage(source, 0, 0, tiles.width, tiles.height);
  let mask: ReturnType<typeof canvas2d> | undefined;
  return {source, tiles, get mask() { return mask ??= canvas2d(source.width, source.height); }};
}

// Coordinates stay in the original image. Transform the nib, not the path on the photo.
function drawStroke(ctx: CanvasRenderingContext2D, stroke: PhotoStroke, width: number, height: number) {
  const {points, type} = stroke;
  const size = stroke.diameter * Math.min(width, height);
  const flat = type === 'highlighter';
  ctx.save();
  ctx.lineCap = flat ? 'square' : 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = size;
  ctx.globalAlpha = flat ? .42 : 1;
  ctx.strokeStyle = ctx.fillStyle = type === 'mosaic' ? '#000' : stroke.color;
  const nib = .32;
  if (type === 'chisel') {
    ctx.rotate(-Math.PI / 4);
    ctx.scale(1, nib);
  }
  const position = (p: PhotoPoint) => {
    const x = p.x * width, y = p.y * height;
    return type === 'chisel'
      ? {x: (x - y) * Math.SQRT1_2, y: (x + y) * Math.SQRT1_2 / nib}
      : {x, y};
  };
  let prev = position(points[0]);
  ctx.beginPath();
  if (points.length === 1) {
    if (flat) ctx.rect(prev.x - size / 2, prev.y - size / 2, size, size);
    else ctx.arc(prev.x, prev.y, size / 2, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.moveTo(prev.x, prev.y);
    for (let i = 1; i < points.length; i++) {
      const next = position(points[i]);
      if (type === 'mosaic') ctx.lineTo(next.x, next.y);
      else if (i > 1) ctx.quadraticCurveTo(prev.x, prev.y, (prev.x + next.x) / 2, (prev.y + next.y) / 2);
      prev = next;
    }
    if (type !== 'mosaic') ctx.lineTo(prev.x, prev.y);
    // One path keeps a highlighter pass translucent even where it crosses itself.
    ctx.stroke();
  }
  ctx.restore();
}

const graphemes = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter(undefined, {granularity: 'grapheme'}) : null;

// Measure in ems so preview and export wrap at the same characters.
export function layoutPhotoText(text: PhotoText, center: PhotoPoint, crop: PhotoRect, measure: (line: string) => number) {
  const size = text.size * Math.min(crop.width, crop.height);
  const limit = crop.width * .96 / size;
  const lines: string[] = [];
  for (const row of text.text.split('\n')) {
    let line = '';
    const chars = graphemes ? Array.from(graphemes.segment(row), s => s.segment) : Array.from(row);
    for (const char of chars) {
      if (line && measure(line + char) > limit) {
        lines.push(line);
        line = '';
      }
      line += char;
    }
    lines.push(line);
  }
  const emWidth = Math.max(1, ...lines.map(measure));
  const fontSize = Math.min(size, crop.height * .96 / (lines.length * 1.25), crop.width * .96 / emWidth);
  const width = emWidth * fontSize, height = lines.length * 1.25 * fontSize;
  const x = clampPhoto(center.x - width / 2, crop.x, crop.x + crop.width - width);
  const y = clampPhoto(center.y - height / 2, crop.y, crop.y + crop.height - height);
  return {lines, fontSize, x, y, width, height};
}

export function paintPhoto(canvas: HTMLCanvasElement, layers: ReturnType<typeof photoLayers>, edit: PhotoEdit): PhotoTextBox[] {
  const {source, tiles} = layers;
  const {width, height} = source;
  const swapped = edit.turns % 2 === 1;
  const canvasWidth = swapped ? height : width, canvasHeight = swapped ? width : height;
  if (canvas.width !== canvasWidth) canvas.width = canvasWidth;
  if (canvas.height !== canvasHeight) canvas.height = canvasHeight;
  const context = canvas.getContext('2d')!;
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.save();
  context.translate(canvas.width / 2, canvas.height / 2);
  const straighten = straightenPhoto(edit.angle, canvas.width / canvas.height);
  context.rotate(straighten.radians);
  context.scale((edit.flipX ? -1 : 1) * straighten.scale, (edit.flipY ? -1 : 1) * straighten.scale);
  context.rotate(edit.turns * Math.PI / 2);
  context.translate(-width / 2, -height / 2);
  context.drawImage(source, 0, 0);
  for (let i = 0; i < edit.strokes.length; i++) {
    const stroke = edit.strokes[i];
    if (stroke.type !== 'mosaic') {
      drawStroke(context, stroke, width, height);
      continue;
    }
    // Batch adjacent mosaic strokes but preserve the order of ink and redactions.
    const mask = layers.mask;
    const brush = mask.context;
    brush.clearRect(0, 0, width, height);
    drawStroke(brush, stroke, width, height);
    while (edit.strokes[i + 1]?.type === 'mosaic') {
      drawStroke(brush, edit.strokes[++i], width, height);
    }
    context.globalCompositeOperation = 'destination-out';
    context.drawImage(mask.canvas, 0, 0);
    context.globalCompositeOperation = 'source-over';
    brush.globalCompositeOperation = 'source-in';
    brush.imageSmoothingEnabled = false;
    brush.drawImage(tiles, 0, 0, width, height);
    brush.globalCompositeOperation = 'source-over';
    context.drawImage(mask.canvas, 0, 0);
  }
  // Keep labels upright while their anchors follow the same transform as the marker.
  const transform = edit.texts.length ? context.getTransform() : null;
  context.restore();
  if (!transform) return [];
  const w = canvas.width, h = canvas.height;
  const crop = {x: edit.crop.x * w, y: edit.crop.y * h, width: edit.crop.width * w, height: edit.crop.height * h};
  context.save();
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  const boxes: PhotoTextBox[] = [];
  for (const text of edit.texts) {
    if (!text.text.trim()) continue;
    const center = transform.transformPoint({x: text.x * width, y: text.y * height});
    const font = (px: number) => `${text.weight} ${px}px system-ui, sans-serif`;
    context.font = font(100);
    const box = layoutPhotoText(text, center, crop, line => context.measureText(line).width / 100);
    context.font = font(box.fontSize);
    context.fillStyle = text.color;
    context.shadowColor = 'rgba(0,0,0,.54)';
    context.shadowBlur = box.fontSize * .1;
    context.shadowOffsetY = box.fontSize * .035;
    box.lines.forEach((line, i) => context.fillText(line, box.x + box.width / 2,
      box.y + (i + .5) * box.fontSize * 1.25));
    boxes.push({id: text.id, x: box.x / w, y: box.y / h, width: box.width / w, height: box.height / h});
  }
  context.restore();
  return boxes;
}

export function renderPhotoPreview(image: HTMLImageElement, edit: PhotoEdit, layers = photoLayers(image, 1280)) {
  const {canvas: painted} = canvas2d(1, 1);
  paintPhoto(painted, layers, edit);
  const {crop} = edit;
  const w = painted.width * crop.width, h = painted.height * crop.height;
  const {canvas, context} = canvas2d(w, h);
  context.drawImage(painted, crop.x * painted.width, crop.y * painted.height, w, h, 0, 0, canvas.width, canvas.height);
  return {canvas, context};
}

export async function decodePhoto(uri: string) {
  const image = new Image();
  image.src = uri;
  await image.decode();
  if (!image.naturalWidth || !image.naturalHeight || image.naturalWidth * image.naturalHeight > 64_000_000) throw new Error('Invalid image dimensions');
  return image;
}

export async function exportPhoto(image: HTMLImageElement, edit: PhotoEdit, metadata: PhotoMetadata, file: File) {
  const layers = photoLayers(image, edit.flash ? 1600 : 4096);
  const {canvas, context} = renderPhotoPreview(image, edit, layers);
  const png = !edit.flash && !/^image\/(jpeg|heic|heif)$/.test(file.type);
  if (edit.flash) {
    context.globalCompositeOperation = 'destination-over';
    context.fillStyle = '#101715';
    context.fillRect(0, 0, canvas.width, canvas.height);
  }
  const makeBlob = (type: string, quality: number) => new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('Photo export failed')), type, quality));
  let blob = await makeBlob(png ? 'image/png' : 'image/jpeg', edit.flash ? .84 : .93);
  let current = canvas;
  while (!edit.flash && blob.size > 9.9 * 1024 * 1024) {
    // Reduce pixel count first to retain transparency in large PNG results.
    const smaller = canvas2d(current.width * .66, current.height * .66);
    smaller.context.drawImage(current, 0, 0, smaller.canvas.width, smaller.canvas.height);
    current = smaller.canvas;
    blob = await new Promise<Blob>((resolve, reject) =>
      smaller.canvas.toBlob(value => value ? resolve(value) : reject(new Error('Photo export failed')), blob.type, .89));
  }
  if (edit.flash && blob.size > 900 * 1024) blob = await makeBlob('image/jpeg', .68);
  if (!edit.flash) blob = addSelectedPhotoMetadata(blob, metadata, edit.keepLocation, edit.keepDescription);
  return new File([blob], file.name.replace(/\.[^.]+$/, '') + (blob.type === 'image/png' ? '.png' : '.jpg'), {type: blob.type});
}
