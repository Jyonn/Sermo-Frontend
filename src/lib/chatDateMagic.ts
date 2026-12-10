export interface ChatDateMagicWindow {
  date: string;
  starts_at: number;
  ends_at: number;
}

export function isMagicChatTimestamp(window: ChatDateMagicWindow | null | undefined, timestamp: number): boolean {
  return Boolean(window && timestamp >= window.starts_at && timestamp < window.ends_at);
}

export function magicChatDateLabel(window: ChatDateMagicWindow | null | undefined, timestamp: number, locale: string): string | undefined {
  if (!window || !isMagicChatTimestamp(window, timestamp)) return undefined;
  return new Intl.DateTimeFormat(locale, { timeZone: "UTC", month: "short", day: "numeric" })
    .format(new Date(`${window.date.slice(0, 4)}-01-01T12:00:00Z`));
}

export function magicChatTimestampLabel(window: ChatDateMagicWindow | null | undefined, timestamp: number, locale: string): string | undefined {
  const date = magicChatDateLabel(window, timestamp, locale);
  return date ? `${date} · ${new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit" }).format(timestamp * 1000)}` : undefined;
}
