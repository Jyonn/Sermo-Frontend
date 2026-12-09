import {memo,useEffect,useState} from 'react';
import type {LinkPreviewDTO} from '../types';
import {api} from '../lib/api';
import {usePageActive} from '../lib/pageActivity';
import {useI18n} from '../lib/language';
import {CURRENT_RELEASE} from '../lib/pwaUpdate';
import {needsContentUpgrade} from '../lib/contentCompatibility';
import {dropShareUrl} from '../lib/dropPicker';
import {monifaShareUrl} from '../lib/monifa';
import {pagoraShareReference} from '../lib/pagoraShare';
import {isPockloSong} from '../lib/pockloSong';
import {DropDiaryCard} from './DropDiaryCard';
import {MonifaOtpCard} from './MonifaOtpCard';
import {PagoraShareCard} from './PagoraShareCard';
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

function hostname(url:string){try{return new URL(url).hostname.replace(/^www\./,'')}catch{return ''}}

/** One link lifecycle and provider dispatcher for chat, shares, composers and feeds. */
export const LinkPreviewCard=memo(function LinkPreviewCard({preview,url='',messageId,statementId,sending=false,fitMedia=false,presentation='card',onReplyMedia}:{preview?:LinkPreviewDTO|null;url?:string;messageId?:number|string;statementId?:number;sending?:boolean;fitMedia?:boolean;presentation?:'card'|'cover';onReplyMedia?:()=>void}){
  const {t}=useI18n(),active=usePageActive();
  const [resolved,setResolved]=useState(preview??null),[root,setRoot]=useState<HTMLElement|null>(null),[visible,setVisible]=useState(false);
  const currentUrl=resolved?.url||preview?.url||url;
  const social=isSocialUrl(currentUrl);
  const pending=resolved?.status==='pending'||resolved?.parsing===true;
  const chatMedia = {chatPreview: messageId !== undefined, onReply: onReplyMedia};
  const musicSource=typeof messageId==='number'?{surface:'chat' as const,source_id:messageId}:
    statementId!==undefined?{surface:'square' as const,source_id:statementId}:undefined;
  const drop=dropShareUrl(url)||dropShareUrl(currentUrl),monifa=monifaShareUrl(url)||monifaShareUrl(currentUrl);
  const pagora=pagoraShareReference(url)||pagoraShareReference(currentUrl);
  useEffect(()=>setResolved(preview??null),[preview]);
  useEffect(()=>{
    if(!root)return;
    const observer=new IntersectionObserver(([entry])=>setVisible(entry.isIntersecting),{rootMargin:'160px'});
    observer.observe(root);
    return()=>observer.disconnect();
  },[root]);
  useEffect(()=>{
    if(!active||!visible||drop||monifa||pagora||!pending)return;
    let cancelled=false,attempts=0,timer:ReturnType<typeof setTimeout>|undefined;
    const poll=async()=>{
      try{
        const next=typeof messageId==='number'?await api.getMessageLinkPreview(messageId):await api.resolveExternalMedia(currentUrl);
        if(cancelled)return;
        setResolved(next);
        if(next.status!=='pending'&&!next.parsing)return;
        if(social)attempts=0;
      }catch{if(cancelled)return}
      if(++attempts<40)timer=setTimeout(()=>void poll(),2000);
    };
    timer=setTimeout(()=>void poll(),900);return()=>{cancelled=true;clearTimeout(timer)};
  },[active,visible,drop,monifa,pagora?.url,pending,social,currentUrl,messageId]);

  // Keep the card itself as the root in chat so existing bubble skins still apply.
  function content(){
    if(needsContentUpgrade(resolved?.min_client_version,CURRENT_RELEASE.id))return <UnsupportedContentNotice minVersion={resolved?.min_client_version} title={resolved?.title||resolved?.site_name} url={currentUrl}/>;
    if(drop)return <DropDiaryCard url={drop}/>;
    if(monifa)return <MonifaOtpCard url={monifa}/>;
    if(pagora)return <PagoraShareCard key={pagora.url} url={pagora.url} kind={pagora.kind}/>;
    if(social)return <SocialLinkPreview preview={resolved} url={currentUrl} rootRef={setRoot} onPreviewChange={setResolved}
      parsing={pending||sending} fitMedia={fitMedia} embeddedCover={presentation==='cover'} {...chatMedia}/>;
    const data=resolved?.provider_data;
    if(resolved?.status==='ready'){
      if(presentation==='cover'&&isMusicData(data))return <SquareMusicCover music={data} uri={data.cover_url||resolved.image_url||null} source={musicSource}/>;
      if(isPockloSong(data))return <PockloSongCard reference={data} source={musicSource}/>;
      if(isMusicData(data))return <MusicPreview music={data} source={musicSource}/>;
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
