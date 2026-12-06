import { localeForLanguage } from "./i18n";

export function formatActivityDateRange(startsAt: number, endsAt: number | null, language: string, ongoingLabel: string) {
  const locale = localeForLanguage(language);
  const formatter = new Intl.DateTimeFormat(locale, { month: "short", day: "numeric" });
  if (endsAt === null) return `${formatter.format(new Date(startsAt * 1000))} · ${ongoingLabel}`;
  return `${formatter.format(new Date(startsAt * 1000))} - ${formatter.format(new Date(endsAt * 1000))}`;
}
