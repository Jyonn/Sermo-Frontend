import type { ChatMessage, RecordShopDecoration, TinyUserDTO } from "../types";

export const audiences = ["private", "visible", "reveal"] as const;
export type Audience = typeof audiences[number];
export interface Reservation {
  id: number;
  version: number;
  author: TinyUserDTO & { record_shop?: RecordShopDecoration };
  mine: boolean;
  scheduled_at: number;
  visibility: Audience;
  content: string | null;
  status: "pending" | "failed";
}

export interface ScheduleReport {
  now: number;
  quota: { vip: boolean; year: number; limit: number; remaining: number; latest: number; max_length: number };
  hidden: boolean;
  items: Reservation[];
}

interface TextDraft { content: string; scheduled_at: number; visibility: Audience }
export type ScheduleAction =
  | { action: "hide"; hidden: boolean }
  | { action: "cancel" | "send"; id: number; version: number }
  | ({ action: "create"; request_id: string } & TextDraft)
  | ({ action: "edit"; id: number; version: number } & TextDraft);

// datetime-local represents a wall time in the device's time zone. Reject
// skipped times at a DST boundary instead of silently shifting the message.
export function localMinute(seconds: number) {
  const date = new Date(seconds * 1000);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

export function scheduledSeconds(value: string) {
  const seconds = Date.parse(value) / 1000;
  return Number.isFinite(seconds) && localMinute(seconds) === value ? seconds : NaN;
}

export function tomorrowAt(now: number, hour = 0) {
  const date = new Date(now * 1000);
  return date.setHours(24 + hour, 0, 0, 0) / 1000;
}

// A render-only view. Never give a reservation a numeric message ID, a link
// preview, a place in the outbox or an entry in the persisted message window.
export function previewBubble(item: Reservation, sealed: string): ChatMessage {
  const { author } = item;
  const id = "scheduled:" + item.id;
  return {
    scheduledPreview: true, id, clientId: id, userId: author.user_id,
    from: item.mine ? "self" : "other", name: author.name, avatarUri: author.avatar_uri,
    avatarCacheKey: author.avatar_cache_key, avatarFrameStyle: author.avatar_frame_style,
    isPermanentVip: author.is_permanent_vip, chatBubbleStyle: author.chat_bubble_style,
    recordShop: author.record_shop, time: "", createdAt: item.scheduled_at,
    type: 0, kind: "text", status: "sent",
    text: !item.mine && item.visibility !== "visible" ? sealed : item.content ?? sealed,
  };
}
