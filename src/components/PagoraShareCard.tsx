import { useEffect, useRef, useState, type ReactNode } from "react";
import pagoraLogo from "../assets/pagora-logo.svg";
import { useI18n } from "../lib/language";
import { usePageActive } from "../lib/pageActivity";
import { pagoraOriginalUrl } from "../lib/pagoraShare";
import { usePagoraSharePreview } from "../lib/pagoraShareResource";
import type { TinyUserDTO } from "../types";
import { PlainAvatar } from "./UserAvatar";
import "./PagoraShareCard.css";
import {FeedReadMore} from "./SquareFeedAttachment";

export type PagoraBookSharer = Pick<TinyUserDTO, "name" | "avatar_uri" | "avatar_cache_key">;

function ShareImage({ url, fallback, className }: { url: string; fallback: ReactNode; className: string }) {
  const [failedUrl, setFailedUrl] = useState("");
  return (
    <span className={className} aria-hidden="true">
      {fallback}
      {url && failedUrl !== url && (
        <img alt="" src={url} loading="lazy" referrerPolicy="no-referrer" onError={() => setFailedUrl(url)} />
      )}
    </span>
  );
}

export function PagoraShareCard({ url, previewUrl, kind, bookSharer }: {
  url: string;
  previewUrl: string;
  kind: "book" | "excerpt";
  bookSharer?: PagoraBookSharer;
}) {
  const { t } = useI18n();
  const active = usePageActive();
  const root = useRef<HTMLDivElement>(null);
  const excerptRef = useRef<HTMLQuoteElement>(null);
  const descriptionRef = useRef<HTMLSpanElement>(null);
  const [visible, setVisible] = useState(false);
  const preview = usePagoraSharePreview(previewUrl, visible && active);
  useEffect(() => {
    if (!root.current) return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { rootMargin: "120px" });
    observer.observe(root.current);
    return () => observer.disconnect();
  }, []);
  const ready = preview?.status === "ready" ? preview : null;
  const book = ready?.kind === "book" ? ready : null;
  const excerpt = ready?.kind === "excerpt" ? ready : null;
  const label = t(kind === "book" ? "pagora.shareBook" : "pagora.shareExcerpt");
  const author = ready?.author || t("pagora.unknownAuthor");
  const sharerName = (kind === "book" ? bookSharer?.name : excerpt?.reader_name)?.trim();
  const originalUrl = pagoraOriginalUrl(excerpt?.source_url, url);

  return (
    <div className="pagora-share-card" ref={root} data-palette={book?.palette} aria-busy={visible && active && !preview}>
      <a className="pagora-share-main" href={url} target="_blank" rel="noreferrer" onClick={(event) => event.stopPropagation()}>
        <span className="pagora-share-kicker">
          <img className="pagora-share-logo" src={pagoraLogo} alt="Pagora" width="89" height="28" />
          <span className="pagora-share-type">
            {label} <span className="material-symbols-outlined" aria-hidden="true">north_east</span>
          </span>
        </span>
        {book && (
          <span className="pagora-share-book">
            <ShareImage className="pagora-share-cover" url={book.cover_url}
              fallback={<span className="material-symbols-outlined">menu_book</span>} />
            <span className="pagora-share-book-copy">
              <strong>{book.title}</strong>
              <span className="pagora-share-author">{author}</span>
              {book.description && <span ref={descriptionRef} className="pagora-share-description">{book.description}</span>}
            </span>
          </span>
        )}
        {excerpt && (
          <div className="pagora-share-excerpt">
            <span className="pagora-share-quotation" aria-hidden="true">“</span>
            <div className="pagora-share-quotation-copy">
              <blockquote ref={excerptRef} className="pagora-share-quote">{excerpt.quote}</blockquote>
              <span className="pagora-share-source"><cite>{excerpt.title}</cite><span>{author}</span></span>
            </div>
          </div>
        )}
        {!ready && <span className="pagora-share-status">{t(preview?.status === "gone" ? "pagora.shareGone" : preview ? "pagora.openShare" : "link.generatingPreview")}</span>}
      </a>
      <FeedReadMore textRef={excerpt ? excerptRef : descriptionRef} text={excerpt?.quote || book?.description}/>
      {(sharerName || originalUrl) && (
        <div className="pagora-share-footer">
          {sharerName && (
            <div className="pagora-share-reader">
              {kind === "book" ? (
                <div className="pagora-share-avatar" aria-hidden="true">
                  <PlainAvatar className="pagora-share-book-sharer-avatar" name={sharerName}
                    uri={bookSharer?.avatar_uri} cacheKey={bookSharer?.avatar_cache_key} />
                </div>
              ) : (
                <ShareImage className="pagora-share-avatar" url={excerpt?.reader_avatar ?? ""} fallback={Array.from(sharerName)[0]} />
              )}
              <span>{t("pagora.sharedBy", { name: sharerName })}</span>
            </div>
          )}
          {originalUrl && (
            <a className="pagora-share-original" href={originalUrl} target="_blank" rel="noreferrer" onClick={(event) => event.stopPropagation()}>
              {t("pagora.openOriginal")} <span className="material-symbols-outlined" aria-hidden="true">arrow_forward</span>
            </a>
          )}
        </div>
      )}
    </div>
  );
}
