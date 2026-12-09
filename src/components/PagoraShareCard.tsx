import { useEffect, useRef, useState, type ReactNode } from "react";
import pagoraLogo from "../assets/pagora-logo.svg";
import { api } from "../lib/api";
import { useI18n } from "../lib/language";
import { usePageActive } from "../lib/pageActivity";
import type { PagoraSharePreview } from "../lib/pagoraShare";
import "./PagoraShareCard.css";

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

export function PagoraShareCard({ url, kind }: { url: string; kind: "book" | "excerpt" }) {
  const { t } = useI18n();
  const active = usePageActive();
  const root = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const [preview, setPreview] = useState<PagoraSharePreview | null>(null);
  useEffect(() => {
    if (!root.current) return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { rootMargin: "120px" });
    observer.observe(root.current);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    setPreview(null);
    if (!visible || !active) return;
    const controller = new AbortController();
    api.getPagoraSharePreview(url, controller.signal).then((result) => {
      if (!controller.signal.aborted) setPreview(result);
    }).catch(() => {
      if (!controller.signal.aborted) setPreview({ status: "error" });
    });
    return () => controller.abort();
  }, [active, visible, url]);

  const ready = preview?.status === "ready" ? preview : null;
  const book = ready?.kind === "book" ? ready : null;
  const excerpt = ready?.kind === "excerpt" ? ready : null;
  const label = t(kind === "book" ? "pagora.shareBook" : "pagora.shareExcerpt");
  const author = ready?.author || t("pagora.unknownAuthor");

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
              {book.description && <span className="pagora-share-description">{book.description}</span>}
            </span>
          </span>
        )}
        {excerpt && (
          <div className="pagora-share-excerpt">
            <span className="pagora-share-quotation" aria-hidden="true">“</span>
            <div className="pagora-share-quotation-copy">
              <blockquote className="pagora-share-quote">{excerpt.quote}</blockquote>
              <span className="pagora-share-source"><cite>{excerpt.title}</cite><span>{author}</span></span>
            </div>
          </div>
        )}
        {!ready && <span className="pagora-share-status">{t(preview?.status === "gone" ? "pagora.shareGone" : preview ? "pagora.openShare" : "link.generatingPreview")}</span>}
      </a>
      {excerpt && (excerpt.reader_name || excerpt.source_url) && (
        <div className="pagora-share-footer">
          {excerpt.reader_name && (
            <span className="pagora-share-reader">
              <ShareImage className="pagora-share-avatar" url={excerpt.reader_avatar} fallback={Array.from(excerpt.reader_name)[0]} />
              <span>{t("pagora.sharedBy", { name: excerpt.reader_name })}</span>
            </span>
          )}
          {excerpt.source_url && (
            <a className="pagora-share-original" href={excerpt.source_url} target="_blank" rel="noreferrer" onClick={(event) => event.stopPropagation()}>
              {t("pagora.openOriginal")} <span className="material-symbols-outlined" aria-hidden="true">arrow_forward</span>
            </a>
          )}
        </div>
      )}
    </div>
  );
}
