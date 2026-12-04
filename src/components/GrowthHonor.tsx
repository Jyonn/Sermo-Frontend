import { useI18n } from "../lib/language";
import type { GrowthHonorDTO } from "../types";
import "./GrowthExperience.css";

export function GrowthHonor({ honor }: { honor: GrowthHonorDTO }) {
  const { t, locale } = useI18n();
  const earnedOn = honor.earned_at ? new Date(honor.earned_at * 1000) : null;

  return <section className="growth-honor" aria-label={t("growth.honorTitle")}>
    <div className="growth-honor-weave">
      <span className="growth-honor-mark" aria-hidden="true">{honor.level}</span>
      <div className="growth-honor-copy">
        <strong>{t("growth.honorTitle")}</strong>
        {earnedOn && <time dateTime={earnedOn.toISOString()}>{t("growth.honorDate", {
          date: new Intl.DateTimeFormat(locale, { year: "numeric", month: "short", day: "numeric" }).format(earnedOn),
        })}</time>}
      </div>
    </div>
  </section>;
}
