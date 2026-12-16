import {useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode, type RefObject} from 'react';
import {useI18n} from '../lib/language';
import {useAuth} from '../lib/auth';
import {api} from '../lib/api';
import {showToast} from '../lib/toast';
import {claimMediaPlayback, releaseMediaPlayback} from '../lib/mediaPlaybackFocus';
import {useMediaSource} from '../lib/useMediaSource';
import {mediaSourceCandidates} from '../lib/messageMedia';
import {resolveStableResourceUri} from '../lib/stableResource';
import {mediaInfoProgress, shouldCompleteSwipe, shouldDismissMedia, type MediaSize} from '../lib/mediaDrawerGeometry';
import {downloadMedia, mediaFile, saveMediaFile} from '../lib/downloadMedia';
import {copyText} from '../lib/presentation';
import type {ImageMetadataDTO, TinyUserDTO} from '../types';
import {FloatingDrawerScope} from './DesktopPanelWorkspace';
import {MediaMetadataPanel} from './MediaMetadataPanel';
import {MediaWaitFeedback} from './MediaWaitFeedback';
import {DrawerDismissButton, OverlayIconButton} from './OverlayIconButton';
import {SideDrawer} from './SideDrawer';
import {UserAvatar} from './UserAvatar';
import {MediaDrawerFilm} from './MediaDrawerFilm';
import {MediaDrawerSlide} from './MediaDrawerSlide';
import {MediaShareMenu} from './MediaShareMenu';
import {ChatVideoQualityMenu} from './ChatVideoQualityMenu';
import type {PlaybackSession} from '../lib/chatVideoQuality';
import {ChatSharePicker} from './ChatSharePicker';
import {useMediaDrawerCarousel} from './useMediaDrawerCarousel';
import {isDesktopMediaPreview, useMediaDrawerGestures} from './useMediaDrawerGestures';
import './MediaDrawer.css';
import { magicChatTimestampLabel, type ChatDateMagicWindow } from '../lib/chatDateMagic';
import { ChatDateMagicMark } from './ChatDateMagicMark';

export interface MediaLightboxItem {
  id?: number | string;
  chatVideoMessageId?: number | null;
  squareVideoMediaId?: number;
  uri: string;
  kind: 'image' | 'video';
  posterUri?: string | null;
  thumbnailUri?: string | null;
  width?: number | null;
  height?: number | null;
  detail?: ReactNode;
  imageMetadata?: ImageMetadataDTO | null;
  owner?: TinyUserDTO | null;
  createdAt?: number;
  downloadLabel?: string;
  referrerPolicy?: 'no-referrer';
  loop?: boolean;
  autoPlay?: boolean;
  deferPlayback?: boolean;
  onPlayRequest?: () => void;
  onPlaybackError?: () => void;
}

interface MediaDrawerEditor {
  adjusting: boolean;
  copy?: boolean;
  onSaved?: () => void;
  busy?: boolean;
  sendDisabled?: boolean;
  submitLabel?: string;
  onSend: () => void;
  createShareFile?: () => Promise<File>;
  adjustDisabled?: boolean;
  onAdjust: () => void;
  onDone: () => void;
  onCancel: () => void;
  info: (index: number) => ReactNode;
  stage?: ReactNode;
  tools?: ReactNode;
  headerActions?: ReactNode;
  notice?: ReactNode;
}

export interface MediaLightboxProps {
  companion?: {
    content: ReactNode;
    actions: ReactNode;
    shareTrigger: ReactNode;
    focused: boolean;
    toggle: () => void;
    positions: Map<string, number>;
  };
  initialInfo?: boolean;
  fixedFitImage?: {overlay?: ReactNode; onReady: () => void; onError: () => void};
  index: number;
  items: MediaLightboxItem[];
  altPrefix?: string;
  sharedDetail?: ReactNode;
  source?: {name: string; logo?: string; url?: string; author?: string};
  fileNamePrefix?: string;
  historyKey?: string;
  onClose: () => void;
  onIndexChange: (index: number) => void;
  totalCount?: number;
  onApproachingEnd?: () => void;
  onJumpToMessage?: () => void;
  onForward?: () => void;
  onEditPhoto?: (file: File) => void;
  onReply?: () => void;
  chatPreview?: boolean;
  dateMagic?: ChatDateMagicWindow | null;
  forwardLink?: string;
  onApproachingStart?: () => void;
  onBoundary?: (direction: 'older' | 'newer') => void;
  hasPrevious?: boolean;
  hasNext?: boolean;
  loading?: boolean;
  navigationLabel?: string;
  editor?: MediaDrawerEditor;
}

const icon = (name: string) => <span className="material-symbols-outlined" aria-hidden="true">{name}</span>;
const mediaKey = (item: MediaLightboxItem, index: number) => String(item.id ?? `${index}:${item.uri}`);
const closedVideo = {playing: false, muted: false};
const heldPlaybackRate = 2;
const timeCode = (time: number) => {
  const seconds = Number.isFinite(time) ? Math.max(0, Math.floor(time)) : 0;
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds / 60) % 60;
  return `${hours ? `${hours}:${String(minutes).padStart(2, '0')}` : minutes}:${String(seconds % 60).padStart(2, '0')}`;
};

function MediaDrawerSeek({video, immersive, bind}: {
  video: RefObject<HTMLVideoElement>;
  immersive: boolean;
  bind: (node: HTMLElement | null) => void;
}) {
  const {t} = useI18n();
  const [clock, setClock] = useState({current: 0, duration: 0});
  const [ranges, setRanges] = useState<Array<[number, number]>>([]);
  const dragging = useRef<number | null>(null);
  const [scrub, setScrub] = useState<number | null>(null);
  const [hover, setHover] = useState<number | null>(null);
  useLayoutEffect(() => {
    const node = video.current;
    if (!node) return;
    const sync = () => {
      const current = node.currentTime;
      const duration = Number.isFinite(node.duration) ? node.duration : 0;
      setClock(previous => previous.current === current && previous.duration === duration ? previous : {current, duration});
    };
    const buffer = () => {
      const spans = node.buffered;
      setRanges(Array.from({length: spans.length}, (_, i) => [spans.start(i), spans.end(i)]));
    };
    const events = ['timeupdate', 'loadedmetadata', 'durationchange', 'seeking', 'ended'];
    const buffering = ['progress', 'canplay', 'emptied', 'seeked'];
    sync();
    buffer();
    for (const event of events) node.addEventListener(event, sync);
    for (const event of buffering) node.addEventListener(event, buffer);
    return () => {
      for (const event of events) node.removeEventListener(event, sync);
      for (const event of buffering) node.removeEventListener(event, buffer);
    };
  }, [video]);

  const seek = (value: number) => {
    if (!video.current || !clock.duration) return;
    video.current.currentTime = value;
    setClock(previous => ({...previous, current: value}));
  };
  const finish = (value?: number) => {
    if (dragging.current !== null && value != null) seek(value);
    dragging.current = null;
    setScrub(null);
    setHover(null);
  };
  // WebKit's native range drag can stop at the first tap after pointer capture.
  // Map to the painted rail for both preview and commit, including its end caps.
  const targetTime = (event: {currentTarget: HTMLInputElement; clientX: number}) => {
    const rect = event.currentTarget.getBoundingClientRect();
    return clock.duration * Math.max(0, Math.min(1, (event.clientX - rect.left - 5) / Math.max(1, rect.width - 10)));
  };
  const percent = (value: number) => Math.min(100, value / (clock.duration || 1) * 100) + '%';
  const current = Math.min(scrub ?? clock.current, clock.duration);
  const preview = scrub ?? hover;
  return <div className="media-drawer-transport-seek media-drawer-mode-control" ref={bind} aria-hidden={immersive || undefined}>
    <span>{timeCode(current)}</span>
    <div className="media-timeline" data-scrubbing={scrub !== null}>
      <div className="media-timeline-track" aria-hidden="true">
        {ranges.map(([start, end], i) => <i key={i} style={{left: percent(start), width: percent(end - start)}}/>)}
        <b style={{width: percent(current)}}/>
        <span style={{left: percent(current)}}/>
      </div>
      <input type="range" min={0} max={clock.duration || 1} step="any" value={current}
        aria-valuetext={timeCode(current) + ' / ' + timeCode(clock.duration)}
        disabled={!clock.duration || immersive} aria-label={t('mediaDrawer.seek')}
        onPointerDown={event => {
          if (!event.isPrimary || event.button !== 0) return;
          event.preventDefault();
          dragging.current = event.pointerId;
          event.currentTarget.focus({preventScroll: true});
          event.currentTarget.setPointerCapture(event.pointerId);
          setScrub(targetTime(event));
        }}
        onPointerMove={event => {
          if (dragging.current === event.pointerId) setScrub(targetTime(event));
          else if (event.pointerType === 'mouse') setHover(targetTime(event));
        }}
        onPointerLeave={() => setHover(null)}
        onPointerUp={event => {if (event.pointerId === dragging.current) finish(targetTime(event));}}
        onPointerCancel={event => {if (event.pointerId === dragging.current) finish();}}
        onLostPointerCapture={event => {if (event.pointerId === dragging.current) finish();}}
        onKeyDown={event => {
          if (!['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp'].includes(event.key)) return;
          event.preventDefault();
          const forward = event.key === 'ArrowRight' || event.key === 'ArrowUp';
          seek(Math.max(0, Math.min(clock.duration, current + (forward ? 1 : -1) * (event.shiftKey ? 10 : 1))));
        }}
        onChange={event => {
          const value = event.currentTarget.valueAsNumber;
          if (dragging.current === null) seek(value);
        }}/>
      {preview !== null && clock.duration > 0 && <output aria-hidden="true" style={{left: percent(preview)}}>{timeCode(preview)}</output>}
    </div>
    <span>{timeCode(clock.duration)}</span>
  </div>;
}

export function MediaDrawer(props: MediaLightboxProps) {
  const index = Math.min(props.items.length - 1, Math.max(0, props.index));
  const item = props.items[index];
  return item ? <MediaDrawerContent {...props} index={index} item={item}/> : null;
}

function MediaDrawerContent({
  item, index, items, altPrefix, companion, editor, fixedFitImage, initialInfo, source: platform, sharedDetail, onEditPhoto,
  onClose, onIndexChange, onApproachingEnd, onApproachingStart, onJumpToMessage, onForward, onReply, chatPreview, dateMagic, forwardLink, onBoundary,
  hasNext, hasPrevious, loading, totalCount, navigationLabel, fileNamePrefix = 'frienden', historyKey,
}: MediaLightboxProps & {item: MediaLightboxItem}) {
  const {locale, t} = useI18n();
  const {session} = useAuth();
  const [mode, setMode] = useState<'default' | 'immersive'>('default');
  const [info, setInfo] = useState(initialInfo || !item.uri && item.kind === 'image' && Boolean(sharedDetail));
  const [infoHeight, setInfoHeight] = useState(0);
  const [exitOffset, setExitOffset] = useState<number>();
  const [sharing, setSharing] = useState(false);
  const [linkToForward, setLinkToForward] = useState('');
  const [failed, setFailed] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [sizes, setSizes] = useState<Record<string, MediaSize>>({});
  const [playback, setPlayback] = useState({...closedVideo, muted: Boolean(companion)});
  const [speedingUp, setSpeedingUp] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const videoSessions = useRef(new Map<string, PlaybackSession>());
  const [original, setOriginal] = useState<{key: string; url: string}>();
  const image = useRef<HTMLImageElement>(null);
  const closeRequestRef = useRef<(() => void) | null>(null);
  const replyAfterClose = useRef<() => void>();
  const filePosition = useRef({time: 0, playing: false});
  const videoIdentity = useRef<string>();
  const attemptedVideo = useRef(false);
  const reportedVideoFailure = useRef(false);
  const flashReady = useRef(false);
  const callback = useRef({onApproachingStart, onApproachingEnd});
  callback.current = {onApproachingStart, onApproachingEnd};
  const identity = mediaKey(item, index);
  const videoItem = item.kind === 'video';
  const target = videoItem && companion && item.squareVideoMediaId ? `square:${item.squareVideoMediaId}` as const
    : videoItem && chatPreview ? item.chatVideoMessageId : undefined;
  const scope = session && `${session.user.space_id}:${session.user.user_id}`;
  const qualityKey = target && scope ? `${scope}:${target}` : '';
  const originalSrc = original?.key === qualityKey ? original.url : undefined;
  useLayoutEffect(() => {setOriginal(undefined);}, [qualityKey]);
  const adjusting = editor?.adjusting === true;
  const immersive = mode === 'immersive' && !adjusting && !fixedFitImage;
  const leaving = exitOffset !== undefined;
  const interactionDisabled = adjusting || leaving || Boolean(fixedFitImage || editor?.busy);
  const statusText = videoItem ? t('media.video') : t('media.imagePreview');
  const title = altPrefix || statusText;
  const [phone, setPhone] = useState(false);
  const inDiscussion = companion?.focused === false;
  useLayoutEffect(() => {
    if (!inDiscussion) return;
    const query = matchMedia('(max-width: 719px), (max-height: 500px) and (pointer: coarse)');
    const update = () => setPhone(query.matches);
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, [inDiscussion]);
  const compactDiscussion = inDiscussion && phone;
  useLayoutEffect(() => {
    if (compactDiscussion) setInfo(false);
  }, [compactDiscussion]);
  const hasInfo = !compactDiscussion && !editor?.copy && Boolean(editor || initialInfo || item.imageMetadata?.status === 1 || item.detail || sharedDetail || platform?.url);
  const canShowInfo = hasInfo && !adjusting && !fixedFitImage;
  const infoOpen = Boolean(info && !compactDiscussion && !adjusting && !fixedFitImage && !immersive);
  const canBrowse = items.length > 1 || Boolean(hasPrevious || hasNext);
  const canGoBack = index > 0 || Boolean(hasPrevious && !loading);
  const canGoForward = index < items.length - 1 || Boolean(hasNext && !loading);
  const media = useMediaSource(fixedFitImage || editor ? '' : item.uri, undefined, item.kind);
  // Original grants belong to the player only. Sharing and downloads keep
  // using the ordinary message blob and its matching size label.
  const standardSrc = fixedFitImage || editor ? item.uri : media.src;
  const src = originalSrc || standardSrc;
  const sourceLink = forwardLink ?? platform?.url;
  const forward = onForward ?? (session && sourceLink && /^https?:\/\//i.test(sourceLink)
    ? () => setLinkToForward(sourceLink) : undefined);
  const carousel = useMediaDrawerCarousel({index, identity, count: items.length, onIndexChange});
  const cursor = index + carousel.offset;
  const first = Math.max(0, Math.floor(cursor) - 1);
  const last = Math.min(items.length - 1, Math.ceil(cursor) + 1);
  const activeInWindow = index >= first && index <= last;
  const sizeKey = (entry: MediaLightboxItem, position: number) => `${mediaKey(entry, position)}:${entry.uri}`;
  const sizeOf = (entry: MediaLightboxItem, position: number) => sizes[sizeKey(entry, position)]
    ?? {width: entry.width ?? 0, height: entry.height ?? 0};
  const rememberSize = (entry: MediaLightboxItem, position: number, width: number, height: number) => {
    if (!width || !height) return;
    const key = sizeKey(entry, position);
    setSizes(current => current[key]?.width === width && current[key]?.height === height ? current : {...current, [key]: {width, height}});
  };
  const go = (direction: -1 | 1) => {
    if (interactionDisabled) return;
    const next = index + direction;
    if (items[next]) carousel.settle(direction);
    else {
      carousel.settle(0);
      if (!loading && (direction < 0 ? hasPrevious : hasNext)) onBoundary?.(direction < 0 ? 'older' : 'newer');
    }
  };
  const changeMode = (next: typeof mode) => {
    setMode(next);
    if (next === 'immersive') setInfo(false);
  };
  const swipeDismiss = (offset: number) => {
    if (editor || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {closeRequestRef.current?.(); return;}
    setExitOffset(offset);
  };
  const speedUpVideo = (node: HTMLVideoElement) => {
    if (node !== video.current || node.paused || node.ended) return;
    const previousRate = node.playbackRate;
    let restored = false;
    node.playbackRate = heldPlaybackRate;
    setSpeedingUp(true);
    const restore = () => {
      if (restored) return;
      restored = true;
      node.removeEventListener('pause', restore);
      node.removeEventListener('ended', restore);
      node.playbackRate = previousRate;
      setSpeedingUp(false);
    };
    node.addEventListener('pause', restore);
    node.addEventListener('ended', restore);
    return restore;
  };
  const gestures = useMediaDrawerGestures({
    mediaKey: videoItem ? JSON.stringify([identity, src]) : identity, size: sizeOf(item, index), mode, infoOpen,
    disabled: interactionDisabled || !infoOpen && !src && !item.posterUri,
    canBrowse, desktopImageZoom: !videoItem, onVideoHold: speedUpVideo, onBrowse: go,
    onMode: changeMode, onSwipeStart: carousel.stop,
    onSwipeMove: offset => carousel.drag(Math.min(1, Math.max(-1, offset))),
    onSwipeEnd: (distance, speed, cancelled) => {
      if (!cancelled && shouldCompleteSwipe(distance, gestures.bounds.width, speed)) go(distance < 0 ? 1 : -1);
      else carousel.settle(0);
    },
    onVerticalRelease: (y, speed) => {
      if (y > 0) {
        if (shouldDismissMedia(y, gestures.bounds.height, speed)) swipeDismiss(y);
        return;
      }
      const threshold = Math.min(190, Math.max(92, gestures.bounds.height * .3));
      if (y <= -24 && canShowInfo && shouldCompleteSwipe(y, threshold, speed)) {setMode('default'); setInfo(true);}
    },
  });

  useLayoutEffect(() => {
    if (!leaving) return;
    const drawer = gestures.stageNode?.closest('.media-drawer');
    const close = () => {
      window.clearTimeout(fallback);
      drawer?.removeEventListener('transitionend', finished);
      closeRequestRef.current?.();
    };
    const finished = (event: Event) => {
      if (event.target === drawer && (event as TransitionEvent).propertyName === 'translate') close();
    };
    const fallback = window.setTimeout(close, 550);
    drawer?.addEventListener('transitionend', finished);
    return () => {
      window.clearTimeout(fallback);
      drawer?.removeEventListener('transitionend', finished);
    };
  }, [leaving, gestures.stageNode]);

  useLayoutEffect(() => {
    if (videoIdentity.current !== identity) {
      filePosition.current = {time: companion?.positions.get(identity) ?? 0, playing: Boolean(item.autoPlay)};
      setPlayback(current => ({...closedVideo, muted: current.muted}));
      videoIdentity.current = identity;
    }
    setFailed(false);
    setWaiting(false);
    attemptedVideo.current = Boolean(item.autoPlay);
    reportedVideoFailure.current = false;
    flashReady.current = false;
    const node = image.current;
    if (node?.complete && node.naturalWidth) {
      rememberSize(item, index, node.naturalWidth, node.naturalHeight);
      if (!fixedFitImage && !editor) media.ready();
    }
    if (video.current && video.current.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) media.ready();
  }, [identity, src, activeInWindow, gestures.stageNode]);

  useEffect(() => {
    if (!fixedFitImage || !src || !gestures.fitted.width || flashReady.current || !image.current?.naturalWidth) return;
    flashReady.current = true;
    fixedFitImage.onReady();
  }, [fixedFitImage, gestures.fitted.width, src]);
  useEffect(() => {
    if (index < 4) callback.current.onApproachingStart?.();
    if (items.length - index < 5) callback.current.onApproachingEnd?.();
  }, [index, items.length]);
  useEffect(() => {
    const node = video.current;
    if (!node) return;
    return () => {releaseMediaPlayback(node); node.pause();};
  }, [videoItem, src, activeInWindow, gestures.stageNode]);

  const dismiss = () => {
    if (editor?.busy) return;
    if (adjusting) editor.onCancel();
    else {
      onClose();
      const reply = replyAfterClose.current;
      replyAfterClose.current = undefined;
      reply?.();
    }
  };
  const videoError = () => {
    if (originalSrc) {
      const grant = videoSessions.current.get(qualityKey);
      if (grant?.url === originalSrc) grant.url = undefined;
      setOriginal(undefined);
      showToast(t('videoQuality.fallback'), 'info');
      return;
    }
    if (!item.onPlaybackError) {media.fail(); return;}
    if (!attemptedVideo.current || reportedVideoFailure.current) return;
    reportedVideoFailure.current = true;
    setWaiting(false);
    setFailed(true);
    item.onPlaybackError();
  };
  const play = () => {
    if (!src) {item.onPlayRequest?.(); return;}
    const node = video.current;
    if (!node) return;
    if (node.paused) {
      attemptedVideo.current = true;
      setWaiting(true);
      void node.play().catch(error => {
        if (node !== video.current || error instanceof DOMException && error.name === 'AbortError') return;
        setWaiting(false);
        videoError();
      });
    }
    else node.pause();
  };
  const rememberVideoPosition = (node: HTMLVideoElement) => {
    if (node !== video.current) return;
    filePosition.current = {time: node.currentTime, playing: !node.paused};
    if (companion && node.readyState >= HTMLMediaElement.HAVE_METADATA) {
      companion.positions.set(identity, node.ended || node.duration - node.currentTime < 0.3 ? 0 : node.currentTime);
    }
  };
  const switchQuality = (url?: string) => {
    const node = video.current;
    if (node && node.readyState >= HTMLMediaElement.HAVE_METADATA) updatePlayback(node);
    setOriginal(url ? {key: qualityKey, url} : undefined);
    if (!url && media.phase === 'error') media.retry();
  };
  const updatePlayback = (node: HTMLVideoElement) => {
    if (node !== video.current) return;
    rememberVideoPosition(node);
    const {paused, muted} = node;
    setPlayback(previous => previous.playing === !paused && previous.muted === muted ? previous : {playing: !paused, muted});
  };
  const editRequest = useRef(0);
  useLayoutEffect(() => {
    setSharing(false);
    return () => {editRequest.current++;};
  }, [identity, standardSrc, scope]);
  const editPhoto = onEditPhoto && !videoItem && !fixedFitImage && !editor && standardSrc ? async () => {
    const request = ++editRequest.current;
    setSharing(true);
    try {
      const file = await mediaFile(standardSrc, fileNamePrefix);
      if (request === editRequest.current) onEditPhoto(file);
    } catch {
      if (request === editRequest.current) showToast(t('media.downloadFailed'), 'error');
    } finally {
      if (request === editRequest.current) setSharing(false);
    }
  } : undefined;
  const shareNative = async () => {
    setSharing(true);
    try {
      if (platform?.url) {
        if (navigator.share) await navigator.share({title, url: platform.url});
        else {await copyText(platform.url); showToast(t('mediaDrawer.linkCopied'));}
      } else {
        const file = editor?.createShareFile ? await editor.createShareFile() : await mediaFile(standardSrc, fileNamePrefix);
        if (navigator.canShare?.({files: [file]})) {
          try {await navigator.share({files: [file]});}
          catch (error) {if (error instanceof DOMException && error.name === 'NotAllowedError') saveMediaFile(file); else throw error;}
        } else saveMediaFile(file);
      }
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) showToast(t('media.downloadFailed'), 'info');
    } finally {setSharing(false);}
  };
  const download = () => {
    const saving = editor?.createShareFile ? editor.createShareFile().then(file => {
      saveMediaFile(file);
      editor.onSaved?.();
    }) : downloadMedia(standardSrc, fileNamePrefix);
    void saving.catch(error => showToast(t(error instanceof Error && error.message === 'media_processing'
      ? 'media.downloadProcessing' : 'media.downloadFailed'), 'info'));
  };
  const sentAt = useMemo(() => {
    const date = item.createdAt ? new Date(item.createdAt * 1000) : null;
    if (!date || !Number.isFinite(date.getTime())) return null;
    return {date, label: new Intl.DateTimeFormat(locale, {month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'}).format(date)};
  }, [item.createdAt, locale]);
  const magicTime = item.createdAt ? magicChatTimestampLabel(dateMagic, item.createdAt, locale) : undefined;
  const dimmed = immersive || adjusting;
  const loadingPhase = fixedFitImage || editor
    ? (gestures.fitted.width || adjusting ? 'idle' : 'loading')
    : originalSrc ? 'idle' : media.phase;
  const {bounds, verticalDrag, transform} = gestures;
  const dismissDrag = verticalDrag?.direction === 'down';
  const dismissOffset = exitOffset ?? (dismissDrag ? verticalDrag.offset : 0);
  const dismissOpacity = 1 - Math.min(.42, dismissOffset / Math.max(1, bounds.height) * .9);
  const dismissClass = leaving ? ' is-leaving-media' : dismissDrag ? ' is-tracking-dismiss' : '';
  const infoPull = infoOpen ? 1 : canShowInfo && verticalDrag?.direction === 'up'
    ? mediaInfoProgress(false, verticalDrag.offset, infoHeight) : 0;
  const closeInfo = () => setInfo(false);
  const canZoom = !videoItem && Boolean(src && gestures.fitted.width) && !interactionDisabled;
  const canShare = !compactDiscussion && Boolean(editor ? editor.createShareFile : src || platform?.url || forward || onReply);
  const defaultControl = useCallback((node: HTMLElement | null) => {
    if (!node) return;
    if (immersive && node.contains(document.activeElement)) gestures.stage.current?.focus({preventScroll:true});
    node.inert = immersive;
  }, [immersive, gestures.stage]);
  const zoomed = transform.scale > 1.003;
  const zoomPercent = useMemo(() => new Intl.NumberFormat(locale, {style: 'percent', maximumFractionDigits: 0}), [locale]);
  const toggleInfo = () => {
    if (infoOpen) {closeInfo(); return;}
    if (!canShowInfo) return;
    gestures.fit();
    setInfo(true);
  };
  const toggleImmersive = () => {
    if (companion) return companion.toggle();
    if (immersive) gestures.fit();
    else changeMode('immersive');
  };
  const showFullscreen = () => {
    const node = video.current as (HTMLVideoElement & {webkitEnterFullscreen?: () => void}) | null;
    if (!node) return;
    if (node.readyState < HTMLMediaElement.HAVE_METADATA) return;
    if (node.webkitEnterFullscreen) {
      try {node.webkitEnterFullscreen();} catch {if (companion && !companion.focused) companion.toggle();}
      return;
    }
    const restore = () => {
      if (document.fullscreenElement === node) return;
      node.controls = false;
      document.removeEventListener('fullscreenchange', restore);
    };
    node.controls = true;
    document.addEventListener('fullscreenchange', restore);
    void node.requestFullscreen().catch(restore);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    const target = event.target as HTMLElement;
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || event.nativeEvent.isComposing || interactionDisabled
      || target.closest('input,textarea,select,[contenteditable],[role="alertdialog"]')) return;
    const key = event.key;
    if ((key === 'ArrowLeft' || key === 'ArrowRight') && canBrowse) {
      event.preventDefault();
      if (!event.repeat) go(key === 'ArrowLeft' ? -1 : 1);
      return;
    }
    if (key === 'Enter' && target === gestures.stage.current && (src || item.posterUri)) {
      event.preventDefault();
      toggleImmersive();
      return;
    }
    if (!isDesktopMediaPreview()) return;
    if (key.toLowerCase() === 'i' && (canShowInfo || infoOpen)) {
      event.preventDefault();
      if (!event.repeat) toggleInfo();
    } else if (key.toLowerCase() === 'f' && (src || item.posterUri)) {
      event.preventDefault();
      if (!event.repeat) toggleImmersive();
    } else if (canZoom && !infoOpen && ['+', '=', '-', '0'].includes(key)) {
      event.preventDefault();
      if (key === '0') gestures.fit();
      else gestures.stepZoom(key === '-' ? -1 : 1);
    } else if (key === ' ' && videoItem && (src || item.onPlayRequest) && !target.closest('button,a')) {
      event.preventDefault();
      if (!event.repeat) play();
    }
  };
  const Identity = onJumpToMessage ? 'button' : 'div';
  const identityLabel = item.owner?.name || platform?.author || platform?.name || title;

  const shareMenu = canShare && <MediaShareMenu key={identity} share={src || platform?.url ? () => void shareNative() : undefined}
    download={src ? download : undefined} edit={editPhoto} forward={forward}
    reply={onReply ? () => {replyAfterClose.current = onReply; closeRequestRef.current?.();} : undefined}
    trigger={companion?.focused ? companion.shareTrigger : undefined}
    downloadLabel={item.downloadLabel} disabled={sharing || interactionDisabled} suppressed={immersive && !companion?.focused} />;
  const qualityMenu = target && scope ? <ChatVideoQualityMenu key={qualityKey} target={target} scope={scope}
    sessions={videoSessions.current} original={Boolean(originalSrc)}
    disabled={interactionDisabled || (!companion && immersive)} onSelect={switchQuality}/> : null;
  const nativeFullscreen = document.fullscreenEnabled || 'webkitEnterFullscreen' in HTMLVideoElement.prototype;
  return <FloatingDrawerScope standalone>
    <SideDrawer open fullscreen fullViewport={!!companion} headerless floatingBack={false} trapFocus historyMode={historyKey ? 'stack' : 'route'} historyKey={historyKey}
      backdropClassName={`media-drawer-backdrop${dismissClass}`}
      backdropStyle={{'--media-dismiss-opacity': leaving ? 0 : dismissOpacity} as CSSProperties}
      closeRequestRef={closeRequestRef}
      className={`media-drawer${companion ? ' has-companion' + (companion.focused ? ' is-focused' : '') : ''}${dimmed || companion ? ' is-dark-media' : ''}${dismissClass}`}
      style={{'--media-dismiss-opacity': dismissOpacity, '--media-dismiss-offset': leaving ? '100dvh' : `${dismissOffset}px`} as CSSProperties}
      title={title} onClose={dismiss}>
      <section className={`media-drawer-layout${infoOpen ? ' has-media-info' : ''}${adjusting ? ' is-adjusting' : ''}${immersive ? ' is-immersive-media' : ''}${fixedFitImage ? ' is-flash-media' : ''}`}
        onKeyDown={onKeyDown}>
        <div className={`media-drawer-stage${gestures.dragging ? ' is-dragging' : ''}${verticalDrag || leaving ? ' is-vertical-drag' : ''}`}
          data-zoomable={canZoom && !infoOpen} data-zoomed={zoomed} tabIndex={interactionDisabled ? undefined : 0}
          aria-label={adjusting ? undefined : t('photo.canvas')} ref={gestures.bindStage} {...gestures.events}
          onContextMenu={event => {
            if ((event.target as Element).closest(chatPreview || fixedFitImage ? '.media-drawer-canvas' : 'video.media-drawer-canvas')) event.preventDefault();
          }}>
          {adjusting ? editor.stage : items.slice(first, last + 1).map((entry, visibleIndex) => {
            const position = first + visibleIndex;
            const active = position === index;
            if (fixedFitImage && !active) return null;
            const entryImage = entry.kind === 'image';
            const imageSrc = active ? src : editor ? entry.uri : mediaSourceCandidates(resolveStableResourceUri(entry.uri) ?? entry.uri).primary;
            const infoContent = !fixedFitImage && (editor?.info(position) ?? <>
              {platform?.url ? <a className="media-drawer-source" href={platform.url} target="_blank" rel="noreferrer">
                {platform.logo && <img src={platform.logo} alt="" />}{platform.name}{icon('north_east')}
              </a> : null}
              {(entry.imageMetadata || !entry.detail && !sharedDetail && !platform?.url) && <MediaMetadataPanel
                kind={entry.kind} metadata={entry.imageMetadata} owner={entry.owner} />}
              {entry.detail}{sharedDetail}
            </>);
            return <MediaDrawerSlide key={mediaKey(entry, position)} active={active} offset={position - cursor}
              bounds={bounds} size={sizeOf(entry, position)} transform={active ? transform : undefined}
              info={infoContent} infoOpen={infoOpen} infoProgress={infoPull}
              stage={gestures.stage} onInfoHeight={setInfoHeight} onCloseInfo={closeInfo}>
              {active && videoItem && src ? <video key={src} ref={video} className="media-drawer-canvas" src={src}
                poster={item.posterUri ?? undefined} playsInline preload={item.deferPlayback ? 'none' : 'metadata'} loop={item.loop} muted={playback.muted}
                onLoadedMetadata={event => {
                  const node = event.currentTarget;
                  rememberSize(entry, position, node.videoWidth, node.videoHeight);
                  if (filePosition.current.time && Number.isFinite(node.duration)) node.currentTime = Math.min(node.duration, filePosition.current.time);
                  if (filePosition.current.playing) void node.play().catch(() => {
                    if (node === video.current) {setWaiting(false); updatePlayback(node);}
                  });
                  else setWaiting(false);
                  updatePlayback(node);
                }}
                onCanPlay={() => {setWaiting(false); if (!originalSrc) media.ready();}}
                onLoadStart={() => {if (originalSrc) setWaiting(true);}}
                onVolumeChange={event => {
                  const muted = event.currentTarget.muted;
                  setPlayback(previous => previous.muted === muted ? previous : {...previous, muted});
                }}
                onWaiting={event => {if (!event.currentTarget.paused) setWaiting(true);}}
                onPlaying={() => setWaiting(false)}
                onTimeUpdate={event => rememberVideoPosition(event.currentTarget)}
                onPlay={event => {
                  const node = event.currentTarget;
                  node.preload = 'auto';
                  claimMediaPlayback(node);
                  updatePlayback(node);
                }}
                onPause={event => {setWaiting(false); releaseMediaPlayback(event.currentTarget); updatePlayback(event.currentTarget);}}
                onEnded={event => updatePlayback(event.currentTarget)}
                onError={videoError} /> : null}
              {entryImage && imageSrc ? <img ref={active ? image : undefined} className="media-drawer-canvas" src={imageSrc}
                alt={active ? title : ''} draggable={false} referrerPolicy={entry.referrerPolicy}
                onLoad={event => {
                  rememberSize(entry, position, event.currentTarget.naturalWidth, event.currentTarget.naturalHeight);
                  if (active && !fixedFitImage && !editor) media.ready();
                }}
                onError={active ? fixedFitImage?.onError ?? (editor ? () => setFailed(true) : entry.onPlaybackError ?? media.fail) : undefined} /> : null}
              {!entryImage && (!active || !src) && entry.posterUri ? <img className="media-drawer-canvas" alt="" src={entry.posterUri}
                draggable={false} referrerPolicy={entry.referrerPolicy}
                onLoad={entry.width && entry.height ? undefined : event => rememberSize(entry, position, event.currentTarget.naturalWidth, event.currentTarget.naturalHeight)} /> : null}
              {active && <>
                {videoItem && speedingUp && <div className="media-drawer-speed" role="status">
                  {icon('fast_forward')}{t('mediaDrawer.holdSpeed', {rate: heldPlaybackRate})}
                </div>}
                {src && (!item.deferPlayback || attemptedVideo.current) && <MediaWaitFeedback phase={failed ? 'error' : waiting ? 'buffering' : loadingPhase}
                  loadingLabel={videoItem ? t('common.loading') : undefined}
                  onRetry={fixedFitImage || editor || item.onPlaybackError ? undefined : media.retry} />}
                {fixedFitImage && !src && <MediaWaitFeedback phase="loading" />}
                {videoItem && !playback.playing && (src && !failed || item.onPlayRequest) && <OverlayIconButton icon="play_arrow"
                  className="media-drawer-play" aria-label={t('media.play')} onClick={play} />}
              </>}
            </MediaDrawerSlide>;
          })}
        </div>

        {canBrowse && !adjusting && !fixedFitImage && <div className="media-drawer-navigation media-drawer-desktop">
          <OverlayIconButton icon="chevron_left" aria-label={t('mediaDrawer.previous')} title={t('mediaDrawer.previous')}
            aria-keyshortcuts="ArrowLeft" aria-disabled={!canGoBack || interactionDisabled} onClick={() => {if (canGoBack) go(-1);}} />
          <OverlayIconButton icon="chevron_right" aria-label={t('mediaDrawer.next')} title={t('mediaDrawer.next')}
            aria-keyshortcuts="ArrowRight" aria-disabled={!canGoForward || interactionDisabled} onClick={() => {if (canGoForward) go(1);}} />
        </div>}

        <header className="media-drawer-top" aria-label={adjusting ? t('photo.edit') : undefined}>
          <DrawerDismissButton className="media-drawer-dismiss" disabled={editor?.busy || leaving} onClick={() => closeRequestRef.current?.()} />
          {adjusting && <div className="media-drawer-editor-actions">{editor.headerActions}</div>}
          {!adjusting && (!companion || companion.focused) && <Identity className="media-drawer-identity media-drawer-mode-control" onClick={onJumpToMessage}
            ref={defaultControl} aria-hidden={immersive || undefined}
            type={onJumpToMessage ? 'button' : undefined}
            title={onJumpToMessage ? t('messageSearch.jumpToMessage') : undefined}
            aria-label={onJumpToMessage ? `${identityLabel} · ${t('messageSearch.jumpToMessage')}` : undefined}>
            {item.owner && <UserAvatar className="media-drawer-avatar" name={item.owner.name}
              uri={item.owner.avatar_uri} cacheKey={item.owner.avatar_cache_key} />}
            {!item.owner && platform?.logo && <img className="media-drawer-avatar" src={platform.logo} alt="" />}
            <span className="media-drawer-identity-text">
              <strong>{identityLabel}</strong>
              {magicTime ? <small><ChatDateMagicMark label={magicTime} /></small>
                : sentAt ? <time dateTime={sentAt.date.toISOString()}>{sentAt.label}</time>
                : !fixedFitImage && (items.length > 1 || totalCount) ? <small>{navigationLabel ?? `${index + 1} / ${totalCount ?? items.length}`}</small> : null}
            </span>
            {onJumpToMessage && icon('arrow_outward')}
          </Identity>}
          {companion && items.length > 1 && <span className="media-page-number">{index + 1} / {items.length}</span>}
          <div className="media-drawer-top-actions">
            {companion && qualityMenu}
            {companion && <OverlayIconButton icon={companion.focused ? 'forum' : 'open_in_full'}
              aria-label={t(companion.focused ? 'square.comments' : 'mediaDrawer.immersive')} onClick={companion.toggle}/>}
            {fixedFitImage?.overlay}
            {(canShowInfo || infoOpen) && <OverlayIconButton icon="info" className="media-drawer-desktop"
              aria-label={t('mediaDrawer.info')} title={t('mediaDrawer.info')} aria-keyshortcuts="I"
              aria-pressed={infoOpen} disabled={interactionDisabled} onClick={toggleInfo} />}
            {!companion && !adjusting && !fixedFitImage && (src || item.posterUri) && <OverlayIconButton
              icon={immersive ? 'fullscreen_exit' : 'fullscreen'} className="media-drawer-desktop"
              aria-label={t(immersive ? 'mediaDrawer.exitImmersive' : 'mediaDrawer.immersive')}
              title={t(immersive ? 'mediaDrawer.exitImmersive' : 'mediaDrawer.immersive')}
              aria-keyshortcuts="F" disabled={interactionDisabled} onClick={toggleImmersive} />}

            {adjusting ? <button className="media-drawer-done" type="button" onClick={editor.onDone}>{t('common.done')}</button> : null}
            {editor?.copy && !adjusting && <OverlayIconButton icon="download" aria-label={t('common.save')}
              title={t('common.save')} disabled={!editor.createShareFile} onClick={download} />}
            {editor && !adjusting && <span className="media-drawer-mode-control" ref={defaultControl} aria-hidden={immersive || undefined}>
              <OverlayIconButton icon={editor.busy ? 'progress_activity' : editor.copy ? 'forward' : editor.submitLabel ? 'check' : 'send'}
                aria-label={editor.submitLabel || t('common.send')} disabled={editor.busy || editor.sendDisabled} onClick={editor.onSend} />
            </span>}
          </div>
        </header>

        {!fixedFitImage && !infoOpen && <footer className="media-drawer-bottom" style={{opacity: 1 - infoPull}}>
          {adjusting ? editor.tools : <>
            {videoItem && src && <div className="media-drawer-transport">
              <OverlayIconButton icon={playback.playing ? 'pause' : 'play_arrow'} aria-label={t(playback.playing ? 'media.pause' : 'media.play')} onClick={play} />
              <MediaDrawerSeek key={`${identity}:${src}`} video={video} immersive={immersive} bind={defaultControl}/>
              <OverlayIconButton icon={playback.muted ? 'volume_off' : 'volume_up'} aria-label={t(playback.muted ? 'mediaDrawer.unmute' : 'mediaDrawer.mute')}
                onClick={() => {if (video.current) {video.current.muted = !video.current.muted; updatePlayback(video.current);}}} />
              {nativeFullscreen && !immersive && <OverlayIconButton icon="fullscreen" aria-label={t('common.fullscreen')}
                onClick={showFullscreen} disabled={waiting || failed}/>}
            </div>}
            {canBrowse && <div className="media-drawer-mode-fold media-drawer-film-fold" ref={defaultControl} aria-hidden={immersive || undefined}>
              <div className="media-drawer-fold-inner media-drawer-mode-control">
                <MediaDrawerFilm items={items} index={index} width={bounds.width} carousel={carousel}
                  canLoadPrevious={hasPrevious} canLoadNext={hasNext} loading={loading} disabled={interactionDisabled} go={go} />
              </div>
            </div>}
            {(canShare && !companion?.focused || canZoom || editor || hasInfo || (!companion && qualityMenu)) && <div className="media-drawer-mode-fold media-drawer-actions-fold" data-zoomable={canZoom}>
              <div className="media-drawer-fold-inner"><div className="media-drawer-footer-actions">
              {canShare && !companion?.focused && <div className="media-drawer-share-action media-drawer-mode-control" ref={defaultControl} aria-hidden={immersive || undefined}>
                {shareMenu}
              </div>}
              {!companion && qualityMenu ? <div className="media-drawer-center-actions media-drawer-mode-control"
                ref={defaultControl} aria-hidden={immersive || undefined}>
                {qualityMenu}
              </div> : null}
              {(canZoom || editor || editPhoto) && <div className="media-drawer-center-actions">
                {canZoom && <div className="media-drawer-zoom media-drawer-desktop" role="group" aria-label={t('mediaDrawer.zoom')}>
                  <OverlayIconButton icon="remove" aria-label={t('media.zoomOut')} title={t('media.zoomOut')}
                    aria-disabled={!zoomed} aria-keyshortcuts="-" onClick={() => {if (zoomed) gestures.stepZoom(-1);}} />
                  <button type="button" className="media-drawer-zoom-fit" title={t('media.fitPage')}
                    aria-label={`${t('media.fitPage')} (${zoomPercent.format(transform.scale)})`} aria-keyshortcuts="0" onClick={gestures.fit}>
                    {zoomPercent.format(transform.scale)}
                  </button>
                  <OverlayIconButton icon="add" aria-label={t('media.zoomIn')} title={t('media.zoomIn')}
                    aria-disabled={transform.scale >= gestures.fitted.maximum} aria-keyshortcuts="+"
                    onClick={() => {if (transform.scale < gestures.fitted.maximum) gestures.stepZoom(1);}} />
                </div>}
                {editPhoto && !companion && <span className="media-drawer-mode-control" ref={defaultControl} aria-hidden={immersive || undefined}>
                  <OverlayIconButton icon={sharing ? 'progress_activity' : 'tune'} aria-label={t('photo.editCopy')}
                    title={t('photo.editCopy')} disabled={sharing} onClick={editPhoto} />
                </span>}
                {editor && <span className="media-drawer-mode-control" ref={defaultControl} aria-hidden={immersive || undefined}>
                  <OverlayIconButton icon="tune" className="media-drawer-adjust" aria-label={t('mediaDrawer.adjust')}
                    disabled={editor.busy || editor.adjustDisabled || !src} onClick={editor.onAdjust} />
                </span>}
              </div>}
              {hasInfo && <span className="media-drawer-info-action media-drawer-mode-control" ref={defaultControl} aria-hidden={immersive || undefined}>
                <OverlayIconButton icon="info" aria-label={t('mediaDrawer.info')} onClick={toggleInfo} />
              </span>}
              </div></div>
            </div>}
          </>}
        </footer>}
        {editor?.notice}
      </section>
      {companion && <>
        {companion.focused && <div className="media-companion-actions">{companion.actions}{shareMenu}</div>}
        <div className="media-companion" aria-hidden={companion.focused}
          ref={node => {if (node) node.inert = companion.focused;}}>{companion.content}</div>
      </>}
      {linkToForward && <ChatSharePicker open title={t('message.forwardTitle')} onClose={() => setLinkToForward('')}
        sendToChat={(chatId, clientId) => api.sendMessage(chatId, 0, linkToForward, undefined, clientId)} />}
    </SideDrawer>
  </FloatingDrawerScope>;
}
