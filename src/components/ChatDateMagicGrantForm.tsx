import { useState } from "react";
import { api } from "../lib/api";
import { useI18n } from "../lib/language";
import "./ChatDateMagicGrantForm.css";

export function ChatDateMagicGrantForm({ spaceId, userId }: { spaceId: number; userId: number }) {
  const { t } = useI18n();
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Shanghai" }).format(new Date());
  const [date, setDate] = useState(today);
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState<{ date: string; created: boolean } | "error">();

  return <details className="chat-date-magic-grant">
    <summary>
      <span aria-hidden="true" className="material-symbols-outlined">history</span>
      <strong>{t("chat.dateMagic")}</strong>
      <span aria-hidden="true" className="material-symbols-outlined">expand_more</span>
    </summary>
    <form onSubmit={async (event) => {
      event.preventDefault();
      if (saving || !date || date < today) return;
      setSaving(true);
      setResult(undefined);
      try {
        setResult(await api.grantChatDateMagic(spaceId, userId, date));
      } catch {
        setResult("error");
      } finally {
        setSaving(false);
      }
    }}>
      <p>{t("management.dateMagicHint")}</p>
      <div className="chat-date-magic-grant-fields">
        <label>
          {t("management.dateMagicDate")}
          <input disabled={saving} min={today} onChange={(event) => {
            setDate(event.target.value);
            setResult(undefined);
          }} required type="date" value={date} />
        </label>
        <button className="ghost-button" disabled={saving || !date || date < today} type="submit">
          {t(saving ? "common.loading" : "management.dateMagicGrant")}
        </button>
      </div>
      {result === "error" ? <p role="alert">{t("management.dateMagicFailed")}</p> : result ? <p role="status">
        {t(result.created ? "management.dateMagicGranted" : "management.dateMagicAlreadyGranted", { date: result.date })}
      </p> : null}
    </form>
  </details>;
}
