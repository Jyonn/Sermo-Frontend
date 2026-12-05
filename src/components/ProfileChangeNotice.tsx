import type { ReactNode } from "react";
import { getActiveLocale, useI18n } from "../lib/language";

export function ProfileChangeNotice({ availableAt, children }: { availableAt?: number | null; children?: ReactNode }) {
  const { t } = useI18n();
  const text = availableAt
    ? t("profile.nextChange", { date: new Intl.DateTimeFormat(getActiveLocale(), {
        dateStyle: "long", timeStyle: "short", timeZone: "Asia/Shanghai",
      }).format(availableAt * 1000) })
    : children;
  return <p className="profile-setting-note">{text}</p>;
}
