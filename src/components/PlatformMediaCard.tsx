import { useLayoutEffect,useRef,useState, type CSSProperties, type ReactNode } from "react";
import {naturalMediaRatio} from '../lib/squareNoteMedia';
import { useI18n } from "../lib/language";
import "./MediaWaitFeedback.css";
import "./PlatformMediaCard.css";

interface PlatformMediaCardProps {
  fitMedia?:boolean;
  aspectRatio?:number|null;
  author?: string;
  cover?: string;
  kindLabel: string;
  logo: string;
  onClick: () => void;
  opening?: boolean;
  embeddedCover?: boolean;
  hideTitle?: boolean;
  playIcon?: "play_arrow" | "open_in_new";
  centerAction?: ReactNode;
  actionLabel?: string;
  source: string;
  title: string;
}

export function PlatformMediaCard({author, cover, kindLabel, logo, onClick, opening = false, playIcon, centerAction, actionLabel, source, title,
  fitMedia = false, aspectRatio, embeddedCover = false, hideTitle = false}: PlatformMediaCardProps) {
  const { t } = useI18n();
  const [coverResult, setCoverResult] = useState<{ uri?: string; status: "ready" | "error" } | null>(null);
  const [coverRatio,setCoverRatio]=useState<{uri:string;ratio:number}|null>(null),imageRef=useRef<HTMLImageElement>(null);
  const rememberSize=(image:HTMLImageElement)=>{const ratio=naturalMediaRatio(image.naturalWidth,image.naturalHeight);if(fitMedia&&cover&&ratio)setCoverRatio({uri:cover,ratio})};
  useLayoutEffect(()=>{if(imageRef.current?.complete&&imageRef.current.naturalWidth){rememberSize(imageRef.current);setCoverResult({uri:cover,status:'ready'})}},[cover,fitMedia]);
  const coverState = coverResult && coverResult.uri === cover ? coverResult.status : cover ? "loading" : "error";
  const creator = author?.trim() === source ? '' : author?.trim();
  const ratio = naturalMediaRatio(aspectRatio, 1) ?? (coverRatio?.uri === cover ? coverRatio?.ratio : null) ?? 4 / 3;
  return <button aria-busy={opening} aria-label={actionLabel || (hideTitle ? `${source} · ${title}` : undefined)}
    style={fitMedia ? { "--platform-media-ratio": ratio } as CSSProperties : undefined}
    className={`platform-media-card${fitMedia?' is-fit-media':''}${embeddedCover ? ' is-embedded-cover' : ''}${coverState === "loading" ? " is-cover-loading" : ""}`}
    data-caption={!hideTitle || Boolean(creator)} disabled={opening} onClick={(event) => { event.stopPropagation(); onClick(); }} type="button">
    {cover && coverState !== "error" ? <img alt="" ref={imageRef} className="platform-media-cover" loading="lazy" onError={() => setCoverResult({ uri: cover, status: "error" })} onLoad={event=>{setCoverResult({ uri: cover, status: "ready" });rememberSize(event.currentTarget)}} referrerPolicy="no-referrer" src={cover} /> : <span className="platform-media-cover is-unavailable"><span aria-hidden="true" className="material-symbols-outlined">image_not_supported</span></span>}
    <span className="platform-media-card-top">
      <span className="platform-media-card-brand"><img alt="" src={logo} />{source}</span>
      <span className="platform-media-card-kind">{kindLabel}</span>
    </span>
    {(!hideTitle || creator) && <span className="platform-media-card-bottom">
      {!hideTitle && <strong>{title}</strong>}{creator && <small>{creator}</small>}
    </span>}
    {playIcon ? <span aria-hidden="true" className="platform-media-play">{opening ? <span className="media-wait-spinner" /> : <span className="material-symbols-outlined">{playIcon}</span>}</span> : null}
    {centerAction}
    {opening && !centerAction ? <span className="platform-media-opening" role="status">{t("media.loadingVideo")}</span> : null}
  </button>;
}

interface PlatformVideoSourceProps {
  author?: string;
  href: string;
  label: string;
  logo: string;
  source: string;
  title: string;
}

export function PlatformVideoSource({ author, href, label, logo, source, title }: PlatformVideoSourceProps) {
  return <a aria-label={label} className="platform-video-context" href={href} rel="noreferrer" target="_blank">
    <span aria-hidden="true" className="platform-video-context-mark"><img alt="" src={logo} /></span>
    <span className="platform-video-context-copy"><strong>{title}</strong><small>{author ? `@${author} · ` : ""}{source}</small></span>
    <span aria-hidden="true" className="platform-video-context-open material-symbols-outlined">north_east</span>
  </a>;
}

export function PlatformVideoError({ children, href, label }: { children: ReactNode; href: string; label: string }) {
  return <div className="platform-video-error">
    <span aria-hidden="true" className="material-symbols-outlined">video_file</span>
    <strong>{children}</strong>
    <a href={href} rel="noreferrer" target="_blank">{label}</a>
  </div>;
}
