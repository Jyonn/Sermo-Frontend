import {useEffect, useLayoutEffect, useRef, useState, type PointerEvent, type ReactNode} from 'react';
import {useI18n, type TranslationKey} from '../lib/language';
import {useModalFocus} from '../lib/modalFocus';
import {centeredPhotoCrop, clampPhoto, decodePhoto, exportPhoto, flipPhoto, fullPhoto, initialPhotoEdit, paintPhoto, photoLayers, photoSourcePoint, renderPhotoPreview, rotatePhoto, straightenPhoto, type PhotoEdit, type MarkerTip, type PhotoPoint, type PhotoRect, type PhotoText, type PhotoTextBox} from '../lib/photoEdit';
import {readPhotoMetadata, type PhotoMetadata} from '../lib/photoMetadata';
import {MediaDrawer} from './MediaDrawer';
import {ChatSharePicker} from './ChatSharePicker';
import {api} from '../lib/api';
import {uploadMessageMedia} from '../lib/messageUpload';
import {OverlayIconButton} from './OverlayIconButton';
import {isDesktopMediaPreview} from './useMediaDrawerGestures';
import './PhotoEditorDrawer.css';

type Tool = 'crop' | 'rotate' | 'mosaic' | 'marker' | 'text';
const tools = [
  ['crop', 'crop'], ['mosaic', 'grid_on'], ['rotate', 'rotate_right'],
  ['marker', 'marker'], ['text', 'text'],
] as const;
const ratios = [[9, 16], [4, 5], [5, 7], [3, 4], [3, 5], [2, 3]] as const;
type Preset = 'original' | 'free' | 'square' | number;
const markerColors = {
  red: '#ff514d', orange: '#ff9838', yellow: '#ffe141', green: '#40d68b',
  blue: '#459bff', violet: '#b58aff', white: '#ffffff', black: '#151619',
};
const markerTips = ['round', 'chisel', 'highlighter'] as const;
type TextStyle = Pick<PhotoText, 'color' | 'size' | 'weight'>;
type Draft = {file: File; id: string; edit: PhotoEdit; history: PhotoEdit[]; sent: boolean; skipped?: boolean};
type Gesture =
  | {type: 'text'; pointer: number; start: PhotoPoint; box: PhotoTextBox}
  | {type: 'crop'; start: PhotoPoint; crop: PhotoRect; edge: string}
  | {type: 'pinch'; center: PhotoPoint; span: number; crop: PhotoRect; anchor: PhotoPoint}
  | {type: 'brush'; pointer: number};

function scaleCrop(crop: PhotoRect, ratio: number, anchor?: PhotoPoint, shift?: PhotoPoint) {
  const scale = clampPhoto(ratio, Math.max(.04 / crop.width, .04 / crop.height), Math.min(1 / crop.width, 1 / crop.height));
  return centeredPhotoCrop(crop, crop.width * scale, crop.height * scale, anchor, shift);
}

function Icon({name}: {name: string}) {
  if (name === 'text') return <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M3 19 9 4l6 15M5 14h8M15 10h6m-3 0v9"/>
  </svg>;
  if (name === 'marker') return <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="m9 11 9-9 4 4-9 9-4-4Zm.5.5L6 13l-2 5 6-1 2.5-2.5M3 21h18"/>
  </svg>;
  return <span className="material-symbols-outlined" aria-hidden="true">{name}</span>;
}

function Check({checked, onChange, children, disabled}: {checked: boolean; onChange: (value: boolean) => void; children: ReactNode; disabled?: boolean}) {
  return <label className="photo-editor-check"><input type="checkbox" checked={checked} disabled={disabled} onChange={event => onChange(event.target.checked)}/>{children}</label>;
}

export function PhotoEditorDrawer({files, onClose, onComplete, onSend, allowFlash = true, omitMetadataByDefault = false, submitLabel, copyScope}: {
  files: File[];
  onClose: () => void;
  onComplete?: () => void;
  allowFlash?: boolean;
  omitMetadataByDefault?: boolean;
  submitLabel?: string;
} & ({onSend: (file: File, flash: boolean, id: string) => Promise<void>; copyScope?: never}
  | {copyScope: string; onSend?: never})) {
  const {t} = useI18n();
  const [drafts, setDrafts] = useState<Draft[]>(() => files.map(file => ({
    file, id: `photo:${crypto.randomUUID()}`, history: [], sent: false,
    edit: { ...initialPhotoEdit(), keepLocation: !omitMetadataByDefault, keepDescription: !omitMetadataByDefault },
  })));
  const [uris, setUris] = useState<string[]>([]);
  const [index, setIndex] = useState(0);
  const [tool, setTool] = useState<Tool>('crop');
  const [adjusting, setAdjusting] = useState(Boolean(copyScope));
  const [forwarding, setForwarding] = useState(false);
  const [savedCopy, setSavedCopy] = useState<PhotoEdit>();
  const [preset, setPreset] = useState<Preset>('original');
  const [turnedRatio, setTurnedRatio] = useState(false);
  const [rendered, setRendered] = useState<{edit: PhotoEdit; uri: string}>();
  const [brush, setBrush] = useState(.09);
  const [tip, setTip] = useState<MarkerTip>('round');
  const [ink, setInk] = useState(markerColors.red);
  const [textStyle, setTextStyle] = useState<TextStyle>({color: markerColors.white, weight: 600, size: .08});
  const [textId, setTextId] = useState<string>();
  const [textBoxes, setTextBoxes] = useState<PhotoTextBox[]>([]);
  const textInput = useRef<HTMLTextAreaElement>(null);
  const typing = useRef(false);
  const sizing = useRef(false);
  // Widths are thousandths of the short edge, independent of preview and export size.
  const [widths, setWidths] = useState({round: 18, chisel: 36, highlighter: 60});
  const [surface, setSurface] = useState({width: 1, height: 1});
  const [loaded, setLoaded] = useState<{index: number; image: HTMLImageElement; layers: ReturnType<typeof photoLayers>}>();
  const [metadata, setMetadata] = useState(() => new Map<File, PhotoMetadata>());
  const metadataRequests = useRef(new WeakMap<File, Promise<PhotoMetadata>>());
  const [loadFailed, setLoadFailed] = useState(false);
  const [progress, setProgress] = useState<{current: number; total: number}>();
  const [error, setError] = useState('');
  const [discard, setDiscard] = useState(false);
  const [stage, setStage] = useState<HTMLDivElement | null>(null);
  const frame = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const discardDialog = useRef<HTMLDivElement>(null);
  const pointers = useRef(new Map<number, PhotoPoint>());
  const gesture = useRef<Gesture>();
  const original = useRef<PhotoEdit>();
  const saved = useRef<{edit: PhotoEdit; history: PhotoEdit[]}>();
  const sliderStart = useRef<PhotoEdit>();
  const lastCropWheel = useRef(-Infinity);
  const cropWheel = useRef<(event: WheelEvent) => void>(() => undefined);
  const sending = useRef(false);
  const active = useRef(true);
  const draft = drafts[index];
  const {edit} = draft;
  const ready = loaded?.index === index ? loaded : undefined;
  const currentMetadata = metadata.get(draft.file);
  const dirty = drafts.some(item => !item.sent && !item.skipped && item.history.length > 0);
  useModalFocus(discardDialog, discard, () => setDiscard(false));

  useEffect(() => {
    active.current = true;
    const urls = files.map(file => URL.createObjectURL(file));
    setUris(urls);
    return () => {active.current = false; urls.forEach(url => URL.revokeObjectURL(url));};
  }, [files]);

  useLayoutEffect(() => {
    if (!stage) return;
    const observer = new ResizeObserver(([entry]) => setSurface({width: entry.contentRect.width, height: entry.contentRect.height}));
    observer.observe(stage);
    return () => observer.disconnect();
  }, [stage]);

  useLayoutEffect(() => {
    const node = frame.current;
    lastCropWheel.current = -Infinity;
    if (!adjusting || tool !== 'crop' || !node) return;
    const wheel = (event: WheelEvent) => cropWheel.current(event);
    node.addEventListener('wheel', wheel, {passive: false});
    return () => node.removeEventListener('wheel', wheel);
  }, [adjusting, ready, tool, stage]);

  useEffect(() => {
    if (!uris[index]) return;
    let current = true;
    setLoadFailed(false);
    void decodePhoto(uris[index]).then(image => {
      if (current) setLoaded({index, image, layers: photoLayers(image, 1280)});
    }).catch(() => {if (current) setLoadFailed(true);});
    return () => {current = false;};
  }, [uris, index]);

  useEffect(() => {
    let current = true;
    const loadNearbyMetadata = async () => {
      for (const position of [index, index - 1, index + 1]) {
        const file = files[position];
        if (!file) continue;
        let request = metadataRequests.current.get(file);
        if (!request) {
          request = readPhotoMetadata(file);
          metadataRequests.current.set(file, request);
        }
        const data = await request;
        if (!current) return;
        setMetadata(values => values.has(file) ? values : new Map(values).set(file, data));
      }
    };
    void loadNearbyMetadata();
    return () => {current = false;};
  }, [files, index]);

  const changedPixels = Boolean(edit.turns || edit.angle || edit.flipX || edit.flipY
    || edit.strokes.length || edit.texts.some(label => label.text.trim()) || edit.crop.width !== 1 || edit.crop.height !== 1);
  useLayoutEffect(() => {
    if (adjusting && ready && canvas.current) {
      const boxes = paintPhoto(canvas.current, ready.layers, edit);
      if (tool === 'text') setTextBoxes(boxes);
    }
  }, [ready, edit, adjusting, tool, stage]);
  useEffect(() => {
    if (!ready || !changedPixels || adjusting) return;
    let live = true, uri = '';
    const preview = renderPhotoPreview(ready.image, edit, ready.layers).canvas;
    preview.toBlob(blob => {
      if (!live || !blob) return;
      uri = URL.createObjectURL(blob);
      setRendered({edit, uri});
    }, 'image/webp', .9);
    return () => {live = false; if (uri) URL.revokeObjectURL(uri);};
  }, [ready, edit, adjusting, changedPixels]);

  const update = (change: (edit: PhotoEdit) => PhotoEdit, remember = true) => setDrafts(items =>
    items.map((item, i) => i === index ? {...item, edit: change(item.edit),
      history: remember ? [...item.history.slice(-29), item.edit] : item.history} : item),
  );

  const selectedText = edit.texts.find(label => label.id === textId);
  const style = selectedText ?? textStyle;
  const changeText = (change: Partial<TextStyle> & {text?: string}, remember = true) => {
    const {text, ...settings} = change;
    if (text === undefined) setTextStyle(previous => ({...previous, ...settings}));
    if (selectedText) {
      update(value => ({...value, texts: value.texts.map(label => label.id === textId ? {...label, ...change} : label)}), remember);
    } else if (text) {
      const {crop} = edit;
      const row = [.5, .66, .34, .82, .18][edit.texts.length % 5];
      const anchor = photoSourcePoint({x: crop.x + crop.width / 2, y: crop.y + crop.height * row}, edit, ratio);
      const label = {...textStyle, ...anchor, text, id: crypto.randomUUID()};
      setTextId(label.id);
      update(value => ({...value, texts: [...value.texts.filter(item => item.text.trim()), label]}));
    }
  };
  const addText = () => {
    if (selectedText) setTextStyle({color: selectedText.color, size: selectedText.size, weight: selectedText.weight});
    typing.current = false;
    setTextId(undefined);
    textInput.current?.focus();
  };
  const undo = () => setDrafts(items => items.map((item, i) => {
    if (i !== index || !item.history.length) return item;
    return {...item, edit: item.history[item.history.length - 1], history: item.history.slice(0, -1)};
  }));

  const switchPhoto = (next: number) => {
    if (adjusting || sending.current || next < 0 || next >= drafts.length || next === index) return;
    pointers.current.clear();
    gesture.current = original.current = undefined;
    setError('');
    setIndex(next);
    setTextId(undefined);
  };

  const close = () => {
    if (sending.current) return;
    if (discard) setDiscard(false);
    else if (dirty && savedCopy !== edit) setDiscard(true);
    else onClose();
  };

  const startAdjusting = () => {
    saved.current = {edit, history: draft.history};
    pointers.current.clear();
    original.current = gesture.current = undefined;
    setTool('crop');
    setPreset(edit.crop.width === 1 && edit.crop.height === 1 ? 'original' : 'free');
    setTurnedRatio(false);
    setAdjusting(true);
  };
  const finishAdjusting = () => {
    saved.current = undefined;
    pointers.current.clear();
    gesture.current = original.current = undefined;
    setAdjusting(false);
  };
  const cancelAdjusting = () => {
    const previous = saved.current;
    if (copyScope && !previous) return close();
    if (previous) setDrafts(items => items.map((item, position) => position === index ? {...item, ...previous} : item));
    finishAdjusting();
  };

  const point = (event: {clientX: number; clientY: number}) => {
    const bounds = frame.current!.getBoundingClientRect();
    return {x: (event.clientX - bounds.left) / bounds.width, y: (event.clientY - bounds.top) / bounds.height};
  };

  const begin = (event: PointerEvent<HTMLDivElement>) => {
    if (!ready || sending.current || draft.sent || event.button !== 0) return;
    if (tool !== 'crop' && pointers.current.size) return;
    const p = point(event);
    pointers.current.set(event.pointerId, p);
    event.currentTarget.setPointerCapture(event.pointerId);
    event.preventDefault();
    if (tool === 'text') {
      const box = textBoxes.find(item => item.id === (event.target as HTMLElement).closest<HTMLElement>('[data-text-id]')?.dataset.textId);
      if (box) {
        setTextId(box.id);
        original.current = edit;
        gesture.current = {type: 'text', pointer: event.pointerId, start: p, box};
      }
      textInput.current?.blur();
      return;
    }
    if (pointers.current.size === 2 && tool === 'crop') {
      const [a, b] = [...pointers.current.values()];
      const center = {x: (a.x + b.x) / 2, y: (a.y + b.y) / 2};
      const {crop} = edit;
      original.current ??= edit;
      gesture.current = {type: 'pinch', center, crop, span: Math.max(.02, Math.hypot(a.x - b.x, a.y - b.y)),
        anchor: {x: clampPhoto((center.x - crop.x) / crop.width, 0, 1), y: clampPhoto((center.y - crop.y) / crop.height, 0, 1)}};
      return;
    }
    if (pointers.current.size > 1) return;
    if (tool === 'mosaic' || tool === 'marker') {
      gesture.current = {type: 'brush', pointer: event.pointerId};
      const style = tool === 'mosaic' ? {type: 'mosaic' as const} : {type: tip, color: ink};
      const diameter = tool === 'mosaic' ? brush : widths[tip] / 1000;
      update(value => ({...value, strokes: [...value.strokes, {...style, points: [photoSourcePoint(p, value, ratio)],
        diameter: diameter / straightenPhoto(value.angle, ratio).scale}]}));
    } else {
      const target = event.target as HTMLElement;
      const edge = target.closest<HTMLElement>('[data-photo-edge]')?.dataset.photoEdge;
      if (tool === 'crop' && (edge || (edit.crop.width < .99 || edit.crop.height < .99) && target.closest('.photo-editor-crop'))) {
        original.current = edit;
        gesture.current = {type: 'crop', start: p, crop: edit.crop, edge: edge ?? ''};
      }
    }
  };

  const move = (event: PointerEvent<HTMLDivElement>) => {
    if (!gesture.current || !pointers.current.has(event.pointerId)) return;
    const p = point(event);
    pointers.current.set(event.pointerId, p);
    const action = gesture.current;
    if (action.type === 'text' && action.pointer === event.pointerId) {
      const {box, start} = action;
      const center = photoSourcePoint({x: box.x + box.width / 2 + p.x - start.x,
        y: box.y + box.height / 2 + p.y - start.y}, edit, ratio);
      update(value => ({...value, texts: value.texts.map(label => label.id === box.id ? {...label, ...center} : label)}), false);
    } else if (action.type === 'pinch') {
      const [a, b] = [...pointers.current.values()];
      if (!b) return;
      const scale = action.span / Math.max(.02, Math.hypot(a.x - b.x, a.y - b.y));
      const crop = scaleCrop(action.crop, scale, action.anchor,
        {x: action.center.x - (a.x + b.x) / 2, y: action.center.y - (a.y + b.y) / 2});
      update(value => ({...value, crop}), false);
    } else if (action.type === 'crop') {
      const {crop, edge, start} = action;
      const dx = p.x - start.x, dy = p.y - start.y;
      let next = centeredPhotoCrop(crop, crop.width, crop.height, undefined, {x: dx, y: dy});
      if (edge && preset === 'free') {
        const left = edge.includes('w') ? clampPhoto(crop.x + dx, 0, crop.x + crop.width - .04) : crop.x;
        const top = edge.includes('n') ? clampPhoto(crop.y + dy, 0, crop.y + crop.height - .04) : crop.y;
        const right = edge.includes('e') ? clampPhoto(crop.x + crop.width + dx, left + .04, 1) : crop.x + crop.width;
        const bottom = edge.includes('s') ? clampPhoto(crop.y + crop.height + dy, top + .04, 1) : crop.y + crop.height;
        next = {x: left, y: top, width: right - left, height: bottom - top};
      } else if (edge) {
        const west = edge.includes('w'), north = edge.includes('n');
        const anchorX = west ? crop.x + crop.width : crop.x;
        const anchorY = north ? crop.y + crop.height : crop.y;
        const horizontal = (west ? -dx : dx) / crop.width;
        const vertical = (north ? -dy : dy) / crop.height;
        const growth = 1 + (Math.abs(horizontal) >= Math.abs(vertical) ? horizontal : vertical);
        const maximum = Math.min((west ? anchorX : 1 - anchorX) / crop.width, (north ? anchorY : 1 - anchorY) / crop.height);
        const scale = Math.min(maximum, Math.max(.04 / crop.width, .04 / crop.height, growth));
        const width = crop.width * scale, height = crop.height * scale;
        next = {x: west ? anchorX - width : anchorX, y: north ? anchorY - height : anchorY, width, height};
      }
      update(value => ({...value, crop: next}), false);
    } else if (action.type === 'brush' && action.pointer === event.pointerId) {
      const samples = event.nativeEvent.getCoalescedEvents?.();
      const path = samples?.length ? samples.map(point) : [p];
      update(value => {
        const strokes = value.strokes.slice();
        const last = strokes[strokes.length - 1];
        if (!last) return value;
        const points = last.points.slice();
        for (const sample of path) {
          const next = photoSourcePoint({x: clampPhoto(sample.x, 0, 1), y: clampPhoto(sample.y, 0, 1)}, value, ratio);
          const previous = points[points.length - 1];
          if (previous.x !== next.x || previous.y !== next.y) points.push(next);
        }
        if (points.length === last.points.length) return value;
        strokes[strokes.length - 1] = {...last, points};
        return {...value, strokes};
      }, false);
    }
  };

  const end = (event: PointerEvent<HTMLDivElement>) => {
    if (event.type === 'pointerup' && gesture.current?.type === 'brush') move(event);
    if (!pointers.current.delete(event.pointerId)) return;
    if (pointers.current.size) return;
    gesture.current = undefined;
    const before = original.current;
    original.current = undefined;
    if (before) setDrafts(items => items.map((item, i) => i === index && item.edit !== before
      ? {...item, history: [...item.history.slice(-29), before]} : item));
  };

  const ratio = ready ? (edit.turns % 2 ? ready.image.naturalHeight / ready.image.naturalWidth : ready.image.naturalWidth / ready.image.naturalHeight) : 1;
  const stageWidth = Math.min(surface.width, surface.height * ratio);
  const ratioFor = (position: number, reverse = false) => {
    const [short, long] = ratios[position];
    return (ratio >= 1) !== reverse ? [long, short] : [short, long];
  };
  const selectRatio = (choice: Preset) => {
    const reverse = typeof choice === 'number' && preset === choice && !turnedRatio;
    setPreset(choice);
    setTurnedRatio(reverse);
    if (choice === 'free') return;
    if (choice === 'original') {update(value => ({...value, crop: fullPhoto})); return;}
    const [w, h] = choice === 'square' ? [1, 1] : ratioFor(choice, reverse);
    const normalized = w / h / ratio;
    update(value => ({...value, crop: centeredPhotoCrop(value.crop, Math.min(1, normalized), Math.min(1, 1 / normalized))}));
  };

  const send = async () => {
    if (!onSend) return;
    if (sending.current) return;
    sending.current = true;
    setError('');
    const queue = drafts.map((item, position) => ({item, position})).filter(({item}) => !item.sent && !item.skipped);
    try {
      for (const [position, {item, position: photoIndex}] of queue.entries()) {
        setProgress({current: position + 1, total: queue.length});
        try {
          const image = await decodePhoto(uris[photoIndex]);
          const metadata = item.edit.flash ? {} : await readPhotoMetadata(item.file);
          const output = await exportPhoto(image, item.edit, metadata, item.file);
          if (!active.current) return;
          await onSend(output, item.edit.flash, item.id);
          if (!active.current) return;
          setDrafts(items => items.map((entry, i) => i === photoIndex ? {...entry, sent: true} : entry));
        } catch (cause) {
          if (active.current) {
            setIndex(photoIndex);
            setError(cause instanceof Error && 'identifier' in cause ? cause.message : t('photo.sendFailed'));
          }
          return;
        }
      }
      if (active.current) (onComplete ?? onClose)();
    } finally {
      sending.current = false;
      if (active.current) setProgress(undefined);
    }
  };

  const locked = Boolean(progress) || draft.sent || draft.skipped;
  cropWheel.current = event => {
    if (locked || pointers.current.size || !event.deltaY || !isDesktopMediaPreview()) return;
    event.preventDefault();
    const {crop} = edit;
    const cursor = point(event);
    const anchor = {x: clampPhoto((cursor.x - crop.x) / crop.width, 0, 1), y: clampPhoto((cursor.y - crop.y) / crop.height, 0, 1)};
    const delta = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? surface.height : 1);
    const factor = Math.exp(clampPhoto(delta, -100, 100) * .002);
    const next = scaleCrop(crop, factor, anchor);
    if (Math.abs(crop.width - next.width) < .00001 && Math.abs(crop.height - next.height) < .00001) return;
    const remember = event.timeStamp - lastCropWheel.current > 220;
    lastCropWheel.current = event.timeStamp;
    update(value => ({...value, crop: scaleCrop(value.crop, factor, anchor)}), remember);
  };
  const pendingCount = drafts.filter(item => !item.sent && !item.skipped).length;
  const skipPhoto = () => {
    setDrafts(items => items.map((item, i) => i === index ? {...item, skipped: true} : item));
    const next = drafts.findIndex((item, i) => i > index && !item.sent && !item.skipped);
    switchPhoto(next >= 0 ? next : drafts.findIndex((item, i) => i !== index && !item.sent && !item.skipped));
  };
  const editStage = <div className="photo-editor-stage" ref={setStage}>
    {ready ? <div className="photo-editor-frame" ref={frame} tabIndex={0} aria-label={t('photo.canvas')}
      style={{width: stageWidth, height: stageWidth / ratio}} data-tool={tool}
      onPointerDown={begin} onPointerMove={move} onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end}
      onKeyDown={event => {
        if (tool !== 'crop' || locked || event.ctrlKey || event.metaKey || event.altKey || !['+', '=', '-'].includes(event.key)) return;
        event.preventDefault();
        const factor = event.key === '-' ? 1.12 : .89;
        update(value => ({...value, crop: scaleCrop(value.crop, factor)}));
      }}>
      <canvas ref={canvas} aria-hidden="true"/>
      {tool === 'text' && textBoxes.map(box => <button key={box.id} type="button" className="photo-text-box"
        data-text-id={box.id} aria-pressed={textId === box.id} aria-label={edit.texts.find(item => item.id === box.id)?.text}
        onClick={event => {if (!event.detail) {setTextId(box.id); textInput.current?.focus();}}}
        style={{left: box.x * 100 + '%', top: box.y * 100 + '%', width: box.width * 100 + '%', height: box.height * 100 + '%'}} />)}
      {tool === 'crop' && <div className="photo-editor-crop" style={{
        left: edit.crop.x * 100 + '%', top: edit.crop.y * 100 + '%',
        width: edit.crop.width * 100 + '%', height: edit.crop.height * 100 + '%',
      }}>
        <div className="photo-editor-grid" aria-hidden="true" />
        {['nw', 'ne', 'sw', 'se'].map(edge => <span key={edge} data-photo-edge={edge} className={`photo-editor-corner ${edge}`} />)}
      </div>}
    </div> : <p role="status">{t(loadFailed ? 'photo.decodeFailed' : 'common.loading')}</p>}
  </div>;
  const palette = (ink: string, setInk: (value: string) => void) => (
    <div className="photo-marker-colors" role="group" aria-label={t(tool === 'text' ? 'photo.textColor' : 'photo.markerColor')}>
      {Object.entries(markerColors).map(([key, color]) => <button type="button" key={key}
        aria-label={t(`photo.ink.${key}` as TranslationKey)} aria-pressed={color === ink} onClick={() => setInk(color)}>
        <span style={{backgroundColor: color}} />
      </button>)}
      <label className="photo-marker-custom" data-selected={!Object.values(markerColors).includes(ink)}>
        <span style={{color: ink}} />
        <input type="color" aria-label={t('photo.customColor')} value={ink} onChange={event => setInk(event.currentTarget.value)} />
      </label>
    </div>
  );
  const toolbar = <div className="photo-editor-tools">
    {tool === 'text' && <div className="photo-marker-panel photo-text-panel">
      <div className="photo-text-input">
        <textarea ref={textInput} rows={1} maxLength={280} value={selectedText?.text ?? ''}
          aria-label={t('photo.text')} placeholder={t('photo.textHint')}
          onBlur={() => {typing.current = false;}}
          onChange={event => {changeText({text: event.target.value}, !typing.current); typing.current = true;}} />
        <button type="button" aria-label={t('photo.addText')} onClick={addText}><Icon name="add"/></button>
        <button type="button" disabled={!selectedText} aria-label={t('common.delete')}
          onClick={() => update(value => ({...value, texts: value.texts.filter(label => label.id !== textId)}))}><Icon name="delete"/></button>
      </div>
      <div className="photo-marker-tips" role="group" aria-label={t('photo.weight')}>
        {([400, 600, 800] as const).map(weight => <button key={weight} type="button"
          aria-pressed={style.weight === weight} style={{fontWeight: weight}} onClick={() => changeText({weight})}>
          {t(`photo.weight.${weight}` as TranslationKey)}
        </button>)}
      </div>
      <label className="photo-marker-width">
        <input type="range" min={3} max={24} step={1} value={Math.round(style.size * 100)} aria-label={t('photo.textSize')}
          onPointerDown={event => {event.currentTarget.setPointerCapture(event.pointerId); sizing.current = false;}}
          onLostPointerCapture={() => {sizing.current = false;}}
          onChange={event => {changeText({size: event.currentTarget.valueAsNumber / 100}, !sizing.current);
            sizing.current = event.currentTarget.matches(':active');}} />
        <span aria-hidden="true" style={{fontWeight: style.weight, fontSize: 11 + style.size * 50}}>A</span>
      </label>
      {palette(style.color, color => changeText({color}))}
    </div>}
    {tool === 'crop' && <div className="photo-editor-ratios" aria-label={t('mediaDrawer.cropRatio')}>
      {(['original', 'free', 'square', ...ratios.map((_, position) => position)] as Preset[]).map(choice => (
        <button key={choice} type="button" aria-pressed={choice === preset} onClick={() => selectRatio(choice)}>
          {typeof choice === 'number' ? ratioFor(choice, preset === choice && turnedRatio).join(':')
            : t(choice === 'original' ? 'mediaDrawer.originalRatio' : choice === 'free' ? 'mediaDrawer.freeRatio' : 'mediaDrawer.squareRatio')}
        </button>
      ))}
    </div>}
    {tool === 'rotate' && <label className="photo-editor-scale">
      <output>{edit.angle}°</output>
      <input type="range" min={-45} max={45} step={1} value={edit.angle} aria-label={t('mediaDrawer.angle')}
        onPointerDown={event => {sliderStart.current = edit; event.currentTarget.setPointerCapture(event.pointerId);}}
        onPointerUp={() => {
          const previous = sliderStart.current;
          sliderStart.current = undefined;
          if (previous) setDrafts(items => items.map((item, i) => i === index && item.edit !== previous
            ? {...item, history: [...item.history.slice(-29), previous]} : item));
        }}
        onPointerCancel={() => {sliderStart.current = undefined;}}
        onDoubleClick={() => update(value => ({...value, angle: 0}))}
        onChange={event => {const angle = event.currentTarget.valueAsNumber; update(value => ({...value, angle}), !sliderStart.current);}} />
      <div className="photo-editor-ticks" aria-hidden="true"><span>−45°</span><span>0°</span><span>45°</span></div>
    </label>}
    {tool === 'mosaic' && <label className="photo-editor-scale">
      <output>{t('mediaDrawer.brushSize')}</output>
      <input type="range" min={3} max={24} step={1} value={Math.round(brush * 100)} aria-label={t('mediaDrawer.brushSize')}
        onChange={event => setBrush(event.currentTarget.valueAsNumber / 100)} />
      <div className="photo-editor-ticks" aria-hidden="true"><span>{t('photo.small')}</span><span>{t('photo.large')}</span></div>
    </label>}
    {tool === 'marker' && <div className="photo-marker-panel">
      <div className="photo-marker-tips" role="group" aria-label={t('photo.markerTip')}>
        {markerTips.map(type => <button key={type} type="button" aria-pressed={tip === type} onClick={() => setTip(type)}>
          <svg viewBox="0 0 36 14" width="36" height="14" aria-hidden="true" fill="currentColor">
            {type === 'chisel' ? <path d="M2 12 7 5Q15 9 22 5T34 2L29 9Q21 8 16 11T2 12"/> :
              <path d="M5 10C15 10 18 3 31 4" fill="none" stroke="currentColor" strokeWidth={type === 'round' ? 3 : 8}
                strokeLinecap={type === 'round' ? 'round' : 'square'} opacity={type === 'round' ? 1 : .55}/>}
          </svg>
          {t(`photo.marker.${type}` as TranslationKey)}
        </button>)}
      </div>
      <label className="photo-marker-width">
        <input type="range" min={4} max={120} step={2} value={widths[tip]} aria-label={t('mediaDrawer.brushSize')}
          onChange={event => setWidths({...widths, [tip]: event.currentTarget.valueAsNumber})} />
        <span aria-hidden="true"><i data-tip={tip} style={{width: 2 + widths[tip] / 5, backgroundColor: ink}} /></span>
      </label>
      {palette(ink, setInk)}
    </div>}
    <nav className="photo-editor-modes" aria-label={t('photo.edit')}>
      {tools.map(([key, icon]) => <button type="button" key={key} aria-pressed={tool === key} onClick={() => setTool(key)}>
        <Icon name={icon}/><span>{t(`photo.${key}` as TranslationKey)}</span>
      </button>)}
    </nav>
  </div>;
  const changeRotation = (change: (value: PhotoEdit) => PhotoEdit) => {
    update(change);
    setPreset('free');
  };
  const photoInfo = (position: number) => {
    const item = drafts[position];
    const {edit} = item;
    const disabled = Boolean(progress) || item.sent || item.skipped;
    const details = metadata.get(item.file);
    return <div className="photo-editor-info">
      <Check checked={edit.keepLocation} disabled={disabled || edit.flash} onChange={value => update(edit => ({...edit, keepLocation: value}))}>
        <span><strong>{t('photo.keepLocation')}</strong>
          {details?.latitude !== undefined && details.longitude !== undefined
            ? <small>{details.latitude.toFixed(4)}, {details.longitude.toFixed(4)}</small> : null}</span>
      </Check>
      <Check checked={edit.keepDescription} disabled={disabled || edit.flash} onChange={value => update(edit => ({...edit, keepDescription: value}))}>
        <span><strong>{t('photo.keepDescription')}</strong>{details?.description && <small>{details.description}</small>}</span>
      </Check>
      {allowFlash && <Check checked={edit.flash} disabled={disabled} onChange={value => update(edit => ({...edit, flash: value}))}>
        <span><strong>{t('photo.enableFlash')}</strong><small>{t('photo.flashHelp')}</small></span>
      </Check>}
      <p>{t(edit.flash ? 'photo.flashPrivacy' : omitMetadataByDefault ? 'photo.anonymousPrivacy' : 'photo.privacyHelp')}</p>
    </div>;
  };
  const activeUri = changedPixels ? rendered?.edit === edit ? rendered.uri : '' : uris[index] ?? '';
  const createShareFile = !locked && !edit.flash && ready
    ? async () => exportPhoto(ready.image, edit, copyScope ? {} : currentMetadata ?? await readPhotoMetadata(draft.file), draft.file)
    : undefined;
  return <MediaDrawer index={index} items={drafts.map((item, position) => ({
      id: item.id, kind: 'image', uri: position === index ? activeUri : uris[position] ?? '', thumbnailUri: uris[position],
    }))}
    altPrefix={t(copyScope ? 'photo.copy' : 'photo.photos')} onClose={close} onIndexChange={switchPhoto}
    onForward={copyScope && createShareFile ? () => setForwarding(true) : undefined}
    editor={{
      adjusting, busy: Boolean(progress), adjustDisabled: locked || loadFailed,
      sendDisabled: copyScope ? !createShareFile : !pendingCount || !uris.length || loadFailed && !draft.skipped,
      copy: Boolean(copyScope), onSaved: copyScope ? () => setSavedCopy(edit) : undefined,
      submitLabel: copyScope ? t('message.forward') : submitLabel, createShareFile,
      onSend: () => copyScope ? setForwarding(true) : void send(), onAdjust: startAdjusting, onDone: finishAdjusting, onCancel: cancelAdjusting,
      stage: editStage, tools: toolbar, info: photoInfo,
      headerActions: <>
        {tool === 'rotate' && !locked && <>
          <OverlayIconButton icon="flip" aria-label={t('photo.flipHorizontal')} onClick={() => changeRotation(value => flipPhoto(value, 'x'))} />
          <OverlayIconButton icon="rotate_90_degrees_cw" aria-label={t('photo.turn')} onClick={() => changeRotation(rotatePhoto)} />
        </>}
        <OverlayIconButton icon="undo" aria-label={t('photo.undo')} disabled={!draft.history.length || locked} onClick={undo} />
      </>,
      notice: <>
        {forwarding && copyScope && createShareFile && <ChatSharePicker open title={t('photo.forwardCopy')}
          onClose={() => setForwarding(false)} sendToChat={async (chatId, clientId) => {
            const file = await createShareFile();
            const {resource} = await uploadMessageMedia(file, 'image', undefined, undefined, copyScope);
            await api.sendMessage(chatId, 1, '', undefined, clientId, [], resource.resource_id, undefined, copyScope);
            setSavedCopy(edit);
          }} />}
        {progress || error || loadFailed || draft.sent || draft.skipped ? <div className="photo-editor-notice" role={error ? 'alert' : 'status'}>
          {progress ? `${progress.current} / ${progress.total}` : error || t(draft.skipped ? 'photo.skipped' : draft.sent ? 'photo.sent' : 'photo.decodeFailed')}
          {loadFailed && !locked && <button type="button" onClick={copyScope ? close : skipPhoto}>
            {t(copyScope ? 'common.back' : 'photo.skip')}
          </button>}
        </div> : null}
        {discard && <div ref={discardDialog} tabIndex={-1} className="photo-editor-discard" role="alertdialog" aria-modal="true" aria-label={t('photo.discard')}>
          <div><strong>{t('photo.discard')}</strong><button type="button" onClick={onClose}>{t('photo.discardChanges')}</button><button type="button" autoFocus onClick={() => setDiscard(false)}>{t('photo.continueEdit')}</button></div>
        </div>}
      </>,
    }} />;
}
