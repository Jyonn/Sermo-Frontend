import { useI18n } from "../lib/language";
import "./ChatDateMagicMark.css";

export function ChatDateMagicMark({ label }: { label: string }) {
  const { t } = useI18n();
  return <span className="chat-date-magic-mark" title={t("chat.dateMagic")}>
    <span aria-hidden="true" className="material-symbols-outlined">history</span>
    {label}
  </span>;
}
