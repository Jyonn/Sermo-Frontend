import { letterArt } from "../lib/annualRecap";
import { markLetterRead, useLetterDot } from "../lib/letterDiscovery";
import { useI18n } from "../lib/language";
import "./AnnualRecapEntry.css";

export function AnnualRecapEntry({ onOpen, scope }: { onOpen: () => void; scope: string }) {
  const { t } = useI18n();
  const unread = useLetterDot(scope);
  return <button className="annual-recap-entry" onClick={() => { markLetterRead(scope); onOpen(); }} type="button">
    <span className="annual-recap-entry-art" aria-hidden="true">
      <img alt="" src={letterArt[0]} decoding="async" loading="lazy" />
    </span>
    <span className="annual-recap-entry-copy">
      <strong>{t("recap.title")}{unread && <span className="update-available-dot" role="img" aria-label={t("letter.unread")} />}</strong>
      <small>{t("recap.entryCaption")}</small>
    </span>
    <span className="material-symbols-outlined" aria-hidden="true">arrow_forward</span>
  </button>;
}
