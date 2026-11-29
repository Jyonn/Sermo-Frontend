import { useEffect, useRef, useState } from "react";
import type { Chat } from "../types";
import { diaryExcerpt } from "../lib/dropDiary";
import { useDropDiary } from "../lib/dropDiaryResource";
import { useI18n } from "../lib/language";

type PreviewLabel = NonNullable<Chat["previewBadge"]>;

function PreviewContent({ icon, label, description }: PreviewLabel) {
  const { t } = useI18n();
  return <>
    <span>[</span>
    <span className="material-symbols-outlined" aria-hidden="true">{icon}</span>
    <span className="chat-preview-description">{label}{description && t("chat.preview.description", { description })}</span>
    <span>]</span>
  </>;
}

function DropPreviewLabel({ badge, url }: { badge: PreviewLabel; url: string }) {
  const { t } = useI18n();
  const row = useRef<HTMLSpanElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (!row.current) return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { rootMargin: "120px" });
    observer.observe(row.current);
    return () => observer.disconnect();
  }, []);
  const { ready, expired, data } = useDropDiary(url, visible);
  const description = ready ? diaryExcerpt(data?.text, data?.truncated).replace(/\s+/gu, " ") : expired ? t("drop.shareGone") : undefined;
  return <span className="chat-preview-media" ref={row}><PreviewContent {...badge} description={description} /></span>;
}

export function ChatListPreviewLabel({ badge }: { badge: PreviewLabel }) {
  return badge.dropUrl ? <DropPreviewLabel badge={badge} url={badge.dropUrl} />
    : <span className="chat-preview-media"><PreviewContent {...badge} /></span>;
}
