import {memo,useCallback,useEffect,useState} from 'react';
import type {LinkPreviewDTO} from '../types';
import {api} from '../lib/api';
import {usePageActive} from '../lib/pageActivity';
import {useI18n} from '../lib/language';
import {CURRENT_RELEASE} from '../lib/pwaUpdate';
import {needsContentUpgrade} from '../lib/contentCompatibility';
import {dropShareUrl} from '../lib/dropPicker';
import {monifaShareUrl} from '../lib/monifa';
import {pagoraShareReference} from '../lib/pagoraShare';
import {letterKey} from '../lib/annualRecap';
import {LetterShareCard} from './LetterShareCard';
import {isPockloSong} from '../lib/pockloSong';
import {DropDiaryCard} from './DropDiaryCard';
import {MonifaOtpCard} from './MonifaOtpCard';
import {PagoraShareCard,type PagoraBookSharer} from './PagoraShareCard';
import {PockloSongCard} from './PockloSongCard';
import {isPockloShare,PockloShareCard} from './PockloShareCard';
import {isMusicData,MusicPreview} from './NeteaseMusicPreview';
import {isDouyinVideoData,DouyinVideoPreview} from './DouyinVideoPreview';
import {isSocialMediaData,SocialMediaPreview} from './SocialMediaPreview';
import {isStillfolioCollection,StillfolioPreview} from './StillfolioPreview';
import {SquareMusicCover} from './SquarePlayableCovers';
import {UnsupportedContentNotice} from './UnsupportedContentNotice';
import './LinkPreviewCard.css';
import {SocialLinkPreview} from './SocialLinkPreview';
import {isSocialUrl} from '../lib/socialSharePresentation';
import {useAuth} from '../lib/auth';
import {ShareResourceCache} from '../lib/shareResourceCache';

function hostname(url:string){try{return new URL(url).hostname.replace(/^www\./,'')}catch{return ''}}

const READY_PREVIEW_TTL = 120_000;
const cardPreviews = new ShareResourceCache<LinkPreviewDTO>(192);

/** One link lifecycle and provider dispatcher for chat, shares, composers and feeds. */
type LinkPreviewCardProps = {
  preview?: LinkPreviewDTO | null;
  url?: string;
  messageId?: number | string;
  statementId?: number;
  sending?: boolean;
  fitMedia?: boolean;
  presentation?: 'card' | 'cover';
  onReplyMedia?: () => void;
  bookSharer?: PagoraBookSharer;
  /** A live status owns its preview only until the popover closes. */
  onPlayerOpen?: () => void;
};
export const LinkPreviewCard=memo(function LinkPreviewCard({preview,url='',messageId,statementId,sending=false,fitMedia=false,
  presentation='card',onReplyMedia,bookSharer,onPlayerOpen}: LinkPreviewCardProps){
  const {t}=useI18n(),active=usePageActive(),{session}=useAuth();
  const scope=session?`${session.user.space_id}:${session.user.user_id}`:'';
  const referenceUrl=url||preview?.url||'';
  // Never write short-lived listening snapshots into the message preview cache.
  const key=!onPlayerOpen&&scope&&referenceUrl?`${scope}|${referenceUrl}`:'';
  const [updated,setUpdated]=useState<{key:string;value:LinkPreviewDTO;source:typeof preview}>();
  const [root,setRoot]=useState<HTMLElement|null>(null),[visible,setVisible]=useState(false);
  const network=updated?.key===key&&updated.source===preview ? updated.value : null;
  const incoming=network??preview??null;
  const cached=key?cardPreviews.get(key):undefined;
  const resolved=incoming?.status==='ready' ? incoming : cached??incoming;
  const currentUrl=resolved?.url||referenceUrl;
  const social=isSocialUrl(currentUrl);
  const pending=incoming?.status==='pending'||incoming?.parsing===true;
  const waiting=pending||(!incoming&&!social&&!sending);
  const hasCachedPreview=Boolean(cached);
  const chatMedia = {chatPreview: messageId !== undefined, onReply: onReplyMedia};
  const musicSource=typeof messageId==='number'?{surface:'chat' as const,source_id:messageId}:
    statementId!==undefined?{surface:'square' as const,source_id:statementId}:undefined;
  const drop=dropShareUrl(url)||dropShareUrl(currentUrl),monifa=monifaShareUrl(url)||monifaShareUrl(currentUrl);
  const pagora=pagoraShareReference(url)||pagoraShareReference(currentUrl);
  const letter=letterKey(referenceUrl);
  const acceptPreview=useCallback((next:LinkPreviewDTO)=>{
    if(key&&next.status==='ready')cardPreviews.remember(key,{value:next,validUntil:performance.now()+READY_PREVIEW_TTL});
    if(key&&(next.status==='failed'||next.status==='none'))cardPreviews.invalidate(key);
    setUpdated({key,value:next,source:preview});
  },[key,preview]);
  useEffect(()=>{
    if(!social&&key&&preview?.status==='ready'&&!cardPreviews.get(key)){
      cardPreviews.remember(key,{value:preview,validUntil:performance.now()+READY_PREVIEW_TTL});
    }
  },[key,preview,social]);
  useEffect(()=>{
    if(!root)return;
    const observer=new IntersectionObserver(([entry])=>setVisible(entry.isIntersecting),{rootMargin:'160px'});
    observer.observe(root);
    return()=>observer.disconnect();
  },[root]);
  useEffect(()=>{
    if(social||!active||(!visible&&!hasCachedPreview)||!key||drop||monifa||pagora||letter||!waiting)return;
    let cancelled=false,attempts=0,timer:ReturnType<typeof setTimeout>|undefined;
    const poll=async()=>{
      try{
        const next=typeof messageId==='number'?await api.getMessageLinkPreview(messageId,scope):await api.resolveExternalMedia(referenceUrl,scope);
        if(cancelled)return;
        acceptPreview(next);
        if(next.status!=='pending'&&!next.parsing)return;
      }catch{if(cancelled)return}
      if(++attempts<40)timer=setTimeout(()=>void poll(),2000);
    };
    timer=setTimeout(()=>void poll(),900);return()=>{cancelled=true;clearTimeout(timer)};
  },[active,visible,hasCachedPreview,key,drop,monifa,pagora?.url,letter,waiting,social,scope,referenceUrl,messageId,acceptPreview]);

  // Keep the card itself as the root in chat so existing bubble skins still apply.
  function content(){
    if(letter)return <LetterShareCard key={letter} token={letter}/>;
    if(needsContentUpgrade(resolved?.min_client_version,CURRENT_RELEASE.id))return <UnsupportedContentNotice minVersion={resolved?.min_client_version} title={resolved?.title||resolved?.site_name} url={currentUrl}/>;
    if(drop)return <DropDiaryCard url={drop}/>;
    if(monifa)return <MonifaOtpCard key={key} url={monifa}/>;
    if(pagora)return <PagoraShareCard key={pagora.url} {...pagora} bookSharer={bookSharer}/>;
    if(social)return <SocialLinkPreview key={key} preview={incoming} url={isSocialUrl(referenceUrl)?referenceUrl:currentUrl} rootRef={setRoot}
      visible={active&&visible} sending={sending} scope={scope} fitMedia={fitMedia} embeddedCover={presentation==='cover'} {...chatMedia}/>;
    const data=resolved?.provider_data;
    if(resolved?.status==='ready'){
      if(isMusicData(data, !!onPlayerOpen)){
        const music = isPockloSong(data) || onPlayerOpen ? data : {...data, share_url: referenceUrl || data.canonical_url};
        if(presentation==='cover')return <SquareMusicCover music={music} uri={data.cover_url||resolved.image_url||null} source={musicSource}/>;
        if(isPockloSong(music))return <PockloSongCard reference={music} source={musicSource} onPlayerOpen={onPlayerOpen}/>;
        return <MusicPreview music={music} source={musicSource} onPlayerOpen={onPlayerOpen}/>;
      }
      if(isDouyinVideoData(data))return <DouyinVideoPreview previewId={resolved.preview_id} video={data} imageUrl={resolved.image_url} fitMedia={fitMedia} {...chatMedia}/>;
      if(isSocialMediaData(data))return <SocialMediaPreview media={data} previewId={resolved.preview_id} imageUrl={resolved.image_url} fitMedia={fitMedia} {...chatMedia}/>;
      if(isStillfolioCollection(data))return <StillfolioPreview collection={data} previewId={resolved.preview_id}/>;
      if(isPockloShare(data))return <PockloShareCard share={data}/>;
    }
    const loading=resolved?.status==='pending',unavailable=!resolved||resolved.status==='none'||resolved.status==='failed';
    const parseHint=resolved?.parse_error?t(`link.parse.${resolved.parse_error}`):'';
    const host=hostname(currentUrl),rawTitle=resolved?.title||host||currentUrl||t('link.title');
    const title=unavailable?(host?host.toUpperCase():t('link.preview')):host&&rawTitle.trim().toLowerCase()===host.toLowerCase()?host.toUpperCase():rawTitle;
    return <a ref={setRoot} className={`message-link-preview-card ${loading?'is-loading':resolved?.image_url&&!unavailable?'has-image':'no-image'}${unavailable?' is-unavailable':''}`} href={url||currentUrl} aria-label={loading?t('link.generatingPreview'):undefined} onClick={event=>event.stopPropagation()} rel="noreferrer" target="_blank">
      <div className="message-link-preview-text">{loading?<><span className="message-link-preview-site">{host?host.toUpperCase():t('link.preview')}</span><span className="message-link-preview-title shimmer-line"/><span className="message-link-preview-desc shimmer-line short"/></>:<><strong className="message-link-preview-title">{title}</strong>{parseHint||(!unavailable&&resolved?.description)?<span className="message-link-preview-desc">{parseHint||resolved?.description}</span>:null}</>}</div>
      {loading?<div className="message-link-preview-image shimmer-block"/>:resolved?.image_url&&!unavailable?<img alt="" className="message-link-preview-image" loading="lazy" src={resolved.image_url}/>:<span className="message-link-preview-placeholder" aria-hidden="true">↗</span>}
    </a>;
  }
  return content();
});
