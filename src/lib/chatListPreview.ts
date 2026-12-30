import type { Chat, ChatMessage, ChatMessageDTO, LinkPreviewDTO, MessageKind } from "../types";
import { mapChatMessageDTO } from "./chatMessageMapper";
import { extractFirstMessageUrl, hasMeaningfulTextOutsidePreviewUrl } from "./chatMessageText";
import { newestChatActivity, type SyncedChatMessageItem } from "./chatSync";
import { dropShareUrl } from "./dropPicker";
import { i18n, type TranslationKey } from "./language";
import { formatMentionTokens } from "./mentions";
import { monifaShareUrl } from "./monifa";
import { pagoraShareReference } from "./pagoraShare";
import { socialSharePlatform } from "./socialSharePresentation";
import { stillfolioShareUrl } from "./stillfolioPicker";
import { invitationResponseText } from "./systemMessage";

type Tag = readonly [label: TranslationKey, icon: string];
const messageTags: Partial<Record<MessageKind, Tag>> = {
  image: ["media.image", "image"],
  flash_image: ["photo.flash", "bolt"],
  video: ["media.video", "videocam"],
  audio: ["media.audio", "graphic_eq"],
  file: ["media.file", "description"],
  location: ["media.location", "location_on"],
  map_access: ["travelMap.action", "map"],
  statement: ["message.statementPlaceholder", "article"],
  sticker: ["sticker.messagePlaceholder", "mood"],
  system: ["message.system.placeholder", "info"],
  official_notice: ["chat.preview.officialNotice", "campaign"],
  submission_invite: ["submission.inviteCardPreview", "mail"],
  chronelle_invite: ["chronelle.friendInvite.card", "event"],
  weather_city_request: ["weather.chat.requestLabel", "location_on"],
  forward_bundle: ["message.forwardBundlePlaceholder", "forum"],
  activity: ["activity.title", "celebration"],
  voice_call: ["voice.title", "call"],
  profile: ["references.profile", "badge"],
  research_task: ["references.research_task", "assignment"],
  research_comment: ["references.research_comment", "comment"],
  research_reply: ["references.research_reply", "reply"],
  unsupported: ["chat.preview.unsupported", "chat_bubble"],
};

const linkTags: Record<string, Tag> = {
  douyin_video: ["chat.preview.douyinVideo", "smart_display"],
  douyin_gallery: ["chat.preview.douyinGallery", "photo_library"],
  xiaohongshu_video: ["chat.preview.xiaohongshuVideo", "smart_display"],
  xiaohongshu_gallery: ["chat.preview.xiaohongshuGallery", "photo_library"],
  stillfolio_collection: ["chat.preview.stillfolio", "collections"],
  pagora_book: ["pagora.shareBook", "menu_book"],
  pagora_excerpt: ["pagora.shareExcerpt", "format_quote"],
};

function linkTag(text: string, preview?: LinkPreviewDTO | null): Tag | undefined {
  const rawUrl = extractFirstMessageUrl(text);
  const url = preview?.url || rawUrl;
  if (!url) return;
  const data = preview?.provider_data;
  const provider = data?.provider;
  if (data && provider === "pocklo_share") {
    const kind = "kind" in data ? data.kind : undefined;
    if (kind === "file") return ["pocklo.sharedFile", "description"];
    if (kind === "folder") return ["pocklo.sharedFolder", "folder_shared"];
    return ["pocklo.sharedLink", "link"];
  }
  if (typeof provider === "string") {
    const specific = Object.prototype.hasOwnProperty.call(linkTags, provider) ? linkTags[provider] : undefined;
    if (specific) return specific;
    if (provider.endsWith("_music")) return ["chat.preview.music", "music_note"];
  }
  if (dropShareUrl(url)) return ["drop.diaryTitle", "book"];
  if (monifaShareUrl(url)) return ["monifa.shared", "key"];
  if (stillfolioShareUrl(url)) return linkTags.stillfolio_collection;
  const pagora = pagoraShareReference(rawUrl) || pagoraShareReference(url);
  if (pagora) return linkTags[`pagora_${pagora.kind}`];

  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return;
  }
  const platform = socialSharePlatform(parsed);
  if (platform === "douyin") {
    if (parsed.pathname.startsWith("/video/")) return linkTags.douyin_video;
    if (parsed.pathname.startsWith("/note/")) return linkTags.douyin_gallery;
    return ["chat.preview.douyinShare", "link"];
  }
  if (platform === "xiaohongshu") return ["chat.preview.xiaohongshuShare", "link"];
  if (!hasMeaningfulTextOutsidePreviewUrl(text, rawUrl || url)) return ["link.title", "link"];
}

type Preview = Pick<Chat, "preview" | "previewBadge" | "previewMessageId">;
type PreviewMessage = Pick<ChatMessage, "id" | "kind" | "text" | "mentions" | "payload">;

function compactText(value: unknown) {
  if (typeof value !== "string") return "";
  const text = Array.from(value.replace(/\s+/gu, " ").trim());
  return text.length > 140 ? `${text.slice(0, 139).join("")}…` : text.join("");
}

function linkDescription(preview?: LinkPreviewDTO | null) {
  const data = preview?.provider_data;
  if (data?.provider === "pagora_book" || data?.provider === "pagora_excerpt") return "";
  const title = compactText(data?.title) || compactText(preview?.title);
  const artists = data && "artists" in data && Array.isArray(data.artists)
    ? data.artists.map(compactText).filter(Boolean).join(i18n.t("common.nameSeparator")) : "";
  return [title || compactText(preview?.description), artists].filter(Boolean).join(" · ");
}

function describeMessage({ kind, payload }: PreviewMessage, text: string, label: string) {
  if (payload?.unavailable) return "";
  switch (kind) {
    case "text": return linkDescription(payload?.link_preview);
    case "audio": return payload?.audio_transcript?.status === "ready" ? payload.audio_transcript.text : "";
    case "file": return payload?.file_name;
    case "location": return payload?.address;
    case "chronelle_invite": {
      const invitation = payload?.calendar_invitation;
      const response = invitation && ["pending", "accepted", "declined", "cancelled", "withdrawn"].includes(invitation.status)
        ? i18n.t(`chronelle.friendInvite.${invitation.status}` as TranslationKey) : "";
      return [invitation?.title, response].filter(Boolean).join(" · ");
    }
    case "submission_invite": {
      const invitation = payload?.invitation;
      if (!invitation) return "";
      return [invitation.project?.title || invitation.submission?.title, i18n.t(`submission.inviteStatus.${invitation.status}`)].filter(Boolean).join(" · ");
    }
    case "statement": return payload?.statement?.text;
    case "profile": return payload?.profile?.name;
    case "research_task": return payload?.title || text;
    case "research_comment":
    case "research_reply": return payload?.text || payload?.title;
    case "activity": {
      const activity = payload?.activity;
      if (!activity) return payload?.title;
      return (i18n.language.startsWith("zh") ? activity.title : activity.title_en || activity.title) || payload?.title;
    }
    case "weather_city_request": {
      const status = payload?.weather_city_status ?? "pending";
      return (status === "shared" && payload?.weather_city_name) || i18n.t(`weather.chat.${status}`);
    }
    case "system":
      if (payload?.event === "anniversary_added" && payload.anniversary_title && payload.anniversary_day) {
        return `${payload.anniversary_title} · ${payload.anniversary_day}`;
      }
      if (payload?.event === "invitation_response" && payload.actor_name) {
        return invitationResponseText(payload, payload.actor_name, (key, values) => i18n.t(key as TranslationKey, values));
      }
      return text === label ? "" : text;
    case "official_notice": return text === label ? "" : text;
    case "forward_bundle": return payload?.summary || payload?.title;
    default: return payload?.title;
  }
}

export function chatListPreview(message: PreviewMessage): Preview {
  const {kind, payload} = message;
  const text = formatMentionTokens(message.text, message.mentions ?? [], true).replace(/\s+/gu, " ").trim();
  let tag = kind === "text" ? linkTag(message.text, payload?.link_preview) : messageTags[kind];
  if (kind === "chronelle_invite" && payload?.calendar_invitation?.response_to !== undefined) {
    tag = ["chronelle.friendInvite.responseCard", payload.calendar_invitation.status === "accepted" ? "event_available" : "event_busy"];
  } else if (kind === "chronelle_invite" && payload?.calendar_invitation?.open_signup) {
    tag = ["chronelle.openInvite.card", "event_available"];
  } else if (kind === "submission_invite" && payload?.invitation?.project) {
    tag = ["research.invitation", "science"];
  } else if (kind === "system" && payload?.event === "anniversary_added") {
    tag = ["lib.date", "calendar_month"];
  } else if (kind === "system" && payload?.event === "invitation_response") {
    tag = ["chat.request.responseLabel", payload.invitation_outcome === "declined" ? "close" : "check"];
  } else if (kind === "activity" && (payload?.table_room_code || payload?.landlord_room_code || payload?.room_code || payload?.duel_room)) {
    tag = ["chat.preview.gameRoom", "sports_esports"];
  }
  const previewMessageId = message.id;
  if (!tag) return {preview: text || i18n.t("chat.noMessages"), previewBadge: null, previewMessageId};

  const [key, icon] = tag;
  const label = i18n.t(key).replace(/^\[(.+)\]$/u, "$1");
  const dropUrl = key === "drop.diaryTitle" ? dropShareUrl(payload?.link_preview?.url || extractFirstMessageUrl(message.text)) || undefined : undefined;
  const description = compactText(dropUrl ? "" : describeMessage(message, text, label));
  const summary = description && description !== label ? description : undefined;
  return {
    preview: `[${label}${summary ? i18n.t("chat.preview.description", { description: summary }) : ""}]`,
    previewBadge: { label, icon, description: summary, dropUrl },
    previewMessageId,
  };
}

export function chatListPreviewFromDto(message: ChatMessageDTO | null): Preview {
  return message ? chatListPreview(mapChatMessageDTO(message, 0)) : {preview: i18n.t("chat.noMessages"), previewBadge: null};
}

export function latestChatListPreview(items: SyncedChatMessageItem[], chat: Chat, formatTime: (value: number) => string) {
  const newest = newestChatActivity(items, chat.lastActivity);
  if (newest) return { ...chatListPreview(newest), time: formatTime(newest.createdAt), lastActivity: newest.createdAt };
  const updated = [...items].reverse().find(item => item.updated && item.message.id === chat.previewMessageId);
  return updated ? chatListPreview(updated.message) : {};
}
