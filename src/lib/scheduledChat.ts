import type { ChatMessage, ChatMessagePayloadDTO, MessageMediaKind, QuotedMessageDTO, RecordShopDecoration, TinyUserDTO } from "../types";
import { formatMentionTokens } from "./mentions.ts";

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
  type?: number;
  payload?: ChatMessagePayloadDTO;
  reply_to?: QuotedMessageDTO;
  mentions?: TinyUserDTO[];
  status: "pending" | "failed";
}

export interface ScheduleReport {
  now: number;
  quota: { vip: boolean; year: number; limit: number; remaining: number; latest: number; max_length: number };
  hidden: boolean;
  items: Reservation[];
}

export interface ScheduleDraft {
  type: number;
  content?: string;
  resource_id?: number;
  reply_to_message_id?: number;
  excerpt?: { offset: number; text: string };
  // Local preview and upload inputs are never included in the JSON request.
  file?: File;
  kind?: MessageMediaKind;
  duration?: number;
  thumbnail?: string;
  label?: string;
}
interface Timing { scheduled_at: number; visibility: Audience }
export function reservationInput(draft: ScheduleDraft, request_id: string) {
  const { type, content, resource_id, reply_to_message_id, excerpt } = draft;
  return { request_id, type, content, resource_id, reply_to_message_id, excerpt };
}
export type ScheduleAction =
  | { action: "hide"; hidden: boolean }
  | { action: "cancel" | "send"; id: number; version: number }
  | ({ action: "create" } & Timing & ReturnType<typeof reservationInput>)
  | ({ action: "batch"; items: ReturnType<typeof reservationInput>[] } & Timing)
  | ({ action: "edit"; id: number; version: number; content?: string } & Timing);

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
  const visible = item.mine || item.visibility === "visible";
  const payload = visible ? item.payload : undefined;
  const id = "scheduled:" + item.id;
  return {
    scheduledPreview: true, id, clientId: id, userId: author.user_id,
    from: item.mine ? "self" : "other", name: author.name, avatarUri: author.avatar_uri,
    avatarCacheKey: author.avatar_cache_key, avatarFrameStyle: author.avatar_frame_style,
    isPermanentVip: author.is_permanent_vip, chatBubbleStyle: author.chat_bubble_style,
    recordShop: author.record_shop, time: "", createdAt: item.scheduled_at,
    type: visible ? item.type ?? 0 : 0, kind: payload?.kind ?? "text", status: "sent",
    payload, replyTo: visible ? item.reply_to : undefined, mentions: visible ? item.mentions : undefined,
    text: visible ? formatMentionTokens(item.content ?? "", item.mentions ?? []) : sealed,
  };
}
