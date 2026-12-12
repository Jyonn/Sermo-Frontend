import { RECAP_ART } from "../lib/annualRecap";
import { useI18n } from "../lib/language";
import "./AnnualRecapEntry.css";

export function AnnualRecapEntry({ onOpen }: { onOpen: () => void }) {
  const { t } = useI18n();
  return <button className="annual-recap-entry" onClick={onOpen} type="button">
    <span className="annual-recap-entry-art" aria-hidden="true">
      <img alt="" src={RECAP_ART} decoding="async" loading="lazy" />
    </span>
    <span className="annual-recap-entry-copy">
      <strong>{t("recap.title")}</strong>
      <small>{t("recap.entryCaption")}</small>
    </span>
    <span className="material-symbols-outlined" aria-hidden="true">arrow_forward</span>
  </button>;
}
