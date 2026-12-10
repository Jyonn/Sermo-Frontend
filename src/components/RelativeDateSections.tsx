import type { ReactNode } from "react";
import { magicChatDateLabel, type ChatDateMagicWindow } from "../lib/chatDateMagic";
import { i18n, localeForLanguage, useI18n } from "../lib/language";
import { ChatDateMagicMark } from "./ChatDateMagicMark";

const BASE_TIME_ZONE = "Asia/Shanghai";

function dateParts(timestamp: number) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: BASE_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(timestamp * 1000));
  return Object.fromEntries(parts.map((part) => [part.type, part.value]));
}

export function relativeDateLabel(timestamp: number, language: string) {
  const item = dateParts(timestamp);
  const now = dateParts(Date.now() / 1000);
  const itemDate = new Date(`${item.year}-${item.month}-${item.day}T00:00:00+08:00`);
  const nowDate = new Date(`${now.year}-${now.month}-${now.day}T00:00:00+08:00`);
  const days = Math.round((nowDate.getTime() - itemDate.getTime()) / 86_400_000);
  if (days === 0) return i18n.t("date.today", { lng: language });
  if (days === 1) return i18n.t("date.yesterday", { lng: language });
  if (days < 7) return i18n.t("date.thisWeek", { lng: language });
  if (item.year === now.year && item.month === now.month) return i18n.t("date.thisMonth", { lng: language });
  return new Intl.DateTimeFormat(localeForLanguage(language), {
    timeZone: BASE_TIME_ZONE,
    year: item.year === now.year ? undefined : "numeric",
    month: "long",
  }).format(itemDate);
}

export function RelativeDateSections<T>({
  items,
  timestamp,
  identity,
  children,
  className = "",
  dateMagic,
}: {
  items: T[];
  timestamp: (item: T) => number;
  identity: (item: T) => string | number;
  children: (items: T[], label: string) => ReactNode;
  className?: string;
  dateMagic?: ChatDateMagicWindow | null;
}) {
  const { language, locale } = useI18n();
  const groups = new Map<string, { label: string; magic: boolean; items: T[] }>();
  items.forEach((item) => {
    const time = timestamp(item);
    const magic = magicChatDateLabel(dateMagic, time, locale);
    const label = magic ?? relativeDateLabel(time, language);
    const key = magic ? `magic:${dateMagic?.date}` : label;
    const group = groups.get(key);
    if (group) group.items.push(item);
    else groups.set(key, { label, magic: Boolean(magic), items: [item] });
  });
  return <div className={`resource-date-sections ${className}`.trim()}>
    {[...groups].map(([key, group]) => <section className="resource-date-section" key={`${key}:${identity(group.items[0])}`}>
      <h3>{group.magic ? <ChatDateMagicMark label={group.label} /> : group.label}</h3>
      {children(group.items, group.label)}
    </section>)}
  </div>;
}
