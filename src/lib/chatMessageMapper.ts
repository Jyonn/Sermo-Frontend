import type { ChatMessage, ChatMessageDTO, MessageKind } from "../types";

const MESSAGE_KIND_BY_TYPE: Record<number, MessageKind> = {
  0: "text",
  1: "image",
  2: "file",
  3: "system",
  4: "video",
  5: "audio",
  6: "location",
  7: "map_access",
  8: "statement",
  9: "sticker",
  10: "forward_bundle",
  11: "activity",
  12: "official_notice",
  13: "submission_invite",
  14: "voice_call",
  15: "profile",
  16: "research_task",
  17: "research_comment",
  18: "research_reply",
  19: "flash_image",
  20: "chronelle_invite",
  21: "weather_city_request",
};
const KNOWN_KINDS = new Set<MessageKind>(Object.values(MESSAGE_KIND_BY_TYPE));

export function messageKindFromType(type: number): MessageKind {
  return MESSAGE_KIND_BY_TYPE[type] || "unsupported";
}

export function normalizeWeatherCityRequest(message: ChatMessage): ChatMessage {
  const payload = message.payload;
  if (message.kind !== "system" || payload?.event !== "weather_city_request") return message;
  return { ...message, kind: "weather_city_request", payload: { ...payload, kind: "weather_city_request" } };
}

function mapChatMessageSender(message: ChatMessageDTO, currentUserId: number) {
  return {
    userId: message.user.user_id,
    from: (message.is_mine ?? message.user.user_id === currentUserId) ? "self" as const : "other" as const,
    name: message.user.name,
    anonymous: message.user.anonymous,
    anonymousPersona: message.user.anonymous_persona,
    avatarUri: message.user.avatar_uri,
    avatarCacheKey: message.user.avatar_cache_key,
    isPermanentVip: message.user.is_permanent_vip,
    chatBubbleStyle: message.user.chat_bubble_style,
    avatarFrameStyle: message.user.avatar_frame_style,
  };
}

export function mapChatMessageDTO(
  message: ChatMessageDTO,
  currentUserId: number,
  formatTimestamp: (value: number) => string = () => "",
): ChatMessage {
  const mappedKind = messageKindFromType(message.type);
  const declaredKind = message.payload?.kind;
  const payloadKind = mappedKind === "unsupported" || (declaredKind && !KNOWN_KINDS.has(declaredKind))
    ? "unsupported"
    : declaredKind ?? mappedKind;
  const legacyChatGrant = payloadKind === "map_access" && message.payload?.chat_grant === true;
  const kind = legacyChatGrant || (payloadKind === "audio" && message.payload?.bgm_entrance === true) ? "system" : payloadKind;
  const text = legacyChatGrant
    ? message.payload?.text || message.user.name
    : message.payload?.text || message.content;
  return normalizeWeatherCityRequest({
    id: message.message_id,
    recordShop: message.record_shop,
    clientId: message.client_message_id || `server:${message.message_id}`,
    ...mapChatMessageSender(message, currentUserId),
    type: message.type,
    kind,
    time: formatTimestamp(message.created_at),
    createdAt: message.created_at,
    text,
    minClientVersion: message.min_client_version,
    payload: message.payload ?? (kind === "text" ? { kind: "text", text: message.content } : null),
    replyTo: message.reply_to ?? null,
    mentions: message.mentions ?? [],
    status: "sent",
    submissionRound: message.submission_round,
    submissionVisible: message.submission_visible,
  });
}
