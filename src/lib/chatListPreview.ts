import type { Chat, ChatMessage, ChatMessageDTO, LinkPreviewDTO, MessageKind } from "../types";
import { mapChatMessageDTO } from "./chatMessageMapper";
import { extractFirstMessageUrl, hasMeaningfulTextOutsidePreviewUrl } from "./chatMessageText";
import { dropShareUrl } from "./dropPicker";
import { i18n, type TranslationKey } from "./language";
import { formatMentionTokens } from "./mentions";
import { monifaShareUrl } from "./monifa";
import { socialSharePlatform } from "./socialSharePresentation";
import { stillfolioShareUrl } from "./stillfolioPicker";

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
  pocklo_share: ["pocklo.sharedLink", "folder_shared"],
};

function linkTag(text: string, preview?: LinkPreviewDTO | null): Tag | undefined {
  const rawUrl = extractFirstMessageUrl(text);
  const url = preview?.url || rawUrl;
  if (!url) return;
  const provider = preview?.provider_data?.provider;
  if (typeof provider === "string") {
    const specific = Object.prototype.hasOwnProperty.call(linkTags, provider) ? linkTags[provider] : undefined;
    if (specific) return specific;
    if (provider.endsWith("_music")) return ["chat.preview.music", "music_note"];
  }
  if (dropShareUrl(url)) return ["drop.diaryTitle", "book"];
  if (monifaShareUrl(url)) return ["monifa.shared", "key"];
  if (stillfolioShareUrl(url)) return linkTags.stillfolio_collection;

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

type Preview = Pick<Chat, "preview" | "previewBadge">;

export function chatListPreview(message: Pick<ChatMessage, "kind" | "text" | "mentions" | "payload">): Preview {
  const {kind, payload} = message;
  const text = formatMentionTokens(message.text, message.mentions ?? [], true).replace(/\s+/gu, " ").trim();
  let tag = kind === "text" ? linkTag(message.text, payload?.link_preview) : messageTags[kind];
  if (kind === "chronelle_invite" && payload?.calendar_invitation?.response_to) {
    tag = ["chronelle.friendInvite.responseCard", "event_available"];
  } else if (kind === "submission_invite" && payload?.invitation?.project) {
    tag = ["research.invitation", "science"];
  }
  if (!tag) return {preview: text || i18n.t("chat.noMessages"), previewBadge: null};

  const [key, icon] = tag;
  const label = i18n.t(key).replace(/^\[(.+)\]$/u, "$1");
  const showText = Boolean(text && text !== label && (kind === "system" || kind === "official_notice"));
  return {preview: showText ? text : `[${label}]`, previewBadge: {label, icon, showText}};
}

export function chatListPreviewFromDto(message: ChatMessageDTO | null): Preview {
  return message ? chatListPreview(mapChatMessageDTO(message, 0)) : {preview: i18n.t("chat.noMessages"), previewBadge: null};
}
