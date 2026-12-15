import {useLayoutEffect, useRef, useState, type ReactNode} from 'react';
import {useI18n} from '../lib/language';
import {useAuth} from '../lib/auth';
import {isSocialUrl, socialShareTitle, socialState} from '../lib/socialSharePresentation';
import {useSocialPreview} from '../lib/useSocialPreview';
import type {SquareStatementDTO} from '../types';
import {isDouyinVideoData} from './DouyinVideoPreview';
import {isSocialMediaData} from './SocialMediaPreview';
import {MediaLightbox, type MediaLightboxItem} from './ImageLightbox';
import {MediaMetadataPanel} from './MediaMetadataPanel';
import {SideDrawer} from './SideDrawer';
import {ContentLoader} from './BoundaryState';
import {SquareMediaAction} from './SquareFeedAttachment';
import './SquarePostReader.css';

export type PostEntry = 'media' | 'comment' | 'body';

const glyphs = {
  comment: 'M21 11.5c0 4.8-4 8.5-9 8.5a10 10 0 0 1-4-.8L3 21l1.4-4.7A8 8 0 0 1 3 11.5C3 6.7 7 3 12 3s9 3.7 9 8.5Z M8.5 11.5h.1m3.4 0h.1m3.4 0h.1',
  like: 'M12 21C9.6 19.3 2.4 14.3 2.4 9A5.4 5.4 0 0 1 12 5.5 5.4 5.4 0 0 1 21.6 9c0 5.3-7.2 10.3-9.6 12Z',
  forward: 'M3 19c.5-6.6 3.3-10.8 10.6-11.4V3.5l8 7.4-8 7.3V14C9 14 5.8 15.5 3 19Z',
};

export function ReaderAction({kind, label, count}: {kind: keyof typeof glyphs; label: string; count?: number}) {
  return <>
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor"
      strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round"><path d={glyphs[kind]}/></svg>
    <span>{label}</span>{!!count && <small>{count >= 1000
      ? new Intl.NumberFormat(document.documentElement.lang || undefined, {notation: 'compact'}).format(count)
      : count}</small>}
  </>;
}

interface Props {
  statement?: SquareStatementDTO | null;
  entry: PostEntry;
  start: number;
  positions: Map<string, number>;
  onIndex: (index: number) => void;
  onClose: () => void;
  onShare: () => void;
  onLike: () => void;
  canInteract: boolean;
  renderPost: (hasStage: boolean, onComment: () => void) => ReactNode;
  discussion: ReactNode;
  composer: ReactNode;
  error: string;
  retry: () => void;
}

export function SquarePostReader(p: Props) {
  const {t} = useI18n();
  const {session} = useAuth();
  const s = p.statement;
  const scope = session ? `${session.user.space_id}:${session.user.user_id}` : '';
  const preview = s?.external_media;
  const social = preview?.url && isSocialUrl(preview.url) ? preview : null;
  const {current, busy, now} = useSocialPreview(social, social?.url || '', social ? scope : '', !!social, false);
  const [failed, setFailed] = useState<string>();
  const [index, setIndex] = useState(p.start);
  const [focused, setFocused] = useState(() => p.entry === 'media' &&
    matchMedia('(max-width: 849px) and (orientation: portrait), (max-width: 609px)').matches);
  const talk = useRef<HTMLDivElement>(null);
  const comments = useRef<HTMLDivElement>(null);
  const owner = s?.is_anonymous ? null : s?.user;
  const autoPlay = p.entry === 'media';
  const items: MediaLightboxItem[] = (s?.media ?? []).filter(m => m.kind !== 'audio').map(m => ({
    id: m.media_id, uri: m.uri, kind: m.kind === 'video' ? 'video' : 'image', autoPlay,
    squareVideoMediaId: m.kind === 'video' ? m.media_id : undefined,
    posterUri: m.thumbnail_uri, width: m.metadata?.pixel_width, height: m.metadata?.pixel_height,
    owner, createdAt: s?.created_at, imageMetadata: m.kind === 'image' ? m.metadata : undefined,
    detail: m.kind === 'video' && m.metadata?.status === 1
      ? <MediaMetadataPanel kind="video" metadata={m.metadata} owner={owner}/> : undefined,
    downloadLabel: formatImageFileSize(m.metadata?.file_size),
  }));
  const data = current?.provider_data;
  const media = data && (isDouyinVideoData(data) || isSocialMediaData(data)) ? data : null;
  const images = media && 'images' in media && Array.isArray(media.images) ? media.images : [];
  const revision = current?.parse_revision || media?.video_url || images[0] || '';
  const ready = social && media && !items.length && revision !== failed &&
    socialState(current, Boolean(media.video_url || images.length), busy, now) === 'ready';
  if (ready) {
    (images.length ? images : [media.video_url || '']).forEach((uri, i) => items.push({
      id: `social-${s?.statement_id}-${i}`, kind: images.length ? 'image' : 'video',
      uri, autoPlay, referrerPolicy: 'no-referrer', posterUri: current?.image_url || media.cover_url,
      owner, createdAt: s?.created_at, onPlaybackError: () => setFailed(revision),
    }));
  }
  const hasStage = items.length > 0;
  const revealComments = (focus = true) => {
    setFocused(false);
    if (focused && !focus) return;
    requestAnimationFrame(() => {
      if (!talk.current) return;
      if (comments.current && comments.current.getBoundingClientRect().top > talk.current.getBoundingClientRect().bottom - 90) {
        comments.current.scrollIntoView({block: 'start'});
      }
      if (focus && matchMedia('(min-width: 850px) and (pointer: fine)').matches)
        talk.current.parentElement?.querySelector<HTMLElement>('[contenteditable=true],textarea')?.focus({preventScroll: true});
    });
  };
  useLayoutEffect(() => {
    if (s && p.entry === 'comment') revealComments();
  }, [s?.statement_id, hasStage]);
  const body = <div className="square-comments-drawer">
    <div className="square-comments-scroll" ref={talk}>
      <div className="square-statement-detail-stage">
        {s ? <SquareMediaAction.Provider value={{failed}}>
          {p.renderPost(hasStage, revealComments)}
        </SquareMediaAction.Provider> : p.error ? <button className="square-reader-retry" type="button" onClick={p.retry}>
          {p.error} · {t('common.retry')}</button> : <ContentLoader label={t('common.loading')} rows={3}/>}
      </div>
      {ready && current && <a className="square-reader-source" target="_blank" rel="noreferrer" href={social.url}>
        {socialShareTitle(current) || t('link.openDirectly')} ↗</a>}
      {s && <div ref={comments}>{p.discussion}</div>}
    </div>
    {s && p.composer}
  </div>;
  if (!s || !hasStage) return <SideDrawer className="square-statement-detail-drawer square-reading" historyMode="route"
    open fullViewport fullscreen onClose={p.onClose} title={t('square.statementDetail')}>{body}</SideDrawer>;

  return <MediaLightbox items={items} index={index} onIndexChange={next => {setIndex(next); p.onIndex(next);}}
    onClose={p.onClose} onForward={p.onShare} companion={{
      positions: p.positions, focused, toggle: () => setFocused(!focused), content: body,
      shareTrigger: <ReaderAction kind="forward" label={t('message.forward')}/>,
      actions: <>
        <button type="button" onClick={() => revealComments(false)}>
          <ReaderAction kind="comment" label={t('square.comment')} count={s.comment_count}/></button>
        <button type="button" onClick={p.onLike} disabled={!p.canInteract} aria-pressed={s.liked}>
          <ReaderAction kind="like" label={t('square.like')} count={s.like_count}/></button>
      </>,
    }}/>;
}

export function formatImageFileSize(fileSize?: number | null) {
  if (fileSize == null) return "";
  if (fileSize >= 1024 * 1024) return `${(fileSize / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(fileSize / 1024))} KB`;
}
