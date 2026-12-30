import type { ChatMessage, ChatMessagePayloadDTO } from "../types";

export interface SystemMessageContext {
  viewerId?: number;
  peer?: { user_id: number; name: string } | null;
  groupTitle?: string;
}

export type SystemPart = string | { userId: number; name: string; self: boolean } | { messageId: number; label: string };

type Translate = (key: string, values?: Record<string, unknown>) => string;

function invitationLabel(kind: ChatMessagePayloadDTO["invitation_kind"], t: Translate) {
  switch (kind) {
    case "city": return t("weather.chat.requestLabel");
    case "calendar": return t("chronelle.friendInvite.card");
    case "open_calendar": return t("chronelle.openInvite.card");
    case "research": return t("research.invitation");
    case "submission": return t("submission.inviteCardEyebrow");
    default: return t("chat.request.invitationLabel");
  }
}

export function invitationResponseText(payload: ChatMessagePayloadDTO, actor: string, t: Translate, link?: string) {
  const invitation = link ?? invitationLabel(payload.invitation_kind, t);
  if (payload.invitation_kind === "city") {
    return t(payload.invitation_outcome === "shared" ? "chat.request.cityShared" : "chat.request.cityDeclined", { actor, invitation });
  }
  const key = payload.invitation_outcome === "joined" ? "chat.request.joined"
    : payload.invitation_outcome === "accepted" ? "chat.request.accepted" : "chat.request.declined";
  return t(key, { actor, invitation });
}

export function systemMessageParts(
  message: Pick<ChatMessage, "text" | "payload" | "userId" | "name" | "from">,
  context: SystemMessageContext,
  t: Translate,
): SystemPart[] {
  const payload = message.payload;
  const actor = payload?.actor_user_id ?? message.userId;
  const viewer = context.viewerId ?? (message.from === "self" ? actor : undefined);
  const users = new Map((payload?.reference_users ?? []).map((user) => [user.user_id, user.name]));
  if (actor) users.set(actor, message.name || payload?.actor_name || "");
  if (context.peer) users.set(context.peer.user_id, context.peer.name);
  if (viewer !== undefined && !users.has(viewer)) users.set(viewer, t("common.me"));

  const event = payload?.event;
  if (event === "anniversary_added" && actor && payload?.anniversary_title && payload.anniversary_day) {
    // Keep the user-entered title literal, even when it contains mention tokens.
    return [
      {userId: actor, name: actor === viewer ? t("common.me") : users.get(actor) ?? "", self: actor === viewer},
      t("message.system.anniversarySuffix", {title: payload.anniversary_title, day: payload.anniversary_day}),
    ];
  }
  const target = payload?.target_message_id;
  const linkTarget = (event === "message_pinned" || event === "message_unpinned" || event === "invitation_response") &&
    typeof target === "number" && Number.isSafeInteger(target) && target > 0 ? target : undefined;
  let text = payload?.reference_text || message.text;
  if (event === "invitation_response" && payload && actor) {
    text = invitationResponseText(payload, `<@${actor}>`, t, linkTarget === undefined ? undefined : `<#${linkTarget}>`);
  } else if (linkTarget !== undefined && actor) {
    text = t(event === "message_pinned" ? "message.system.messagePinned" : "message.system.messageUnpinned", {
      actor: `<@${actor}>`,
      message: `<#${linkTarget}>`,
    });
  } else if (event === "weather_city_request" && actor) {
    text = t(payload?.weather_city_recipient_id === viewer ? "weather.chat.askedYou" : "weather.chat.asked", { actor: `<@${actor}>` });
  } else if (event === "travel_map_shared" || payload?.kind === "map_access" && payload.chat_grant) {
    const recipient = actor === viewer ? context.peer?.user_id : viewer;
    text = t("message.system.footprintsShared", {
      actor: `<@${actor}>`,
      target: context.groupTitle ?? (recipient ? `<@${recipient}>` : t("message.system.thisChat")),
    });
  } else if (event === "bgm_entrance" || payload?.bgm_entrance) {
    text = t("bgm.entranceMessage", { actor: `<@${actor}>` });
  } else if (!payload?.reference_text && actor) {
    // Older cached events still have an authoritative sender ID.
    const oldName = payload?.actor_name || message.name;
    if (oldName && text.startsWith(oldName)) text = `<@${actor}>${text.slice(oldName.length)}`;
  }

  const parts: SystemPart[] = [];
  let cursor = 0;
  for (const match of text.matchAll(/<([@#])(\d+)>/g)) {
    const index = match.index!;
    if (index > cursor) parts.push(text.slice(cursor, index));
    const id = Number(match[2]);
    const name = match[1] === "@" ? users.get(id) : undefined;
    if (name !== undefined) {
      parts.push({ userId: id, name: id === viewer ? t("common.me") : name, self: id === viewer });
    } else if (match[1] === "#" && id === linkTarget) {
      parts.push({ messageId: id, label: event === "invitation_response"
        ? invitationLabel(payload?.invitation_kind, t) : t("message.system.linkedMessage") });
    } else {
      parts.push(match[0]);
    }
    cursor = index + match[0].length;
  }
  if (cursor < text.length) parts.push(text.slice(cursor));
  return parts;
}
