import {useEffect,useRef,useState} from 'react';
import type {LinkPreviewDTO} from '../types';
import {api} from '../lib/api';
import {useI18n} from '../lib/language';
import {PlatformMediaCard} from './PlatformMediaCard';
import {ConfirmDialog} from './ConfirmDialog';
import {MediaLightbox, type MediaLightboxItem} from './ImageLightbox';
import {isDouyinVideoData} from './DouyinVideoPreview';
import {isSocialMediaData} from './SocialMediaPreview';
import {hasSocialShareMetadata, isRepeatedShareText, socialShareTitle} from '../lib/socialSharePresentation';
import {naturalMediaRatio} from '../lib/squareNoteMedia';
import './SocialLinkPreview.css';

/** Opening, playing cached media and paid resolution are three separate actions. */
export function SocialLinkPreview({preview:current,url,rootRef,onPreviewChange,parsing=false,fitMedia=false,embeddedCover=false,chatPreview,onReply}:{
  preview:LinkPreviewDTO|null;url:string;fitMedia?:boolean;embeddedCover?:boolean;
  rootRef:(node:HTMLDivElement|null)=>void;onPreviewChange:(preview:LinkPreviewDTO)=>void;parsing?:boolean;
  chatPreview?:boolean;onReply?:()=>void;
}){
  const {t}=useI18n(),[open,setOpen]=useState(false),[confirm,setConfirm]=useState(false),[busy,setBusy]=useState(false),[failed,setFailed]=useState(false),[notice,setNotice]=useState(''),[index,setIndex]=useState(0);
  const mounted=useRef(true),generation=useRef(0);
  useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;generation.current++}},[]);
  const data=current?.provider_data;
  const media=data&&(isDouyinVideoData(data)||isSocialMediaData(data))?data:null;
  const dy=(media?.provider||'').startsWith('douyin')||url.includes('douyin.com');
  const source=t(dy?'social.douyin':'social.xiaohongshu'),logo=dy?'/icons/douyin-logo.svg':'/icons/xiaohongshu-logo.png';
  const historyKey=useRef(`social-detail-${current?.preview_id || (dy ? 'douyin' : 'xiaohongshu')}`);
  const gallery=media&&'images' in media&&Array.isArray(media.images)?media.images:[];
  const video=media&&'video_url' in media&&typeof media.video_url==='string'?media.video_url:'';
  const aspectRatio = media && 'width' in media ? naturalMediaRatio(media.width, media.height) : null;
  const previewTitle=socialShareTitle(current),title=previewTitle || t('link.preview');
  const author=media?.author||'',cover=current?.image_url||(media&&'cover_url' in media?media.cover_url:undefined),canonical=current?.url||url;
  const hasMetadata=hasSocialShareMetadata(current);
  const inProgress=busy||parsing;
  const ask=()=>{if(inProgress)return;setNotice('');setConfirm(true)};
  const resolve=async()=>{
    if(inProgress)return;
    setBusy(true);const attempt=++generation.current;
    try{
      const reference=current?.preview_id?current:await api.resolveExternalMedia(url);
      if(!reference?.preview_id)throw Error('unavailable');
      const result=await api.refreshExternalMedia(reference.preview_id,true,true);
      if(!mounted.current||attempt!==generation.current)return;
      onPreviewChange(result);setConfirm(false);
      if(result.parse_error){setNotice(t(`link.parse.${result.parse_error}`));setFailed(true)}
      else{setFailed(false);setNotice('')}
    }catch{if(mounted.current)setNotice(t('link.parse.unavailable'))}
    finally{if(mounted.current&&attempt===generation.current)setBusy(false)}
  };
  const mediaError=()=>{setFailed(true);ask()};
  const items: MediaLightboxItem[] = gallery.length
    ? gallery.map((uri, position) => ({id: position, uri, kind: 'image', referrerPolicy: 'no-referrer'}))
    : media || cover
      ? [{id: 'video', uri: failed ? '' : video, kind: 'video', posterUri: cover, referrerPolicy: 'no-referrer', deferPlayback: true, onPlayRequest: ask, onPlaybackError: mediaError}]
      : [{id: 'article', uri: '', kind: 'image'}];
  return <>
    <div className="social-link-row" ref={rootRef} onClick={event=>event.stopPropagation()}>
      <div className="social-link-card" aria-busy={inProgress}>{hasMetadata?<PlatformMediaCard title={title} author={author} source={source} logo={logo} cover={cover}
        kindLabel={gallery.length?`${gallery.length} ${t('social.photos')}`:t('social.video')} playIcon={gallery.length?undefined:'play_arrow'}
        fitMedia={fitMedia} aspectRatio={aspectRatio} embeddedCover={embeddedCover} hideTitle={embeddedCover && Boolean(previewTitle)}
        onClick={()=>{setIndex(0);setOpen(true)}}/>:<a className="message-link-preview-card no-image is-unavailable" href={url} target="_blank" rel="noreferrer"><div className="message-link-preview-text"><strong className="message-link-preview-title">{source}</strong><span className="message-link-preview-desc">{url}</span></div><span className="message-link-preview-placeholder" aria-hidden="true">↗</span></a>}</div>
      {inProgress?<span className="social-link-parse is-parsing" role="status">{t('link.parse.parsing')}</span>
        :!hasMetadata?<button type="button" className="social-link-parse" onClick={ask}><span className="material-symbols-outlined" aria-hidden="true">link</span>{t('link.parse.action')}</button>:null}
    </div>
    {notice?<span className="social-link-notice" role="status">{notice}</span>:null}
    {open && <MediaLightbox index={index} items={items} onIndexChange={setIndex} onClose={()=>setOpen(false)} chatPreview={chatPreview} onReply={onReply}
      altPrefix={title} source={{name: source, logo, url: canonical, author}} historyKey={historyKey.current}
      sharedDetail={<article className="media-drawer-article">
        <h2>{title}</h2>
        {current?.description && !isRepeatedShareText(current.description, previewTitle) ? <p>{current.description}</p> : null}
        {inProgress?<p role="status">{t('link.parse.parsing')}</p>
          :failed?<button className="ghost-button" type="button" onClick={ask}>{t('link.parse.action')}</button>:null}
        {notice?<p role="status">{notice}</p>:null}
      </article>} />}
    <ConfirmDialog open={confirm} title={t('link.parse.confirmTitle')} description={t('link.parse.confirmBody')} confirmLabel={t('link.parse.action')} busy={busy} onClose={()=>setConfirm(false)} onConfirm={()=>void resolve()}/>
  </>;
}
