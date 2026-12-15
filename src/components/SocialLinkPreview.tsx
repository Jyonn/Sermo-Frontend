import {useContext, useEffect, useLayoutEffect, useRef, useState} from 'react';
import type {LinkPreviewDTO} from '../types';
import {useI18n} from '../lib/language';
import {PlatformMediaCard} from './PlatformMediaCard';
import {ConfirmDialog} from './ConfirmDialog';
import {MediaLightbox, type MediaLightboxItem} from './ImageLightbox';
import {isDouyinVideoData} from './DouyinVideoPreview';
import {isSocialMediaData} from './SocialMediaPreview';
import {hasSocialShareMetadata, isRepeatedShareText, socialSharePlatform, socialShareTitle, socialState} from '../lib/socialSharePresentation';
import {useSocialPreview} from '../lib/useSocialPreview';
import {naturalMediaRatio} from '../lib/squareNoteMedia';
import './SocialLinkPreview.css';
import {SquareMediaAction} from './SquareFeedAttachment';

export function SocialLinkPreview({preview, url, rootRef, sending, visible, scope, fitMedia, embeddedCover, chatPreview, onReply}: {
  preview: LinkPreviewDTO | null; url: string; scope: string; sending: boolean; visible: boolean;
  fitMedia?: boolean; embeddedCover?: boolean; rootRef: (node: HTMLDivElement | null) => void;
  chatPreview?: boolean; onReply?: () => void;
}) {
  const {t} = useI18n();
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [index, setIndex] = useState(0);
  const [failedRevision, setFailedRevision] = useState<string>();
  const {current, busy, resolve, notice, now} = useSocialPreview(preview, url, scope, visible || open, sending);
  const data = current?.provider_data;
  const media = data && (isDouyinVideoData(data) || isSocialMediaData(data)) ? data : null;
  const dy = socialSharePlatform(new URL(url)) === 'douyin';
  const source = t(dy ? 'social.douyin' : 'social.xiaohongshu');
  const logo = dy ? '/icons/douyin-logo.svg' : '/icons/xiaohongshu-logo.png';
  const historyKey = useRef(`social-detail-${current?.preview_id || source}`);
  const gallery = media && 'images' in media && Array.isArray(media.images) ? media.images : [];
  const video = media?.video_url || '';
  const cover = current?.image_url || media?.cover_url;
  const author = media?.author || (data && 'author' in data && typeof data.author === 'string' ? data.author : '');
  const previewTitle = socialShareTitle(current);
  const title = previewTitle || current?.description || source;
  const revision = current?.parse_revision || video || gallery[0] || '';
  const square = useContext(SquareMediaAction);
  const failed = revision === failedRevision || revision === square?.failed;
  const state = socialState(current, Boolean(video || gallery.length) && !failed, busy, now);
  const progress = state === 'parsing' || state === 'refreshing';
  const ready = state === 'ready';
  const error = notice || current?.parse_error;
  const hasCache = hasSocialShareMetadata(current);
  const card = useRef<HTMLDivElement>(null);
  const previousHeight = useRef<number>();
  useLayoutEffect(() => {
    const node = card.current;
    if (!node) return;
    const from = previousHeight.current;
    const to = node.offsetHeight;
    previousHeight.current = to;
    if (hasCache && from && from < to && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const animation = node.animate([{height: from + 'px'}, {height: to + 'px'}],
        {duration: 240, easing: 'cubic-bezier(.22,.7,.3,1)'});
      return () => animation.cancel();
    }
  }, [hasCache]);
  const isGallery = String(data?.provider || '').endsWith('_gallery');
  const kind = isGallery ? (gallery.length ? `${gallery.length} ${t('social.photos')}` : t('social.gallery')) : t('social.video');
  const action = progress ? t('link.parse.parsing') : failed || error === 'unavailable' ? t('link.parse.retry')
    : hasCache ? t('link.parse.refresh') : t('link.parse.action');
  const ask = () => {if (!progress) setConfirm(true);};
  const mediaError = () => {
    setFailedRevision(revision);
    setOpen(false);
  };
  useEffect(() => {
    if (progress || ready) setConfirm(false);
  }, [progress, ready]);
  const items: MediaLightboxItem[] = gallery.length
    ? gallery.map((uri, position) => ({id: position, uri, kind: 'image', referrerPolicy: 'no-referrer', onPlaybackError: mediaError}))
    : [{id: 'video', uri: video, kind: 'video', posterUri: cover, referrerPolicy: 'no-referrer',
        autoPlay: true, onPlaybackError: mediaError}];
  const actionContent = <span className="social-parse-action" role={progress ? 'status' : undefined}>
    {progress ? <span className="social-spinner" aria-hidden="true"/> :
      <span className="material-symbols-outlined" aria-hidden="true">{hasCache || error ? 'refresh' : 'link'}</span>}
    {action}
  </span>;
  return <>
    <div className="social-link-row" data-state={state} ref={rootRef} onClick={event => event.stopPropagation()}>
      <div ref={card} className="social-link-card" aria-busy={progress}>
        {hasCache ? <PlatformMediaCard title={title} author={author} source={source} logo={logo} cover={cover}
          kindLabel={kind} playIcon={ready && !isGallery ? 'play_arrow' : undefined}
          actionLabel={ready ? undefined : `${action} · ${title}`} opening={progress} centerAction={ready ? undefined : actionContent}
          fitMedia={fitMedia} aspectRatio={naturalMediaRatio(media?.width, media?.height)} embeddedCover={embeddedCover}
          hideTitle={embeddedCover && Boolean(previewTitle)}
          onClick={() => {
            if (!ready) ask();
            else if (square?.open) square.open();
            else if (!square) {setIndex(0); setOpen(true);}
          }}/>
          : <button type="button" className="social-link-empty" disabled={progress} onClick={ask}>
            <img src={logo} alt="" /><strong>{source}</strong>{actionContent}
          </button>}
        {!ready && <a className="social-link-original" href={url} target="_blank" rel="noreferrer"
          aria-label={t('link.openDirectly')} title={t('link.openDirectly')}>
          <span className="material-symbols-outlined" aria-hidden="true">north_east</span>
        </a>}
      </div>
      {!ready && !progress && (failed || error) && <span className="social-link-notice" role="status">
        {t(`link.parse.${error || 'unavailable'}`)}
      </span>}
    </div>
    {open && <MediaLightbox index={Math.min(index, items.length - 1)} items={items} onIndexChange={setIndex}
      onClose={() => setOpen(false)} chatPreview={chatPreview} onReply={onReply} altPrefix={title}
      source={{name: source, logo, url, author}} historyKey={historyKey.current}
      sharedDetail={<article className="media-drawer-article">
        <h2>{title}</h2>
        {current?.description && !isRepeatedShareText(current.description, title) ? <p>{current.description}</p> : null}
      </article>}/>}
    <ConfirmDialog open={confirm} title={t('link.parse.confirmTitle')} description={t('link.parse.confirmBody')}
      confirmLabel={action} onClose={() => setConfirm(false)} onConfirm={() => {setConfirm(false); void resolve();}}/>
  </>;
}
