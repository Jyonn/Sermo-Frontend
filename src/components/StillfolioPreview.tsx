import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth";
import { ShareResourceCache } from "../lib/shareResourceCache";
import type { StillfolioCollectionDTO } from "../types";
import { ImageLightbox } from "./ImageLightbox";
import { useI18n } from "../lib/language";
import "./StillfolioPreview.css";

export function isStillfolioCollection(value: unknown): value is StillfolioCollectionDTO {
  if (!value || typeof value !== "object") return false;
  const data = value as Partial<StillfolioCollectionDTO>;
  try {
    const url = new URL(data.canonical_url || "");
    if (url.protocol !== "https:" || url.hostname !== "stillfolio.jyonn.space" || !/^\/share\/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\/?$/i.test(url.pathname)) return false;
    return data.provider === "stillfolio_collection" && Array.isArray(data.images)
      && data.images.every((image) => {
        try { const parsed = new URL(image); return parsed.protocol === "https:" && parsed.hostname === "api.stillfolio.jyonn.space"; }
        catch { return false; }
      });
  } catch { return false; }
}

const collections = new ShareResourceCache<StillfolioCollectionDTO | null>();

export function useStillfolioCollection(initial: StillfolioCollectionDTO | null, previewId?: number) {
  const { session } = useAuth();
  const scope = session ? `${session.user.space_id}:${session.user.user_id}` : "";
  const url = initial?.canonical_url;
  const key = scope && url ? `${scope}|${url}` : "";
  const [loaded, setLoaded] = useState<{ key: string; collection: StillfolioCollectionDTO }>();
  useEffect(() => {
    if (!key || !previewId) return;
    let active = true;
    void collections.load(key, async () => {
      const preview = await api.refreshExternalMedia(previewId, false, false, scope);
      const data = preview.provider_data;
      const next = preview.status === "ready" && isStillfolioCollection(data) && data.canonical_url === url ? data : null;
      return { value: next, validUntil: performance.now() + 60_000 };
    }).then((collection) => {
      if (active && collection) setLoaded({ key, collection });
    }).catch(() => undefined);
    return () => { active = false; };
  }, [key, url, previewId, scope]);
  return key ? collections.get(key) ?? (loaded?.key === key ? loaded.collection : initial) : initial;
}

export function StillfolioPreview({ collection: initialCollection, previewId }: { collection: StillfolioCollectionDTO; previewId?: number }) {
  const { t } = useI18n();
  const collection = useStillfolioCollection(initialCollection, previewId) ?? initialCollection;
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);
  useEffect(() => {
    setIndex((current) => Math.max(0, Math.min(current, collection.images.length - 1)));
  }, [collection.images.length]);
  const title = collection.title || "留幅作品集";
  const images = collection.images;
  return <>
    <div className="stillfolio-card">
      <button className="stillfolio-card-main" onClick={() => images.length ? (setIndex(0), setOpen(true)) : window.open(collection.canonical_url, "_blank", "noopener,noreferrer")} type="button">
        <span className="stillfolio-card-top"><span className="stillfolio-mark">留幅</span><span>STILLFOLIO / {String(collection.photo_count || images.length).padStart(2, "0")}</span></span>
        {images.length ? <span className="stillfolio-card-image"><img alt="" loading="lazy" src={images[0]} /></span> : <span className="stillfolio-card-empty">STILLFOLIO</span>}
        <span className="stillfolio-card-title">{title}</span>
        <span className="stillfolio-card-caption">{collection.author || "留幅"} · {collection.photo_count || images.length} {t("social.photos")}</span>
      </button>
      <a className="stillfolio-card-source" href={collection.canonical_url} rel="noreferrer" target="_blank">{t("social.openSource")} ↗</a>
    </div>
    {open && images.length ? <ImageLightbox altPrefix={title} fileNamePrefix="stillfolio" index={index} onClose={() => setOpen(false)} onIndexChange={setIndex}
      referrerPolicy="no-referrer" forwardLink={collection.canonical_url}
      sharedDetail={<div className="stillfolio-lightbox-detail"><span>{t('apps.stillfolio')}</span><strong>{title}</strong><small>{collection.description || collection.author}</small><a href={collection.canonical_url} rel="noreferrer" target="_blank">{t("social.openSource")} ↗</a></div>} uris={images} /> : null}
  </>;
}
