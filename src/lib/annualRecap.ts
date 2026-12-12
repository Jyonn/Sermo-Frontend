export const RECAP_ART = "/activity/year-end-letter/envelope.webp";
export const RECAP_TIME_ZONE = "Asia/Shanghai";

export const RECAP_MESSAGE_FORMATS = ["text", "image", "video", "audio", "sticker", "file", "location", "share"] as const;

export interface RecapChatActivity {
  first_day: string | null;
  busiest_day: { date: string; count: number } | null;
  longest_streak: { days: number; start: string; end: string } | null;
  peak_hour: { hour: number; count: number } | null;
  night_count: number;
  direct_count: number;
  group_count: number;
  formats: Record<(typeof RECAP_MESSAGE_FORMATS)[number], number>;
}

export interface AnnualRecapData {
  year: number;
  through: string;
  space_message_count: number;
  personal_message_count: number;
  active_days: number;
  favorite_chat: { chat_id: number; count: number; name: string | null } | null;
  favorite_public_sticker: { uri: string; count: number } | null;
  latest_local_time: string | null;
  monthly_message_counts?: number[];
  conversation_count?: number;
  chat_activity?: RecapChatActivity;
  square?: { posts: number; comments: number; received_likes: number } | null;
}

export function lastRecapDay(recap: Pick<AnnualRecapData, "year" | "through">): Date {
  // The reporting interval ends immediately before `through`.
  const through = new Date(Date.parse(recap.through) - 1);
  if (!Number.isInteger(recap.year) || !Number.isFinite(through.getTime())) {
    throw new Error("invalid_recap_period");
  }
  return through;
}

export function recapMonth(date: Date): number {
  return Number(new Intl.DateTimeFormat("en", { month: "numeric", timeZone: RECAP_TIME_ZONE }).format(date));
}

export function recapCalendarDay(day: string): Date {
  // The API sends a Shanghai calendar day, not a timestamp.
  return new Date(`${day}T00:00:00+08:00`);
}

export function recapCounts(counts: number[] | undefined): number[] | null {
  if (!Array.isArray(counts) || counts.length !== 12 || counts.some(count => !Number.isSafeInteger(count) || count < 0)) return null;
  return counts;
}
