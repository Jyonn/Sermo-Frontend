import { mergeMessages, preserveStableMediaUri, sortMessages } from "../lib/chatMessageReconciliation";
import { isWeatherCityRequest, restoreLegacyFeltForwards, shouldGroupMessages } from "../lib/chatMessageGrouping";
import {useActivityOverlay} from '../lib/activityOverlay';
import {gameRoomReturnState} from '../lib/gameNavigation';
import {MessageLockAttribution} from '../components/MessageLockAttribution';
import { MessageTextSelection } from "../components/MessageTextSelection";
import { textUnits } from "../lib/chatTextSelection";
import type { MessageExcerpt } from "../types";
import { copyExactText } from "../lib/presentation";
import { HistoryPagingIntent } from "../lib/historyPagingIntent";
import { CompactMessageContent } from "../components/CompactMessageContent";
import { usePersonalTheme } from '../lib/personalTheme';
import { ExplorerAiExpression } from "../components/ExplorerAiExpression";
import {RecordShopDecorationView} from '../components/RecordShopAlbum';
import { RecordShopBubbleArt } from "../components/RecordShopBubbleArt";
import { RecordShopFeltHolder, ReferenceBubbleLinks, type ReferenceBubblePosition } from "../components/RecordShopReferenceBubble";
import { recordShopPreviews } from "../lib/recordShopPreview";
import { isRecordShopReferenceArtist, type RecordShopReferenceArtist } from "../lib/recordShopReferenceTheme";
import { safeActivityImage } from "../lib/activityPresentation";
import { ThreadVoicePlaybackBoundary, ThreadVoicePlaybackContext, useThreadVoicePlayback, useVoiceMessagePlayback } from "../components/ThreadVoicePlayback";
import {
  memo,
  lazy,
  Suspense,
  Fragment,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type ClipboardEvent as ReactClipboardEvent,
  type CSSProperties,
  type DragEvent as ReactDragEvent,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
  type ReactNode,
  type UIEvent as ReactUIEvent,
} from "react";
import { createPortal, flushSync } from "react-dom";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { AppChrome } from "../components/AppChrome";
import { FileDropGuide } from "../components/FileDropGuide";
import { BaxianBubbleTransition, BaxianCharacterRunner } from "../components/BaxianBubbleRunner";
import { AddFriendDrawer } from "../components/AddFriendDrawer";
import { AsyncErrorDialog } from "../components/AsyncErrorDialog";
import { BottomSheet } from "../components/BottomSheet";
import { ChatTargetPicker } from "../components/ChatTargetPicker";
import { ChatCalendarAvailability, useChatCalendarAvailability } from "../components/ChatCalendarAvailability";
import { ChronelleChatInviteCard } from "../components/ChronelleChatInviteCard";
import { ChronelleOpenInviteComposer, ChronelleOpenInviteDialog } from "../components/ChronelleOpenInvite";
import { WeatherCityRequestCard } from "../components/ChatRequestCard";
import { ChatPresencePicker } from "../components/ChatPresencePicker";
import { ChronelleChatFriendSharing } from "../components/ChronelleFriendSharing";
import { BgmAudioPill, BgmChatEntrance } from "../components/BgmChatEntrance";
import { DesktopChatComposerDesk } from "../components/DesktopChatComposerDesk";
import { AnonymousPersonaBadge, anonymousPersonaName, anonymousPersonaStyle } from "../components/AnonymousPersonaBadge";
import { AnonymousChatIdentityDialog } from "../components/AnonymousChatIdentityDialog";
import { useAnonymousPersona } from "../lib/useAnonymousPersona";
import { MobileChatComposer, useMobileComposerLayout } from "../components/ChatComposerLayout";
import { usePortraitViewport, useShortViewport } from "../lib/compactViewport";
import { useOverlayLayer } from "../lib/overlayLayer";
import { ComposerMoreActions } from "../components/ComposerMoreActions";
import { ChatSchedule, type ScheduleHandle } from "../components/ChatSchedule";
import type { ScheduleDraft } from "../lib/scheduledChat";
import { ComposerGames } from "../components/ComposerGames";
import { useComposerDiscovery } from "../lib/useComposerDiscovery";
import stillfolioMark from "../assets/stillfolio-mark.svg";
import { ComposerActionsPopover } from "../components/ComposerActionsPopover";
import { ActionSheet } from "../components/ActionSheet";
import { PockloDrawer } from "../components/PockloDrawer";
import {DropDrawer} from '../components/DropDrawer';
import { DROP_ICON, dropShareUrl } from "../lib/dropPicker";
import { StillfolioDrawer } from "../components/StillfolioDrawer";
import { useExternalPickerReturn } from "../lib/externalPickerReturn";
import { pockloShareToken } from "../lib/pockloShare";
import { openStillfolioPicker, stillfolioShareUrl } from "../lib/stillfolioPicker";
import pockloMark from "../assets/pocklo-mark.svg";
import { ComposerSvgIcon } from "../components/ComposerSvgIcon";
import { ChatEmojiPickerPanel } from "../components/ChatEmojiPickerPanel";
import { HoldToTalkInput } from "../components/HoldToTalkInput";
import {SharedReferenceMessage} from '../components/SharedReferenceMessage';
import { DesktopVoiceStudio } from "../components/DesktopVoiceStudio";
import {startChatLiveTranscription} from '../lib/chatLiveTranscription';
import type {LiveTranscription,LiveTranscript} from '../lib/liveTranscription';
import { reportGroupCopies } from "../components/GroupCopyReporting";
import { GroupCopySheet } from "../components/GroupCopySheet";
import { ChatQuickActions } from "../components/ChatQuickActions";
import {VoiceCallBubble} from '../components/VoiceCallBubble';
import {voiceCallsEnabled,openVoiceCall,type VoiceCallRecord} from '../lib/voiceCalls';
import { RetryingMediaImage, MessageMediaImage, MessageMediaVideo } from "../components/ChatMedia";
import { readLocalMediaSize, releaseLocalMedia } from "../lib/messageMedia";
import { availableChatActions } from "../lib/chatQuickActions";
import { useChatQuickActions } from "../lib/useChatQuickActions";
import { useGroupCopySuggestions } from "../lib/useGroupCopySuggestions";
import { GROUP_COPY_REMOVED } from "../lib/groupCopy";
import { EMOJI_PAGES } from "../lib/composerEmojis";
import { StickerImage } from "../components/StickerImage";
import {StickerSeriesManager} from "../components/StickerSeriesManager";
import { ChatMuteControls } from "../components/ChatMuteControls";
import { ContentLoader, QuietState } from "../components/BoundaryState";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { ContentDatePicker } from "../components/ContentDatePicker";
import { CloudFilePickerSheet } from "../components/CloudFilePickerSheet";
import { FeedbackState } from "../components/FeedbackState";
import { FriendenLivingWallpaper } from "../components/FriendenLivingWallpaper";
import { isWeatherBackgroundStyle, type ChatWeatherCity, type ChatWeatherReply, type WeatherCondition } from "../lib/cityWeather";
import { useInterfacePreferences } from "../lib/interfacePreferences";
import { useGlassTransparency } from "../lib/glassBubbleTransparency";
import { useChatWeatherCity } from "../lib/useHomeWeather";
import { ChatWeatherCityDialog, ChatWeatherResponseDialog } from "../components/ChatWeatherCityDialog";
import { HeaderSyncIndicator } from "../components/HeaderSyncIndicator";
import { AccountRoleBadge } from "../components/AccountRoleBadge";
import { MediaLightbox } from "../components/ImageLightbox";
import type { ChatPreviewImage } from "../lib/chatImageHistory";
import { ChatImagePreview } from "../components/ChatImagePreview";
import { PhotoEditorDrawer } from "../components/PhotoEditorDrawer";
import { FlashImageMessage } from "../components/FlashImageMessage";
import { MediaMetadataPanel } from "../components/MediaMetadataPanel";
import { ChatConversationIdentity } from '../components/ChatConversationIdentity';
import { MediaResourceGrid, type MediaResourceGridItem } from "../components/MediaResourceGrid";
import { RelativeDateSections } from "../components/RelativeDateSections";
import { ResourceFileRow } from "../components/ResourceFileRow";
import { SearchAudioTile } from "../components/SearchAudioPlayer";
import { ScrollToTopButton } from "../components/ScrollToTopButton";
import { SlidingGlassSelection } from "../components/SlidingGlassSelection";
import { MentionComposerInput, type MentionComposerHandle } from "../components/MentionComposerInput";
import { getChatLayoutDiagnostics, recordChatLayout } from "../lib/chatLayoutDiagnostics";
import { NearbyLocationPicker, type SelectedLocation } from "../components/NearbyLocationPicker";
import {LinkPreviewCard} from '../components/LinkPreviewCard';
import { UnsupportedContentNotice } from "../components/UnsupportedContentNotice";
import { TabPageHeader } from "../components/TabPageHeader";
import { ChatLockTitle } from "../components/ChatLockTitle";
import { PageTabs } from "../components/PageTabs";
import "../styles/submission-workspace.css";
import { ChatInvitationSheet, CollaborationInvitationCard, ResearchChatProjectLink, researchInvitationPreview } from "../components/ResearchChat";
import { resolveTravelMapCandidates, TravelMapDrawer } from "../components/TravelMapDrawer";
import {SystemMessageText} from '../components/SystemMessageText';
import type {SystemMessageContext} from '../lib/systemMessage';
import type { AnonymousPersonaLease } from "../types";
import { InputDialog } from "../components/InputDialog";
import { SideDrawer, drawerPathFromSearch } from "../components/SideDrawer";
import { OverlayIconButton } from "../components/OverlayIconButton";
import { SelectControl, SettingGroup, SettingRow, SettingSwitch } from "../components/SettingRow";
import { BirthdayNameMark, PlainAvatar, UserAvatar } from "../components/UserAvatar";
import { FriendActivityStatus } from "../components/FriendActivityStatus";
import { StatementMessageCard } from "../components/StatementMessageCard";
import { ActivityMessageCard } from "../components/ActivityMessageCard";
import { UserProfilePanel } from "../components/UserProfilePanel";
import { MyProfileCardDrawer } from "../components/MyProfileCardDrawer";
import { VerificationBanner } from "../components/VerificationBanner";
import { BirthdayReminder } from "../components/BirthdayControls";
import { VirtualDynamicList, type VirtualDynamicListHandle } from "../components/VirtualDynamicList";
import { ApiError, api } from "../lib/api";
import { createNoiseReducedAudioCapture, preferredAudioMimeType, readMicrophonePermission, requestMicrophoneAccess, type NoiseReducedAudioCapture } from "../lib/audioCapture";
import { AUDIO_SPECTRUM_WINDOW_SIZE } from "../lib/audioSpectrum";
import { useAuth } from "../lib/auth";
import { isMagicChatTimestamp, magicChatDateLabel, magicChatTimestampLabel, type ChatDateMagicWindow } from "../lib/chatDateMagic";
import { ChatDateMagicMark } from "../components/ChatDateMagicMark";
import { buildChatCacheScope, chatCache, CHAT_LIST_UPDATED_EVENT, type ChatListUpdatedDetail } from "../lib/chatCache";
import { applyChatMetadata, avatarPresenceClass } from "../lib/chatPresence";
import { CHAT_SYNC_EVENT, type ChatSyncEventDetail } from "../lib/chatSync";
import { CHAT_HEALTH_EVENT, getChatHealth, recordChatHealth, resolveChatHealth, type ChatHealthSnapshot } from "../lib/chatHealth";
import { AUDIO_MIN_SIZE, resolveMediaKind, toMessageUploadError, uploadMessageMedia } from "../lib/messageUpload";
import { addStickerFile } from "../lib/stickers";
import { cacheMediaLocally, purgeCachedMedia } from "../lib/mediaCache";
import {
  historyLoadCandidates,
  latestWindowCandidates,
  latestWindowOverlaps,
  latestWindowRepair,
  shouldFollowLatestWindow,
} from "../lib/messageWindow";
import { formatMentionTokens } from "../lib/mentions";
import { chatListPreview, chatListPreviewFromDto, latestChatListPreview } from "../lib/chatListPreview";
import { ChatListPreviewLabel } from "../components/ChatListPreviewLabel";
import { extractFirstMessageUrl, hasMeaningfulTextOutsidePreviewUrl, normalizeMessageUrl, TEXT_URL_RE } from "../lib/chatMessageText";
import { copyText, formatRelativeTime } from "../lib/presentation";
import { normalizeStableResourceUri, resolveStableResourceUri } from "../lib/stableResource";
import { useGroupSquareEnabled } from "../lib/spaceFeatures";
import { usePageActive } from "../lib/pageActivity";
import { getGestureLockScope } from "../lib/gestureLock";
import { latestReceiptTarget, readFields } from "../lib/chatRead";
import { useChatRead } from "../lib/useChatRead";
import { OUTBOX_EVENT, queueDelivery, removeDelivery } from "../lib/chatOutbox";
import {useSwitch} from "../lib/operations";
import {useOrganizer} from "../components/ChatOrganizer";
import { ChatOutboxStatus } from "../components/ChatOutboxStatus";
import { mapChatMessageDTO, messageKindFromType } from "../lib/chatMessageMapper";
import { mergeBgmEntranceMessages } from "../lib/bgmEntrance";
import { showToast } from "../lib/toast";
import { readTabCache, writeTabCache } from "../lib/tabCache";
import { FeatureDiscoveryMarker, FeatureDiscoveryTarget, useFeatureDiscovery } from "../lib/featureDiscovery";
import type { AppViewState, AudioTranscriptDTO, Chat, ChatBackgroundTheme, ChatBubbleStyle, ChatDTO, ChatHistoryRecoveryStatusDTO, ChatMessage, ChatMessageDTO, ChatMessagePayloadDTO, ChatMuteDuration, ChatTravelMapAccessDTO, CloudResourceDTO, EmojiUsageDTO, ForwardBundleItemDTO, ImageMetadataDTO, LinkPreviewDTO, MessageKind, MessageMediaKind, MessageSearchCalendarDTO, PinnedMessageDTO, QuotedMessageDTO, StickerAssetDTO, StickerDTO, SubmissionInviteDTO, SubmissionRecipientDTO, SubmissionRole, SubmissionStatus, TinyUserDTO, TravelMapAccessDTO, UserDTO, UserMeDTO, VideoMetadataDTO } from "../types";
import { getActiveLocale, i18n, useI18n, type TranslationKey } from "../lib/language";
const chatPreviewMediaImage = "https://api.sermo.jyonn.space/resources/assets/228/display/f2513b63e644810ec6854d2d13bb072d31e34346e70feb4909d08b5fb6d86d43";
import { PUBLIC_ORIGIN } from "../lib/siteConfig";

const DEBUG_CHAT_SEND = import.meta.env.DEV;
const GROUP_BACKGROUND_OPTIONS: Array<[Exclude<ChatBackgroundTheme, "custom">, TranslationKey]> = [
  ["default", "menu.themeDefault"], ["paper", "menu.themePaper"], ["mint", "menu.themeMint"],
  ["comic", "menu.themeComic"], ["bauhaus", "menu.themeBauhaus"], ["dragon", "menu.themeDragon"],
  ["zen", "menu.themeZen"], ["mosaic", "menu.themeMosaic"], ["newsprint", "menu.themeNewsprint"],
  ["aurora-sky", "menu.themeAuroraSky"], ["hologram", "menu.themeHologram"],
  ["frienden-night", "menu.themeFriendenNight"], ["frienden-garden", "menu.themeFriendenGarden"],
  ["starry-night", "menu.themeStarryNight"],
  ["explorer-duality", "explorer.reward.3"],
  ["noir-film", "menu.themeNoirFilm"],
];
const DARK_CHAT_BACKGROUND_THEMES = new Set<ChatBackgroundTheme>([
  "dragon", "aurora-sky", "frienden-night", "starry-night", "explorer-duality", "noir-film", "custom",
]);
const CHAT_DETAIL_MEMBER_PAGE_SIZE = 19;
const MESSAGE_PAGE_SIZE = 30;
const STICKER_PAGE_SIZE = 30;
const STICKER_CACHE_MAX_AGE = 5 * 60 * 1000;
const STICKER_MINE_CACHE_KEY = "stickers:mine";
const STICKER_EXPLORE_CACHE_KEY = "stickers:explore";
const HistoryManagerPage = lazy(() => import("./HistoryManagerPage"));
const MESSAGE_TYPE_TEXT = 0;
const MESSAGE_TYPE_IMAGE = 1;
const MESSAGE_TYPE_FLASH_IMAGE = 19;
const MESSAGE_TYPE_FILE = 2;
const MESSAGE_TYPE_SYSTEM = 3;
const MESSAGE_TYPE_OFFICIAL_NOTICE = 12;
const MESSAGE_TYPE_SUBMISSION_INVITE = 13;
const MESSAGE_TYPE_VIDEO = 4;
const MESSAGE_TYPE_AUDIO = 5;
const MESSAGE_TYPE_LOCATION = 6;
const MESSAGE_TYPE_MAP_ACCESS = 7;
const MESSAGE_TYPE_STATEMENT = 8;
const MESSAGE_TYPE_STICKER = 9;
const MESSAGE_TYPE_FORWARD_BUNDLE = 10;
const MESSAGE_TYPE_ACTIVITY = 11;
const MESSAGE_SEARCH_TYPES = [
  { value: null, label: "messageSearch.all" },
  { value: MESSAGE_TYPE_TEXT, label: "messageSearch.text" },
  { value: MESSAGE_TYPE_IMAGE, label: "messageSearch.images" },
  { value: MESSAGE_TYPE_VIDEO, label: "messageSearch.videos" },
  { value: MESSAGE_TYPE_AUDIO, label: "messageSearch.audio" },
  { value: MESSAGE_TYPE_FILE, label: "messageSearch.files" },
  { value: MESSAGE_TYPE_LOCATION, label: "messageSearch.locations" },
  { value: MESSAGE_TYPE_STATEMENT, label: "messageSearch.statements" },
  { value: MESSAGE_TYPE_ACTIVITY, label: "messageSearch.activities" },
  { value: 15, label: 'references.profile' },
  { value: 16, label: 'references.research_task' },
  { value: 17, label: 'references.research_comment' },
  { value: 18, label: 'references.research_reply' },
] as const;
const AUDIO_MAX_DURATION_SECONDS = 60;

interface StickerPageCache<T> {
  items: T[];
  hasMore: boolean;
  nextOffset: number;
  frequentIds?: number[];
}

interface ChatDetailsButtonProps {
  label: string;
  onClick: () => void;
}

function ChatDetailsButton({ label, onClick }: ChatDetailsButtonProps) {
  return (
    <button aria-label={label} className="chat-details-button" onClick={onClick} type="button">
      <span aria-hidden="true" className="chat-details-button-dots">
        <i />
        <i />
        <i />
      </span>
    </button>
  );
}

function mergeStickerPage<T>(fresh: T[], cached: T[], identify: (item: T) => number) {
  const known = new Set(fresh.map(identify));
  return [...fresh, ...cached.filter((item) => !known.has(identify(item)))];
}
export { EMOJI_PAGES } from "../lib/composerEmojis";
const EMOJI_SEQUENCE_RE = /(?:[\u{1F1E6}-\u{1F1FF}]{2}|\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier})?(?:\u200D\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier})?)*)/gu;
const STICKER_MY_PAGE = -2;
const STICKER_EXPLORE_PAGE = -1;

type ChatRouteState = {
  chatAccessError?: string;
  recipient?: SubmissionRecipientDTO;
};

type ClipboardUploadCandidate = {
  files: File[];
  previewUris: Array<string | null>;
  source: "clipboard" | "drop";
};

export function ClipboardUploadDialog({ candidate, onCancel, onConfirm }: {
  candidate: ClipboardUploadCandidate;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const { t } = useI18n();
  const imageCount = candidate.files.filter(file => file.type.startsWith('image/')).length;
  const imagesOnly = imageCount === candidate.files.length;
  return <div className="chat-clipboard-backdrop" role="presentation">
    <section aria-modal="true" aria-label={t('clipboard.sendThese')} className={`chat-clipboard-dialog${imageCount ? ' has-images' : ''}`} role="dialog">
      <div className="chat-clipboard-copy">
        {!imagesOnly ? <span className="chat-clipboard-icon" aria-hidden="true"><ComposerSvgIcon kind="file" /></span> : null}
        <div>
          <h3>{t('clipboard.sendThese')}</h3>
          {!imagesOnly || candidate.files.length > 1 ? <p>{t(candidate.source === 'drop' ? 'clipboard.itemsDropped' : 'clipboard.itemsRead', { count: candidate.files.length })}</p> : null}
        </div>
      </div>
      <div className={`chat-clipboard-items${imagesOnly ? ' is-image-gallery' : ''}${imagesOnly && imageCount === 1 ? ' is-single-image' : ''}`}>
        {candidate.files.map((file, index) => file.type.startsWith('image/') ? (
          <figure className="chat-clipboard-image" key={`${file.name}:${file.size}:${index}`}>
            {candidate.previewUris[index] ? <img alt={t('clipboard.image')} src={candidate.previewUris[index]!} /> : <span className="material-symbols-outlined" aria-label={t('clipboard.image')}>image</span>}
          </figure>
        ) : (
          <div className="chat-clipboard-item" key={`${file.name}:${file.size}:${index}`}>
            <span className="chat-clipboard-file-icon" aria-hidden="true"><ComposerSvgIcon kind="file" /></span>
            <div><strong>{file.name || t('clipboard.file')}</strong><span>{formatFileSize(file.size)}</span></div>
          </div>
        ))}
      </div>
      <div className="chat-clipboard-actions">
        <button className="ghost-button" onClick={onCancel} type="button">{t('common.cancel')}</button>
        <button className="button" onClick={onConfirm} type="button">{t('common.upload')}</button>
      </div>
    </section>
  </div>;
}

function extractMessageEmojis(text: string) {
  return text.match(EMOJI_SEQUENCE_RE) ?? [];
}

function sortEmojiUsage(rows: EmojiUsageDTO[]) {
  const nowSeconds = Date.now() / 1000;
  return [...rows].sort((left, right) => {
    const leftScore = Math.log1p(left.use_count) * Math.exp(-Math.max(0, nowSeconds - left.last_used_at) / (30 * 86400));
    const rightScore = Math.log1p(right.use_count) * Math.exp(-Math.max(0, nowSeconds - right.last_used_at) / (30 * 86400));
    return rightScore - leftScore;
  });
}

function messageResultPreview(message: ChatMessageDTO) {
  if(message.type>=15&&message.type<=18)return message.payload?.unavailable?i18n.t('references.unavailable'):message.payload?.profile?.name||message.payload?.title||previewFromKind(messageKindFromType(message.type),'');
  if (message.type === MESSAGE_TYPE_TEXT) return readableMentionText(message.content, message.mentions ?? []);
  if (message.type === MESSAGE_TYPE_STATEMENT && !message.payload?.statement) return i18n.t("message.statementUnavailable");
  return {
    [MESSAGE_TYPE_IMAGE]: i18n.t("media.image"),
    [MESSAGE_TYPE_FILE]: message.payload?.file_name || i18n.t("media.file"),
    [MESSAGE_TYPE_VIDEO]: i18n.t("media.video"),
    [MESSAGE_TYPE_AUDIO]: message.payload?.duration_seconds
      ? i18n.t("message.audioDuration", { seconds: Math.round(message.payload.duration_seconds) })
      : i18n.t("media.audio"),
    [MESSAGE_TYPE_LOCATION]: i18n.t("media.location"),
    [MESSAGE_TYPE_MAP_ACCESS]: i18n.t("travelMap.action"),
    [MESSAGE_TYPE_STATEMENT]: message.payload?.statement?.text || i18n.t("message.statementPlaceholder"),
    [MESSAGE_TYPE_ACTIVITY]: message.payload?.activity?.title || message.payload?.title || i18n.t("message.activityPlaceholder"),
    [MESSAGE_TYPE_FORWARD_BUNDLE]: i18n.t("messageSearch.forwardBundle"),
  }[message.type] ?? i18n.t("message.generic");
}

function statementAttachmentParts(message: ChatMessageDTO) {
  const statement = message.payload?.statement;
  if (!statement) return [];
  const images = statement.media.filter((item) => item.kind === "image").length;
  return [
    images ? i18n.t("messageSearch.imageCount", { count: images }) : "",
    statement.media.some((item) => item.kind === "video") ? i18n.t("messageSearch.oneVideo") : "",
    statement.media.some((item) => item.kind === "audio") ? i18n.t("messageSearch.oneAudio") : "",
    statement.chat_record ? i18n.t("messageSearch.chatRecord") : "",
  ].filter(Boolean);
}

function statementAttachmentSummary(message: ChatMessageDTO) {
  const parts = statementAttachmentParts(message);
  return parts.length ? i18n.t("messageSearch.withAttachments", { summary: parts.join(i18n.t("messageSearch.summarySeparator")) }) : "";
}

function compactSearchMessagePreview(message: ChatMessageDTO) {
  if(message.type>=15&&message.type<=18)return messageResultPreview(message);
  const duration = message.payload?.duration_seconds ? i18n.t("messageSearch.durationSeconds", { seconds: Math.round(message.payload.duration_seconds) }) : "";
  if (message.type === MESSAGE_TYPE_IMAGE) return i18n.t("messageSearch.compactImage");
  if (message.type === MESSAGE_TYPE_VIDEO) return i18n.t("messageSearch.compactVideo", { duration });
  if (message.type === MESSAGE_TYPE_AUDIO) return i18n.t("messageSearch.compactAudio", { duration });
  if (message.type === MESSAGE_TYPE_FILE) return i18n.t("messageSearch.compactFile", {
    name: message.payload?.file_name || i18n.t("media.file"),
    size: message.payload?.file_size ? formatImageFileSize(message.payload.file_size) : "",
  });
  if (message.type === MESSAGE_TYPE_LOCATION) return i18n.t("messageSearch.compactLocation", { address: message.payload?.address || i18n.t("media.location") });
  if (message.type === MESSAGE_TYPE_STATEMENT) {
    const statement = message.payload?.statement;
    if (!statement) return i18n.t("message.statementUnavailable");
    const author = statement.is_anonymous ? i18n.t("square.anonymousUser") : statement.user.name || i18n.t("square.anonymousUser");
    const parts = statementAttachmentParts(message);
    const detail = parts.length ? i18n.t("messageSearch.compactStatementDetail", { summary: parts.join(i18n.t("messageSearch.summarySeparator")) }) : "";
    return i18n.t("messageSearch.compactStatement", { author, detail });
  }
  if (message.type === MESSAGE_TYPE_ACTIVITY) {
    const rawTitle = message.payload?.activity?.title || message.payload?.title || i18n.t("message.activityPlaceholder");
    const title = /活动$|\bevent$/i.test(rawTitle) ? rawTitle : `${rawTitle}${i18n.t("messageSearch.activitySuffix")}`; // i18n-ignore: detects server-authored Chinese titles
    return i18n.t("messageSearch.compactActivity", { title });
  }
  if (message.type === MESSAGE_TYPE_FORWARD_BUNDLE) return i18n.t("messageSearch.compactForwardBundle");
  return messageResultPreview(message);
}

function pinnedMessagePreview(pin: PinnedMessageDTO) {
  return messageResultPreview(pin.message);
}

function pinnedByLabel(pin: PinnedMessageDTO) {
  const names = pin.pinned_by_users.map((user) => user.name);
  if (!names.length) return i18n.t("chat.members");
  if (names.length <= 2) return names.join("、");
  return i18n.t("chat.peopleIncluding", { name: names[0], count: names.length });
}

function avatarLabel(name: string) {
  return name.slice(0, 2).toUpperCase();
}

function visibleBubbleStyle(style?: string) {
  return [
    "comic", "vip", "zen", "hero", "dragon", "bauhaus", "mosaic",
    "typewriter", "newspaper", "receipt", "liquid-glass", "niko", "fufu",
    "baxian-lv", "baxian-zhongli", "baxian-he",
    "city-jdz", "city-shanghai", "city-nyc", "city-beijing", "explorer-ai",
  ].includes(style ?? "") ? style as ChatBubbleStyle : "default";
}

const MENTION_SELECTION_ACCENTS: Record<ChatBubbleStyle, string> = {
  default: "#00a86b",
  comic: "#e49328",
  vip: "#b67b22",
  niko: "#916846",
  fufu: "#747a28",
  "explorer-ai": "#697d91",
  "baxian-lv": "#2f78ad",
  "baxian-zhongli": "#b34f39",
  "baxian-he": "#ad3e78",
  zen: "#b84b3c",
  hero: "#d9473f",
  dragon: "#a82d26",
  bauhaus: "#d84638",
  mosaic: "#d8904e",
  typewriter: "#9c3f35",
  newspaper: "#a62f2f",
  receipt: "#28775b",
  "liquid-glass": "#477b99",
  "city-jdz": "#b54b3f",
  "city-shanghai": "#f2bd55",
  "city-nyc": "#c59a47",
  "city-beijing": "#d2a23e",
};

function mentionSelectionAccent(style?: string) {
  return MENTION_SELECTION_ACCENTS[visibleBubbleStyle(style)];
}

function readableMentionText(text: string, mentions: Array<{ user_id: number; name: string }>) {
  return formatMentionTokens(text, mentions);
}

function chatPreviewMentionText(text: string, mentions: Array<{ user_id: number; name: string }>) {
  return formatMentionTokens(text, mentions, true).replace(/\s{2,}/g, " ").trimEnd();
}

export { ComposerSvgIcon } from "../components/ComposerSvgIcon";

export function MessageControlIcon({ kind, className }: { kind: "play" | "pause"; className?: string }) {
  if (kind === "pause") {
    return (
      <svg aria-hidden="true" className={className} fill="none" viewBox="0 0 24 24">
        <rect x="7.25" y="6.5" width="3.5" height="11" rx="1.2" fill="currentColor" />
        <rect x="13.25" y="6.5" width="3.5" height="11" rx="1.2" fill="currentColor" />
      </svg>
    );
  }

  return (
    <svg aria-hidden="true" className={className} fill="none" viewBox="0 0 24 24">
      <path d="M8.4 6.9c0-1.02 1.1-1.66 1.98-1.15l7.11 4.11c.89.52.89 1.78 0 2.3l-7.1 4.1c-.89.52-1.99-.12-1.99-1.14V6.9Z" fill="currentColor" />
    </svg>
  );
}

function FufuBubbleRunner() {
  const runnerRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    const runner = runnerRef.current;
    const track = runner?.parentElement;
    if (!runner || !track) return;

    const updateTrack = () => {
      const distance = Math.max(0, track.clientWidth - 32);
      const duration = Math.max(1.1, distance / 64.8);
      runner.style.setProperty("--fufu-run-distance", `${distance}px`);
      runner.style.setProperty("--fufu-run-duration", `${duration}s`);
    };
    updateTrack();
    const observer = new ResizeObserver(updateTrack);
    observer.observe(track);
    return () => observer.disconnect();
  }, []);

  return <span ref={runnerRef} aria-hidden="true" className="fufu-bubble-runner" />;
}

function NikoBubbleRunner() {
  return <span aria-hidden="true" className="niko-bubble-runner" />;
}


function formatTime(value: number) {
  return new Date(value * 1000).toLocaleTimeString(getActiveLocale(), {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatDuration(seconds: number) {
  const total = Math.max(0, Math.round(seconds));
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  return `${minutes}:${String(rest).padStart(2, "0")}`;
}

const AUDIO_WAVE_PATTERN = [0.34, 0.58, 0.44, 0.76, 0.41, 0.66, 0.52, 0.84, 0.49, 0.7, 0.39, 0.62, 0.47, 0.8];

function audioWavePattern(durationSeconds: number) {
  const duration = Math.max(1, Math.min(60, Math.round(durationSeconds)));
  const barCount = 8 + Math.floor((duration - 1) / 6);
  return Array.from({ length: barCount }, (_, index) => AUDIO_WAVE_PATTERN[index % AUDIO_WAVE_PATTERN.length]);
}

const AudioMessagePlayer = memo(function AudioMessagePlayer({
  durationSeconds,
  from,
  uri,
  messageKey,
  deliveredTranscript,
  messageId,
  className,
  previewTranscript = false,
  artist,
  decoration,
  first,
  referencePosition,
}: {
  durationSeconds?: number;
  from: "self" | "other";
  uri: string;
  messageKey: string;
  messageId?: number;
  deliveredTranscript?: AudioTranscriptDTO;
  className?: string;
  previewTranscript?: boolean;
  artist?: NonNullable<ChatMessage["recordShop"]>["artist"];
  decoration?: ReactNode;
  first?: boolean;
  referencePosition?: ReferenceBubblePosition;
}) {
  const { player, playback } = useVoiceMessagePlayback(messageKey);
  const isPlaying = playback?.status === "playing";
  const isLoading = playback?.status === "loading";
  const currentTime = playback?.time ?? 0;
  const totalDuration = playback?.duration || durationSeconds || 0;
  const [requestedTranscript, setTranscript] = useState<AudioTranscriptDTO | null>(null);
  const transcript = deliveredTranscript ?? requestedTranscript;
  const [transcriptVisible, setTranscriptVisible] = useState(false);
  const transcriptRequestRef = useRef(0);

  useEffect(() => {
    transcriptRequestRef.current += 1;
    setTranscript(null);
    setTranscriptVisible(false);
    return () => {
      transcriptRequestRef.current += 1;
    };
  }, [messageId, previewTranscript]);

  const wavePattern = audioWavePattern(totalDuration);
  const progress = totalDuration > 0 ? Math.min(1, currentTime / totalDuration) : 0;
  const activeBars = Math.max(1, Math.round(progress * wavePattern.length));

  const waitForTranscript = async (requestToken: number, initial: AudioTranscriptDTO) => {
    let next = initial;
    for (let attempt = 0; next.status === "processing" && attempt < 45; attempt += 1) {
      await new Promise((resolve) => window.setTimeout(resolve, 1200));
      if (requestToken !== transcriptRequestRef.current) return;
      next = await api.getMessageAudioTranscript(messageId as number);
    }
    if (requestToken !== transcriptRequestRef.current) return;
    setTranscript(next.status === "processing" ? { ...next, status: "failed" } : next);
  };

  const toggleTranscript = async () => {
    if ((!messageId || messageId <= 0) && !previewTranscript) return;
    if (transcript?.status === "ready") {
      setTranscriptVisible((visible) => !visible);
      return;
    }
    if (transcript?.status === "processing") return;

    const requestToken = transcriptRequestRef.current + 1;
    transcriptRequestRef.current = requestToken;
    setTranscriptVisible(true);
    setTranscript({ status: "processing", text: "", cached: false });
    try {
      if (previewTranscript) {
        await new Promise((resolve) => window.setTimeout(resolve, 480));
        if (requestToken !== transcriptRequestRef.current) return;
        setTranscript({
          status: "ready",
          text: i18n.t(from === "self" ? "menu.bubblePreviewSelf" : "menu.bubblePreviewOther"),
          cached: true,
        });
        return;
      }
      if (!messageId || messageId <= 0) return;
      const next = await api.transcribeMessageAudio(messageId);
      if (requestToken !== transcriptRequestRef.current) return;
      setTranscript(next);
      await waitForTranscript(requestToken, next);
    } catch {
      if (requestToken === transcriptRequestRef.current) {
        setTranscript({ status: "failed", text: "", cached: false });
      }
    }
  };

  const transcriptButtonLabel = transcript?.status === "processing"
    ? i18n.t("audio.transcribing")
    : transcript?.status === "failed"
      ? i18n.t("audio.transcribeRetry")
      : transcript?.status === "ready" && transcriptVisible
        ? i18n.t("audio.transcriptCollapse")
        : i18n.t("audio.transcribe");
  const transcriptText = transcript?.text.replace(/[\r\n\u2028\u2029]+/g, " ").trim();

  const playbackWidth = `${170 + Math.min(60, Math.max(0, durationSeconds || totalDuration)) * 2}px`;
  return (
    <div
      aria-label={i18n.t("message.audio")}
      className={`message-audio-unit ${className ?? from}${artist ? " record-shop-voice" : ""}`}
      role="group"
      style={{ "--message-voice-width": playbackWidth } as CSSProperties}
    >
      <div className="message-audio-playback-row">
      {decoration}
      <div
        className={`message-audio-card ${className ?? from}${isPlaying ? " is-playing" : ""}${referencePosition ? " reference-bubble-surface" : ""}`}
      >
        <button
          aria-label={isLoading ? i18n.t("audio.loading") : isPlaying ? i18n.t("audio.pause") : i18n.t("audio.play")}
          className="message-audio-play"
          disabled={isLoading}
          onClick={(event) => {
            event.stopPropagation();
            player?.toggle({ key: messageKey, uri });
          }}
          type="button"
        >
          {isLoading ? <span aria-hidden="true" className="message-audio-play-spinner" /> : <MessageControlIcon className="message-audio-play-icon" kind={isPlaying ? "pause" : "play"} />}
        </button>
        <div className="message-audio-body">
          <div className="message-audio-wave" aria-hidden="true">
            {wavePattern.map((bar, index) => (
              <span
                key={`audio-wave-${index}`}
                className={`message-audio-wave-bar ${index < activeBars ? "is-active" : ""}`}
                style={{ "--wave-scale": `${bar}` } as CSSProperties}
              />
            ))}
          </div>
          <span className="message-audio-progress">{formatDuration(currentTime)} / {formatDuration(totalDuration)}</span>
        </div>
        {artist && (!isRecordShopReferenceArtist(artist) || referencePosition)
          ? <RecordShopBubbleArt key={artist} artist={artist} animateOnView={!first} referencePosition={referencePosition} />
          : null}
      </div>
      {(messageId && messageId > 0) || previewTranscript ? (
        <button
          aria-expanded={transcript?.status === "ready" && transcriptVisible}
          aria-label={transcriptButtonLabel}
          className={`message-audio-transcribe${transcript?.status === "failed" ? " is-failed" : ""}`}
          disabled={transcript?.status === "processing"}
          onClick={(event) => {
            event.stopPropagation();
            void toggleTranscript();
          }}
          type="button"
        >
          {transcript?.status === "processing" ? <span aria-hidden="true" className="message-audio-transcribe-spinner" /> : <span aria-hidden="true" className="material-symbols-outlined">{transcript?.status === "ready" && transcriptVisible ? "keyboard_arrow_up" : "text_fields"}</span>}
          <span>{transcriptButtonLabel}</span>
        </button>
      ) : null}
      </div>
      {transcript?.status === "ready" || transcript?.status === "failed" ? (
        <div
          aria-hidden={!transcriptVisible}
          className={`message-audio-transcript-reveal${transcriptVisible ? " is-open" : ""}`}
        >
          <div className="message-audio-transcript-clip">
            <div
              className={`message-audio-transcript${transcript.status === "failed" ? " is-failed" : ""}`}
              role={transcriptVisible ? "status" : undefined}
            >
              <p className="message-audio-transcript-quote">
                {transcript.status === "ready" ? transcriptText || i18n.t("audio.transcriptEmpty") : i18n.t("audio.transcriptFailed")}
              </p>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
});

function messageTypeFromKind(kind: MessageMediaKind) {
  if (kind === "image") return MESSAGE_TYPE_IMAGE;
  if (kind === "video") return MESSAGE_TYPE_VIDEO;
  if (kind === "file") return MESSAGE_TYPE_FILE;
  return MESSAGE_TYPE_AUDIO;
}

function isMediaMessageKind(kind: MessageKind) {
  return kind === "image" || kind === "video" || kind === "audio" || kind === "file";
}

function formatFileSize(value?: number) {
  const bytes = Math.max(0, Number(value) || 0);
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(bytes >= 10 * 1024 * 1024 ? 0 : 1)} MB`;
  if (bytes >= 1024) return `${Math.ceil(bytes / 1024)} KB`;
  return `${bytes} B`;
}

function formatThreadDivider(value: number) {
  const date = new Date(value * 1000);
  const now = new Date();
  const isSameDay = date.toDateString() === now.toDateString();

  if (isSameDay) return formatTime(value);

  return new Intl.DateTimeFormat(getActiveLocale(), {
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function formatChatListTime(value: number) {
  const date = new Date(value * 1000);
  const now = new Date();
  const diff = now.getTime() - date.getTime();
  const minutes = Math.max(1, Math.floor(diff / 60000));

  if (minutes < 60) return formatRelativeTime(value);

  const sameDay = date.toDateString() === now.toDateString();
  if (sameDay) {
    return i18n.t("time.hoursAgo", { count: Math.floor(minutes / 60) });
  }
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (date.toDateString() === yesterday.toDateString()) return i18n.t("time.yesterday");
  return new Intl.DateTimeFormat(getActiveLocale(), { month: "numeric", day: "numeric" }).format(date);
}

function mapChatMessage(message: ChatMessageDTO, currentUserId: number): ChatMessage {
  return mapChatMessageDTO(message, currentUserId, formatTime);
}


type PendingMessageAppearance = Pick<
  ChatMessage,
  "isPermanentVip" | "chatBubbleStyle" | "avatarFrameStyle" | "submissionRound" | "submissionVisible" | "recordShop"
>;

function createPendingMessage(
  text: string,
  name: string,
  userId: number,
  appearance: PendingMessageAppearance,
  mentions: TinyUserDTO[] = [],
  replyTo?: QuotedMessageDTO | null,
): ChatMessage {
  const clientId = `temp:${Date.now()}:${Math.random().toString(36).slice(2, 8)}`;
  const createdAt = Math.floor(Date.now() / 1000);
  const linkUrl = extractFirstMessageUrl(text);
  return {
    id: clientId,
    clientId,
    userId,
    from: "self",
    type: MESSAGE_TYPE_TEXT,
    kind: "text",
    name,
    ...appearance,
    time: formatTime(createdAt),
    createdAt,
    text,
    payload: { kind: "text", text, link_preview: linkUrl ? { url: linkUrl, status: "pending" } : null },
    replyTo,
    mentions,
    status: "pending",
  };
}

function quoteFromMessage(message: ChatMessage): QuotedMessageDTO | null {
  if (typeof message.id !== "number") return null;
  return {
    message_id: message.id,
    user: {
      user_id: message.userId ?? 0,
      name: message.name,
      anonymous_persona: message.anonymousPersona,
      avatar_type: message.avatarUri ? "custom" : "preset",
      avatar_uri: message.avatarUri ?? "",
      official: false,
    },
    type: message.type,
    content: previewFromMessage(message),
    is_deleted: false,
  };
}

function QuoteText({ reply }: { reply: QuotedMessageDTO }) {
  if (reply.is_deleted || !reply.excerpt) return <span>{reply.content}</span>;
  const before = textUnits(reply.excerpt.before).slice(-2).join("");
  const after = textUnits(reply.excerpt.after).slice(0, 2).join("");
  return <span className="quote-excerpt">
    {before && <i className="quote-context is-before" aria-hidden="true">{before}</i>}
    {reply.content}
    {after && <i className="quote-context is-after" aria-hidden="true">{after}</i>}
  </span>;
}

function quotedAuthor(user: TinyUserDTO) {
  return user.anonymous_persona ? anonymousPersonaName(user.anonymous_persona, i18n.language) : user.name;
}

function updateMessageStatus(messages: ChatMessage[], clientId: string, status: ChatMessage["status"]) {
  return messages.map((message) => (message.clientId === clientId ? { ...message, status } : message));
}

function confirmPendingMessage(messages: ChatMessage[], clientId: string, delivered: ChatMessage) {
  const pending = messages.find((message) => message.clientId === clientId);
  const remaining = messages.filter((message) => message.clientId !== clientId && message.id !== delivered.id);
  return sortMessages([...remaining, preserveStableMediaUri(pending, delivered)]);
}

function updateChatSummary(chat: Chat, message: ChatMessage) {
  return {
    ...chat,
    ...chatListPreview(message),
    time: i18n.t("time.justNow"),
    lastActivity: message.createdAt,
    unread: 0,
  };
}

function previewFromKind(kind: MessageKind, text: string) {
  if(['profile','research_task','research_comment','research_reply'].includes(kind))return i18n.t(`references.${kind}` as TranslationKey);
  if (kind === "image") return i18n.t("message.imagePlaceholder");
  if (kind === "flash_image") return i18n.t("photo.flash");
  if (kind === "video") return i18n.t("message.videoPlaceholder");
  if (kind === "audio") return i18n.t("message.audioPlaceholder");
  if (kind === "file") return i18n.t("message.filePlaceholder");
  if (kind === "location") return i18n.t("message.locationPlaceholder");
  if (kind === "weather_city_request") return i18n.t("weather.chat.requestLabel");
  if (kind === "map_access") return i18n.t("travelMap.action");
  if (kind === "statement") return i18n.t("message.statementPlaceholder");
  if (kind === "sticker") return i18n.t("sticker.messagePlaceholder");
  if (kind === "forward_bundle") return i18n.t("message.forwardBundlePlaceholder");
  if (kind === "activity") return i18n.t("message.activityPlaceholder");
  if (kind === "system") return text || i18n.t("message.system.placeholder");
  if (kind === "official_notice") return text || i18n.t("message.officialNotice.placeholder");
  if (kind === "submission_invite") return i18n.t("submission.inviteCardPreview");
  if (kind === "chronelle_invite") return i18n.t("chronelle.friendInvite.card");
  return text || i18n.t("chat.noMessages");
}

function previewFromMessage(message: Pick<ChatMessage, "kind" | "text" | "mentions" | "payload">) {
  const researchPreview = researchInvitationPreview(message.payload?.invitation);
  if (researchPreview) return researchPreview;
  if (message.kind === "chronelle_invite" && message.payload?.calendar_invitation?.response_to) {
    return i18n.t("chronelle.friendInvite.responseCard");
  }
  const text = message.kind === "text" ? chatPreviewMentionText(message.text, message.mentions ?? []) : message.text;
  return previewFromKind(message.kind, text);
}

function referenceBubbleArtist(message?: ChatMessage) {
  const artist = message?.recordShop?.artist;
  if (!message || !isRecordShopReferenceArtist(artist)) return undefined;
  if (message.kind === "system" || message.kind === "official_notice" || message.payload?.bgm_entrance) return undefined;
  return artist;
}

function shouldShowThreadDivider(current: ChatMessage, previous?: ChatMessage) {
  if (!previous) return true;

  if (
    current.submissionRound != null
    && current.submissionRound !== previous.submissionRound
  ) return true;

  const currentDate = new Date(current.createdAt * 1000);
  const previousDate = new Date(previous.createdAt * 1000);
  if (currentDate.toDateString() !== previousDate.toDateString()) return true;

  return Math.abs(current.createdAt - previous.createdAt) >= 10 * 60;
}


const MessageImageGallery = memo(function MessageImageGallery({
  auditPreview,
  referenceArtist,
  referenceAlbum,
  referencePosition,
  from,
  isEntering,
  isFirst,
  isLast,
  messages,
  onOpenImage,
  onOpenActions,
  onRetry,
  onToggleSelection,
  selectedClientIds,
  selectionMode,
}: {
  auditPreview?: boolean;
  referenceArtist?: RecordShopReferenceArtist;
  referenceAlbum?: NonNullable<ChatMessage["recordShop"]>["album"];
  referencePosition?: ReferenceBubblePosition;
  from: "self" | "other";
  isEntering: boolean;
  isFirst: boolean;
  isLast: boolean;
  messages: ChatMessage[];
  onOpenImage: (uris: string[], index: number, metadata?: Array<ImageMetadataDTO | null>, messageIds?: Array<number | null>) => void;
  onOpenActions: (message: ChatMessage, element: HTMLElement, pointerX?: number) => void;
  onRetry: (message: ChatMessage) => void;
  onToggleSelection: (message: ChatMessage) => void;
  selectedClientIds: string[];
  selectionMode: boolean;
}) {
  const longPressTimerRef = useRef<number | null>(null);
  const pointerStartRef = useRef<{ index: number; x: number; y: number } | null>(null);
  const suppressClickRef = useRef<number | null>(null);
  const visibleMessages = messages.slice(0, 18);
  const artist = referenceArtist;
  const decoration = artist ? undefined : messages[0]?.recordShop;
  const columns = messages.length === 2 || messages.length === 4 ? 2 : 3;
  const fullUris = messages.map((message) => {
    const uri = message.localPreviewUri ?? message.payload?.uri ?? "";
    return resolveStableResourceUri(uri) ?? uri;
  });
  const imageMetadata = messages.map((message) => message.payload?.image_metadata ?? null);
  const imageMessageIds = messages.map((message) => typeof message.id === "number" ? message.id : null);
  const groupClassName = [from, isFirst ? "group-start" : "", isLast ? "group-end" : ""]
    .filter(Boolean)
    .join(" ");

  const clearLongPress = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    pointerStartRef.current = null;
  };

  useEffect(() => clearLongPress, []);

  const startLongPress = (event: ReactPointerEvent<HTMLButtonElement>, message: ChatMessage, index: number) => {
    if (selectionMode) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    clearLongPress();
    suppressClickRef.current = null;
    const element = event.currentTarget;
    pointerStartRef.current = { index, x: event.clientX, y: event.clientY };
    longPressTimerRef.current = window.setTimeout(() => {
      suppressClickRef.current = index;
      clearLongPress();
      onOpenActions(message, element);
    }, 380);
  };

  return (
    <div className={`message-bubble-wrap ${from} is-sent ${isEntering ? "is-entering" : ""}${referencePosition ? ` reference-bubble-message is-reference-bubble-${referencePosition}` : ""}`}>
      <div className={`message-bubble-shell ${from}${isFirst ? " group-start" : ""}`} data-record-shop-artist={decoration?.artist}>
        {artist && referencePosition === "first" && <RecordShopFeltHolder artist={artist} album={referenceAlbum} interactive={!selectionMode} />}
        {decoration ? <RecordShopDecorationView decoration={decoration} interactive={!selectionMode} /> : null}
        <div
          className={`message-image-gallery message-media-frame ${groupClassName}`}
          data-reference-bubble-position={referencePosition}
          style={{ "--message-gallery-columns": columns } as CSSProperties}
        >
          <div className="message-image-gallery-grid">
            {visibleMessages.map((message, index) => {
              const uri = fullUris[index];
              const thumbnailUri = message.localPreviewUri ? undefined : message.payload?.thumbnail_uri;
              const displayUri = resolveStableResourceUri(thumbnailUri) ?? thumbnailUri ?? uri;
              const hasMore = index === 17 && messages.length > 18;
              return (
                <button
                  key={message.clientId}
                  data-message-id={typeof message.id === "number" ? message.id : undefined}
                  aria-label={i18n.t("image.viewNumber", { index: index + 1 })}
                  aria-pressed={selectionMode ? selectedClientIds.includes(message.clientId) : undefined}
                  className={`message-image-gallery-item is-${message.status} ${hasMore ? "has-more" : ""}${selectionMode ? " is-selection-mode" : ""}${selectedClientIds.includes(message.clientId) ? " is-selected" : ""}`}
                  onClick={(event) => {
                    if (selectionMode) {
                      event.preventDefault();
                      onToggleSelection(message);
                      return;
                    }
                    if (suppressClickRef.current === index) {
                      suppressClickRef.current = null;
                      event.preventDefault();
                      return;
                    }
                    if (message.status === "failed") {
                      event.preventDefault();
                      event.stopPropagation();
                      onRetry(message);
                      return;
                    }
                    onOpenImage(fullUris, index, imageMetadata, imageMessageIds);
                  }}
                  onContextMenu={(event) => {
                    event.preventDefault();
                    if (selectionMode) return;
                    clearLongPress();
                    onOpenActions(message, event.currentTarget, event.clientX);
                  }}
                  onKeyDown={auditPreview ? (event) => {
                    if (event.key !== "ContextMenu" && !(event.shiftKey && event.key === "F10")) return;
                    event.preventDefault();
                    onOpenActions(message, event.currentTarget);
                  } : undefined}
                  onPointerCancel={clearLongPress}
                  onPointerDown={(event) => startLongPress(event, message, index)}
                  onPointerLeave={clearLongPress}
                  onPointerMove={(event) => {
                    const start = pointerStartRef.current;
                    if (!start || start.index !== index) return;
                    if (Math.abs(event.clientX - start.x) > 8 || Math.abs(event.clientY - start.y) > 8) clearLongPress();
                  }}
                  onPointerUp={clearLongPress}
                  type="button"
                >
                  <RetryingMediaImage
                    alt=""
                    fallbackSrc={message.localPreviewUri ? thumbnailUri ?? message.payload?.uri : uri !== displayUri ? uri : undefined}
                    src={displayUri}
                  />
                  {selectionMode ? <span className="message-selection-check" aria-hidden="true" /> : null}
                  {hasMore ? (
                    <span className="message-image-gallery-more">
                      <span className="material-symbols-outlined" aria-hidden="true">photo_library</span>
                      <strong>+{messages.length - 18}</strong>
                    </span>
                  ) : null}
                  {message.status === "failed" ? (
                    <span className="message-image-gallery-failed" aria-label={i18n.t("message.retrySend")} title={i18n.t("message.retrySend")}>
                      <span className="material-symbols-outlined" aria-hidden="true">refresh</span>
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
          {!decoration && !referencePosition && isFirst ? <NikoBubbleRunner /> : null}
          {!decoration && !referencePosition && isFirst ? <BaxianCharacterRunner style={messages[0]?.chatBubbleStyle} /> : null}
          {!decoration && !referencePosition ? <BaxianBubbleTransition animate={!isLast} style={messages[0]?.chatBubbleStyle} /> : null}
          {!decoration && !referencePosition && isLast ? <FufuBubbleRunner /> : null}
        </div>
      </div>
    </div>
  );
});

function MentionedMessageText({ mentions, text }: { mentions: TinyUserDTO[]; text: string }) {
  const tokenPattern = /<@(\d+)>/g;
  if (tokenPattern.test(text)) {
    tokenPattern.lastIndex = 0;
    const mentionNames = new Map(mentions.map((user) => [user.user_id, user.name]));
    const nodes: ReactNode[] = [];
    let lastIndex = 0;
    Array.from(text.matchAll(tokenPattern)).forEach((match, index) => {
      const start = match.index ?? 0;
      if (start > lastIndex) nodes.push(text.slice(lastIndex, start));
      const label = `@${mentionNames.get(Number(match[1])) || match[1]}`;
      nodes.push(<span className="message-mention" key={`${match[0]}:${start}:${index}`}>{label}</span>);
      lastIndex = start + match[0].length;
    });
    if (lastIndex < text.length) nodes.push(text.slice(lastIndex));
    return <>{nodes}</>;
  }
  const names = [...new Set(mentions.map((user) => user.name).filter(Boolean))].sort((left, right) => right.length - left.length);
  if (!names.length) return <>{text}</>;

  const mentionPattern = new RegExp(`@(${names.map((name) => name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`, "gu");
  const nodes: ReactNode[] = [];
  let lastIndex = 0;
  Array.from(text.matchAll(mentionPattern)).forEach((match, index) => {
    const start = match.index ?? 0;
    if (start > lastIndex) nodes.push(text.slice(lastIndex, start));
    nodes.push(<span className="message-mention" key={`${match[0]}:${start}:${index}`}>{match[0]}</span>);
    lastIndex = start + match[0].length;
  });
  if (lastIndex < text.length) nodes.push(text.slice(lastIndex));
  return <>{nodes}</>;
}

function LinkedMessageText({ hiddenUrl, mentions = [], text, prefix }: { hiddenUrl?: string; mentions?: TinyUserDTO[]; text: string; prefix?: ReactNode }) {
  const parts: Array<{ key: string; text: string; href?: string }> = [];
  let lastIndex = 0;
  const normalizedHiddenUrl = hiddenUrl ? normalizeMessageUrl(hiddenUrl) : null;

  TEXT_URL_RE.lastIndex = 0;
  Array.from(text.matchAll(TEXT_URL_RE)).forEach((match, index) => {
    const rawUrl = match[0];
    const start = match.index ?? 0;
    const url = normalizeMessageUrl(rawUrl);
    const urlEnd = start + url.length;
    if (start > lastIndex) {
      parts.push({ key: `text:${index}:${lastIndex}`, text: text.slice(lastIndex, start) });
    }
    if (url !== normalizedHiddenUrl) {
      parts.push({ key: `url:${index}:${start}`, text: url, href: url });
    }
    lastIndex = Math.max(urlEnd, start + rawUrl.length);
  });
  TEXT_URL_RE.lastIndex = 0;

  if (lastIndex < text.length) {
    parts.push({ key: `text:end:${lastIndex}`, text: text.slice(lastIndex) });
  }

  if (parts.length === 0) return <span className="message-text">{prefix}<MentionedMessageText mentions={mentions} text={text} /></span>;

  return (
    <span className="message-text">
      {prefix}
      {parts.map((part) =>
        part.href ? (
          <a
            key={part.key}
            className="message-text-link"
            href={part.href}
            onClick={(event) => event.stopPropagation()}
            rel="noreferrer"
            target="_blank"
          >
            {part.text}
          </a>
        ) : (
          <span key={part.key}><MentionedMessageText mentions={mentions} text={part.text} /></span>
        )
      )}
    </span>
  );
}

export function forwardBundleItemsAsMessages(items: ForwardBundleItemDTO[]): ChatMessageDTO[] {
  return items.map((item, index) => ({
    message_id: index - items.length,
    user: item.author,
    type: item.type,
    content: item.content,
    payload: item.payload,
    created_at: item.sent_at,
  }));
}

export { StickerImage } from "../components/StickerImage";

function openForwardBundle(payload?: ChatMessagePayloadDTO | null) {
  if (payload) window.dispatchEvent(new CustomEvent("sermo:forward-bundle", { detail: payload }));
}

function ForwardBundleCard({ groupClassName, message }: { groupClassName: string; message: ChatMessage }) {
  const items = message.payload?.items ?? [];
  return (
    <button className={`message-forward-bundle-card ${groupClassName}`.trim()} onClick={(event) => { event.stopPropagation(); openForwardBundle(message.payload); }} type="button">
      <span className="message-forward-bundle-heading">
        <span className="message-forward-bundle-icon material-symbols-outlined" aria-hidden="true">forum</span>
        <strong>{i18n.t("message.forwardBundleTitle")}</strong>
      </span>
      <span className="message-forward-bundle-preview">{items.length?items.slice(0,3).map((item,index)=><span key={index}>
        <b>{item.author?.name || i18n.t("message.unknownSender")}</b>
        <i>{previewFromKind(messageKindFromType(item.type),item.payload?.text??item.content)}</i>
      </span>):<span className="message-forward-bundle-empty">{message.payload?.summary||i18n.t("message.forwardBundlePlaceholder")}</span>}</span>
      <span className="message-forward-bundle-footer">
        <span className="message-forward-bundle-count">{i18n.t("message.forwardBundleCount", { count: message.payload?.item_count ?? items.length })}</span>
        <span className="material-symbols-outlined" aria-hidden="true">chevron_right</span>
      </span>
    </button>
  );
}

function messageLinkPresentation(message: ChatMessage) {
  if (message.scheduledPreview) return undefined;
  const text = message.payload?.text ?? message.text;
  const url = extractFirstMessageUrl(text) || message.payload?.link_preview?.url;
  if (!url) return undefined;
  const hasCaption = hasMeaningfulTextOutsidePreviewUrl(text, url);
  return {
    url,
    hasCaption,
    separateCaption: hasCaption && message.kind === "text" && isRecordShopReferenceArtist(message.recordShop?.artist),
  };
}

function usesFeltBubble(message: ChatMessage, link = messageLinkPresentation(message)) {
  return message.kind === "audio" || (message.kind === "text" && (!link || link.separateCaption));
}

type MessageRow = { kind: "message"; message: ChatMessage; index: number }
  | { kind: "gallery"; messages: ChatMessage[]; index: number };

type MessageBubbleRun = {
  style: ChatBubbleStyle;
  artist?: NonNullable<ChatMessage["recordShop"]>["artist"];
  album?: NonNullable<ChatMessage["recordShop"]>["album"];
  rows: MessageRow[];
};

function canJoinImageGallery(message: ChatMessage) {
  return message.kind === "image" && Boolean(message.payload?.uri) && !message.replyTo;
}

function messageBubbleRuns(groupMessages: ChatMessage[]): MessageBubbleRun[] {
  const messages = restoreLegacyFeltForwards(groupMessages);
  const appearances = messages.map((message) => ({
    style: message.recordShop ? "default" as const : visibleBubbleStyle(message.chatBubbleStyle),
    artist: message.recordShop?.artist,
  }));
  // Older forwards can lack decoration. Their native cards take part in the
  // adjacent felt series without adopting a felt surface.
  const hasFelt = appearances.some(({ artist }) => isRecordShopReferenceArtist(artist));
  for (let index = 0; hasFelt && index < messages.length;) {
    if (appearances[index].artist || usesFeltBubble(messages[index])) {
      index += 1;
      continue;
    }
    const start = index;
    do {
      index += 1;
    } while (index < messages.length && !appearances[index].artist && !usesFeltBubble(messages[index]));
    const preceding = appearances[start - 1]?.artist;
    const adjacent = isRecordShopReferenceArtist(preceding) ? preceding : appearances[index]?.artist;
    if (isRecordShopReferenceArtist(adjacent)) {
      for (let cardIndex = start; cardIndex < index; cardIndex += 1) {
        appearances[cardIndex] = { style: "default", artist: adjacent };
      }
    }
  }

  const runs: MessageBubbleRun[] = [];
  for (let index = 0; index < messages.length; index += 1) {
    const message = messages[index];
    const { style, artist } = appearances[index];
    let run = runs[runs.length - 1];
    // A recalled separator can leave different server album IDs inside one visible sender group.
    if (!run || run.style !== style || run.artist !== artist) {
      run = { style, artist, rows: [] };
      runs.push(run);
    }
    if (isRecordShopReferenceArtist(artist)) {
      run.album ??= message.recordShop?.album;
    }
    const previous = run.rows[run.rows.length - 1];
    if (canJoinImageGallery(message) && previous?.kind === "gallery") {
      previous.messages.push(message);
    } else if (canJoinImageGallery(message) && previous?.kind === "message" && canJoinImageGallery(previous.message)) {
      run.rows[run.rows.length - 1] = { kind: "gallery", messages: [previous.message, message], index: previous.index };
    } else {
      run.rows.push({ kind: "message", message, index });
    }
  }
  return runs;
}

function renderMessageContent(
  message: ChatMessage,
  onOpenImage: ((uris: string[], index: number, metadata?: Array<ImageMetadataDTO | null>, messageIds?: Array<number | null>) => void) | undefined,
  onOpenVideo: ((uri: string, metadata: VideoMetadataDTO | null, messageId: number | null) => void) | undefined,
  groupClassName: string,
  onRetry?: () => void,
  bubbleStyle?: ChatBubbleStyle,
  voiceDecoration?: { ornament: ReactNode; first: boolean; referencePosition?: ReferenceBubblePosition },
  auditPreview = false,
  link?: { url: string; showCaption: boolean; onReplyMedia?: () => void },
  onJumpToMessage?: (messageId: number) => void,
) {
  if (message.scheduledPreview && message.kind === "text") return <span className="message-text">{message.text}</span>;
  if (message.kind === "unsupported") {
    return <UnsupportedContentNotice minVersion={message.minClientVersion} />;
  }
  if (message.kind === "flash_image" && typeof message.id === "number") {
    return <FlashImageMessage id={message.payload?.flash_message_id ?? message.id} payload={message.payload}
      sent={message.payload?.flash_sender ?? message.from === "self"} groupClassName={groupClassName} auditPreview={auditPreview}/>;
  }
  if (message.kind === "sticker") {
    if (!message.payload?.uri || message.payload.unavailable) {
      return <span className="message-sticker-unavailable">{i18n.t("sticker.unavailable")}</span>;
    }
    const uri = message.localPreviewUri ?? resolveStableResourceUri(message.payload.uri) ?? message.payload.uri;
    return <StickerImage
      alt={i18n.t("sticker.messagePlaceholder")}
      className="message-sticker-image"
      height={message.payload.pixel_height || undefined}
      src={uri}
      width={message.payload.pixel_width || undefined}
    />;
  }

  if (message.kind === "image" && message.payload?.uri) {
    return <MessageMediaImage failed={message.status === "failed"} groupClassName={groupClassName} localPreviewUri={message.localPreviewUri} messageId={typeof message.id === "number" ? message.id : undefined} metadata={message.payload.image_metadata} width={message.payload.pixel_width} height={message.payload.pixel_height} onOpenImage={onOpenImage} onRetry={onRetry} thumbnailUri={message.payload.thumbnail_uri} uri={message.payload.uri} />;
  }

  if (message.kind === "video" && message.payload?.uri) {
    return (
      <MessageMediaVideo
        groupClassName={groupClassName}
        messageId={typeof message.id === "number" ? message.id : undefined}
        metadata={message.payload.video_metadata}
        width={message.payload.pixel_width}
        height={message.payload.pixel_height}
        onOpenVideo={onOpenVideo}
        thumbnailUri={message.localPreviewUri ? undefined : message.payload.thumbnail_uri}
        uri={message.payload.uri}
      />
    );
  }

  if (message.kind === "audio" && message.payload?.uri) {
    if (message.payload.bgm_entrance) return <BgmAudioPill title={message.payload.song_title ?? 'BGM'} uri={message.payload.uri} />;
    return <AudioMessagePlayer className={groupClassName} durationSeconds={message.payload.duration_seconds} from={message.from}
      messageKey={message.clientId} messageId={!auditPreview && typeof message.id === "number" && message.status !== "pending" ? message.id : undefined}
      deliveredTranscript={auditPreview ? undefined : message.payload.audio_transcript}
      previewTranscript={typeof message.id === "string" && message.id.startsWith("preview-")} uri={message.localPreviewUri ?? message.payload.uri}
      artist={voiceDecoration ? message.recordShop?.artist : undefined} decoration={voiceDecoration?.ornament} first={voiceDecoration?.first}
      referencePosition={voiceDecoration?.referencePosition} />;
  }

  if (message.kind === "file" && message.payload?.uri) {
    const resolvedUri = message.localPreviewUri ?? resolveStableResourceUri(message.payload.uri) ?? message.payload.uri;
    return (
      <a className={`message-file-card ${groupClassName}`.trim()} download={message.payload.file_name || true} href={resolvedUri} rel="noreferrer" target="_blank">
        <span className="message-file-icon"><ComposerSvgIcon kind="file" /></span>
        <span className="message-file-copy">
          <strong>{message.payload.file_name || i18n.t("media.file")}</strong>
          <small>{formatFileSize(message.payload.file_size)}</small>
        </span>
        <span className="message-file-open" aria-hidden="true">↗</span>
      </a>
    );
  }

  if (message.kind === "location" && Number.isFinite(message.payload?.latitude) && Number.isFinite(message.payload?.longitude)) {
    const latitude = Number(message.payload?.latitude);
    const longitude = Number(message.payload?.longitude);
    const address = message.payload?.address?.trim();
    const obscured = Boolean(message.payload?.obscured);
    const obscureRadius = message.payload?.obscure_radius_km ?? 50;
    return (
      <button
        className={`message-location-card ${groupClassName}`.trim()}
        disabled={obscured && message.status === "pending"}
        onClick={(event) => {
          event.stopPropagation();
          window.dispatchEvent(new CustomEvent("sermo:location-message", {
            detail: {
              location: { latitude, longitude, address },
              owner: {
                user_id: message.userId ?? 0,
                name: message.name,
                avatar_uri: message.avatarUri,
                is_permanent_vip: message.isPermanentVip,
                avatar_frame_style: message.avatarFrameStyle,
              } satisfies TinyUserDTO,
            },
          }));
        }}
        type="button"
      >
        <span className="message-location-mark" aria-hidden="true">
          <ComposerSvgIcon kind="location" />
        </span>
        <span className="message-location-copy">
          <strong title={address || undefined}>{address || (message.status === "pending" ? obscured ? i18n.t("location.generatingApproximate") : i18n.t("location.resolving") : obscured ? i18n.t("location.approximate") : i18n.t("location.shared"))}</strong>
          <small>
            {obscured
              ? i18n.t("location.withinKm", { distance: obscureRadius })
              : address
                ? i18n.t("location.viewOnMap")
                : `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`}
          </small>
        </span>
        <span className="message-location-open material-symbols-outlined" aria-hidden="true">chevron_right</span>
      </button>
    );
  }

  if (message.kind === "map_access") {
    const owner = message.payload?.owner;
    const access = message.payload?.access;
    const chatGrant = Boolean(message.payload?.chat_grant);
    const chatAccess = message.payload?.chat_access;
    const connected = chatGrant
      ? Boolean(chatAccess?.authorized_by_me)
      : Boolean(access?.can_view_theirs && access?.they_can_view_mine);
    return (
      <button
        className={`message-travel-map-card ${groupClassName}`.trim()}
        onClick={(event) => {
          event.stopPropagation();
          window.dispatchEvent(new CustomEvent("sermo:travel-map-message", {
            detail: { messageId: message.id, owner, access, chatGrant, chatAccess, from: message.from },
          }));
        }}
        type="button"
      >
        <span className="message-travel-map-art" aria-hidden="true">
          <ComposerSvgIcon kind="map" />
        </span>
        <span className="message-travel-map-copy">
          <strong>{message.payload?.text || i18n.t("travelMap.messageJoin")}</strong>
          <span>{connected ? i18n.t("travelMap.openMap") : i18n.t("travelMap.tapToAuthorize")}</span>
        </span>
        <span className="message-travel-map-arrow" aria-hidden="true">↗</span>
      </button>
    );
  }

  if (message.kind === 'voice_call' && message.payload?.call_id) {
    return <VoiceCallBubble call={message.payload as unknown as VoiceCallRecord} incoming={message.from==='other'}/>;
  }

  if (message.kind === "chronelle_invite" && typeof message.id === "number" && message.payload?.calendar_invitation) {
    return <ChronelleChatInviteCard messageId={message.id} invitation={message.payload.calendar_invitation} onJumpToMessage={onJumpToMessage}
      sender={message.userId ? { user_id: message.userId, name: message.name, avatar_uri: message.avatarUri, avatar_cache_key: message.avatarCacheKey } : undefined} />;
  }
  if (message.kind === "submission_invite") {
    const invitation = message.payload?.invitation;
    if (!invitation) {
      return <span className="submission-invite-card-unavailable">{i18n.t("submission.inviteUnavailable")}</span>;
    }
    return <CollaborationInvitationCard invitation={invitation} />;
  }

  if (message.kind === "statement") {
    return <StatementMessageCard statement={message.payload?.statement} />;
  }

  if (message.kind === "activity") {
    return <ActivityMessageCard activity={message.payload?.activity} activityKey={message.payload?.activity_key} className={groupClassName} title={message.payload?.title} roomCode={message.payload?.room_code} tableRoom={message.payload?.table_room_code ?? message.payload?.landlord_room_code} room={message.payload?.duel_room} />;
  }

  if (message.kind === "forward_bundle") {
    return <ForwardBundleCard groupClassName={groupClassName} message={message} />;
  }
  if(['profile','research_task','research_comment','research_reply'].includes(message.kind)&&message.payload)return <SharedReferenceMessage payload={message.payload}/>;

  const text = message.payload?.text ?? message.text;
  const prefix = !message.recordShop && groupClassName.split(" ").includes("group-start")
    ? <ExplorerAiExpression messageKey={message.clientId} bubbleStyle={bubbleStyle ?? message.chatBubbleStyle} />
    : null;
  if (!link) {
    return <LinkedMessageText mentions={message.mentions} text={text} prefix={prefix} />;
  }

  return (
    <div className={`message-text-stack has-link-preview ${groupClassName}`.trim()}>
      {link.showCaption ? (
        <span className={`message-bubble message-text-chip ${groupClassName}`.trim()}>
          <LinkedMessageText hiddenUrl={link.url} mentions={message.mentions} text={text} prefix={prefix} />
        </span>
      ) : null}
      <LinkPreviewCard messageId={message.id} preview={message.payload?.link_preview} url={link.url}
        bookSharer={!message.anonymous && !message.anonymousPersona ? {
          name: message.name, avatar_uri: message.avatarUri, avatar_cache_key: message.avatarCacheKey,
        } : undefined}
        sending={message.status === "pending"} onReplyMedia={link.onReplyMedia} />
    </div>
  );
}

function flashRenderSignature(payload?: ChatMessagePayloadDTO | null) {
  return [payload?.flash_available, payload?.flash_viewed, payload?.flash_sender, payload?.flash_expires_at,
    payload?.flash_viewed_count, payload?.flash_recipient_count, payload?.flash_thumbnail,
    payload?.flash_message_id, payload?.flash_position];
}

function groupRenderSignature(group: MessageGroup, enteringMessageIds: string[]) {
  const entering = group.messages.filter((message) => enteringMessageIds.includes(message.clientId)).map((message) => message.clientId);
  return JSON.stringify({
    key: group.key,
    anonymous: group.anonymous,
    anonymousPersona: group.anonymousPersona?.id,
    isPermanentVip: group.isPermanentVip,
    name: group.name,
    avatarUri: group.avatarUri,
    avatarCacheKey: group.avatarCacheKey,
    avatarFrameStyle: group.avatarFrameStyle,
    dividerLabel: group.dividerLabel,
    magicDivider: group.magicDivider,
    messages: group.messages.map((message) => ({
      clientId: message.clientId,
      kind: message.kind,
      chatBubbleStyle: message.chatBubbleStyle,
      status: message.status,
      text: message.text,
      recordShop: message.recordShop,
      uri: message.payload?.uri,
      thumbnailUri: message.payload?.thumbnail_uri,
      flash: message.kind === "flash_image" ? flashRenderSignature(message.payload)
        : message.kind === "forward_bundle" ? message.payload?.items?.filter(item => item.type === MESSAGE_TYPE_FLASH_IMAGE)
          .map(item => flashRenderSignature(item.payload)) : undefined,
      voiceCall: message.kind === 'voice_call' ? {
        state: message.payload?.state,
        reason: message.payload?.reason,
        duration: message.payload?.duration_seconds,
      } : null,
      linkPreview: message.payload?.link_preview
        ? {
            status: message.payload.link_preview.status,
            url: message.payload.link_preview.url,
            title: message.payload.link_preview.title,
            imageUrl: message.payload.link_preview.image_url,
          }
        : null,
      audioTranscript: message.payload?.audio_transcript?.text,
      request: message.payload?.calendar_invitation ?? message.payload?.invitation ?? (
        isWeatherCityRequest(message)
          ? [message.payload?.weather_city_status, message.payload?.weather_city_recipient_id, message.payload?.weather_city_name]
          : undefined
      ),
      replyTo: message.replyTo
        ? {
            messageId: message.replyTo.message_id,
            content: message.replyTo.content,
            deleted: message.replyTo.is_deleted,
          }
        : null,
      submissionVisible: message.submissionVisible,
      submissionRound: message.submissionRound,
    })),
    submissionCurrent: group.submissionCurrent,
    submissionCurrentStart: group.submissionCurrentStart,
    submissionCurrentEnd: group.submissionCurrentEnd,
    entering,
  });
}

function useMessageActionGesture(onOpen?: (anchor: HTMLElement, pointerX?: number) => void, keyboard = false, onSelect?: () => void) {
  const press = useRef<{timer: number; x: number; y: number}>();
  const suppressClick = useRef(false);
  const cancelPress = () => {
    if (press.current) window.clearTimeout(press.current.timer);
    press.current = undefined;
  };
  useEffect(() => cancelPress, []);
  return {
    onPointerDown: onOpen ? (event: ReactPointerEvent<HTMLDivElement>) => {
      if (!event.currentTarget.contains(event.target as Node) || event.pointerType === "mouse" && event.button !== 0) return;
      cancelPress();
      suppressClick.current = false;
      const anchor = event.currentTarget;
      const timer = window.setTimeout(() => {
        press.current = undefined;
        suppressClick.current = true;
        onOpen(anchor);
      }, 380);
      press.current = {timer, x: event.clientX, y: event.clientY};
    } : undefined,
    onPointerMove: (event: ReactPointerEvent<HTMLDivElement>) => {
      const start = press.current;
      if (start && (Math.abs(event.clientX - start.x) > 8 || Math.abs(event.clientY - start.y) > 8)) cancelPress();
    },
    onPointerUp: cancelPress,
    onPointerCancel: cancelPress,
    onPointerLeave: cancelPress,
    onContextMenu: onOpen ? (event: React.MouseEvent<HTMLDivElement>) => {
      if (!event.currentTarget.contains(event.target as Node)) return;
      event.preventDefault();
      cancelPress();
      onOpen(event.currentTarget, event.clientX);
    } : undefined,
    onClickCapture: (event: React.MouseEvent<HTMLDivElement>) => {
      if (!event.currentTarget.contains(event.target as Node) || !onSelect && !suppressClick.current) return;
      suppressClick.current = false;
      event.preventDefault();
      event.stopPropagation();
      onSelect?.();
    },
    onKeyDown: onOpen && keyboard ? (event: React.KeyboardEvent<HTMLDivElement>) => {
      if (!event.currentTarget.contains(event.target as Node)) return;
      if (event.key === "ContextMenu" || (event.key === "F10" && event.shiftKey) ||
        (event.key === "Enter" && event.target === event.currentTarget)) {
        event.preventDefault();
        onOpen(event.currentTarget);
      }
    } : undefined,
  };
}

const MessageBubbleRow = memo(function MessageBubbleRow({
  auditPreview,
  author,
  bubbleStyle,
  from,
  isFirstInRun,
  referenceArtist,
  referenceAlbum,
  referencePosition,
  isEntering,
  isFirst,
  isLast,
  message,
  onOpenImage,
  onOpenVideo,
  onOpenActions,
  onReplyMedia,
  onJumpToMessage,
  weatherRequest,
  onRetry,
  onToggleSelection,
  selected,
  selectionMode,
  messageTitle,
}: MessageBubbleRowProps) {
  const cityRequest = isWeatherCityRequest(message);
  const requestCard = cityRequest || message.kind === "submission_invite"
    || (message.kind === "chronelle_invite" && !message.payload?.calendar_invitation?.response_to);
  const showRetry = from === "self" && message.status === "failed" && ["text", "audio", "image"].includes(message.kind);
  const link = messageLinkPresentation(message);
  const separateCaption = Boolean(referencePosition && link?.separateCaption);
  const isLinkCard = Boolean(link && !separateCaption);
  const artist = message.recordShop?.artist;
  const nativeReferencePosition = referenceArtist && !usesFeltBubble(message, link) ? referencePosition : undefined;
  const themedReferencePosition = nativeReferencePosition ? undefined : referencePosition;
  const recordShopArtist = message.kind === "text" && !link
    ? message.recordShop?.artist : undefined;
  const singerVoice = Boolean(message.recordShop && message.kind === "audio" && message.payload?.uri && !message.payload.bgm_entrance);
  const singerDecoration = message.recordShop && !isRecordShopReferenceArtist(artist) && (isFirstInRun || message.recordShop.album) ? (
    <RecordShopDecorationView
      decoration={isFirstInRun ? { ...message.recordShop, album: undefined } : message.recordShop}
      interactive={!selectionMode}
    />
  ) : null;
  const hasOuterReferencePlate = themedReferencePosition && (!singerVoice || Boolean(message.replyTo));
  const ornamentInBubble = recordShopArtist || (singerVoice && isFirstInRun && message.replyTo);
  const canOpenActions = !message.scheduledPreview && (auditPreview || message.kind !== "submission_invite")
    && (message.status === "sent" || (message.kind === "image" && Boolean(message.payload?.uri)));
  const keyboardActions = auditPreview || (requestCard && canOpenActions && !selectionMode);
  const actionGesture = useMessageActionGesture(
    canOpenActions && !selectionMode ? (anchor, pointerX) => onOpenActions(message, anchor, pointerX) : undefined,
    keyboardActions,
    selectionMode ? () => onToggleSelection(message) : undefined,
  );

  const groupClassName = [
    from === "self" ? "self" : "other",
    isFirst && !separateCaption ? "group-start" : "",
    isLast ? "group-end" : "",
    message.status !== "sent" ? `is-${message.status}` : "",
  ]
    .filter(Boolean)
    .join(" ");

  const messageActions = {
    title: messageTitle,
    tabIndex: keyboardActions && canOpenActions ? 0 : undefined,
    "aria-keyshortcuts": keyboardActions && canOpenActions ? "Shift+F10" : undefined,
    ...actionGesture,
  };
  const content = cityRequest ? <WeatherCityRequestCard message={message}
    canRespond={Boolean(!auditPreview && !selectionMode && weatherRequest?.canRespond)}
    onChoose={weatherRequest?.onChoose} onDecline={weatherRequest?.onDecline} />
    : renderMessageContent(message, onOpenImage, onOpenVideo, groupClassName, () => void onRetry(message), bubbleStyle,
    singerVoice ? { ornament: ornamentInBubble ? null : singerDecoration, first: isFirstInRun,
      referencePosition: hasOuterReferencePlate ? undefined : themedReferencePosition } : undefined, auditPreview,
    link ? {
      url: link.url,
      showCaption: link.hasCaption && !separateCaption,
      onReplyMedia: onReplyMedia && typeof message.id === "number" && message.status === "sent" ? () => onReplyMedia(message) : undefined,
    } : undefined, onJumpToMessage);

  return (
    <div
      className={`message-bubble-wrap ${from} ${message.status !== "sent" ? `is-${message.status}` : "is-sent"} ${isEntering ? "is-entering" : ""}${selectionMode ? " is-selection-mode" : ""}${selected ? " is-selected" : ""}${author ? " has-record-shop-author" : ""}${referencePosition ? ` reference-bubble-message is-reference-bubble-${referencePosition}` : ""}${requestCard ? " has-chat-request-card" : ""}`}
      onClick={selectionMode ? (event) => {
        event.preventDefault();
        event.stopPropagation();
        onToggleSelection(message);
      } : undefined}
    >
      {author ? <div className="record-shop-author">{author}</div> : null}
      {selectionMode ? <span className="message-selection-check" aria-hidden="true" /> : null}
      <div className={`message-bubble-shell ${from}${isFirst ? " group-start" : ""}${message.kind === "sticker" ? " is-sticker" : ""}${separateCaption ? " reference-bubble-link-pair" : ""}`} data-record-shop-artist={nativeReferencePosition ? undefined : artist}>
        {referenceArtist && referencePosition === "first" && <RecordShopFeltHolder artist={referenceArtist} album={referenceAlbum} interactive={!selectionMode} />}
        {!ornamentInBubble && !singerVoice ? singerDecoration : null}
        {showRetry ? (
          <button aria-label={i18n.t(message.kind === "text" ? "chat.editFailedText" : "message.retrySend")} className="message-retry-icon" onClick={() => void onRetry(message)} type="button">
            <span className="material-symbols-outlined">{message.kind === "text" ? "edit" : "refresh"}</span>
          </button>
        ) : null}
        <div
          data-message-id={typeof message.id === "number" ? message.id : undefined}
          data-reference-bubble-position={nativeReferencePosition}
          {...messageActions}
          className={[
            "message-bubble",
            from === "self" ? "self" : "other",
            isMediaMessageKind(message.kind) || message.kind === "location" || message.kind === "flash_image" ? "is-media" : "",
            message.kind === "audio" ? "is-audio" : "",
            message.kind === 'voice_call' ? 'is-voice-call' : '',
            message.kind === "location" ? "is-location" : "",
            message.kind === "chronelle_invite" ? "is-chronelle-invite" : "",
            requestCard ? "is-chat-request" : "",
            message.kind === "map_access" ? "is-travel-map" : "",
            message.kind === "statement" ? "is-statement" : "",
            message.kind === "activity" ? "is-activity" : "",
            message.kind === "forward_bundle" ? "is-forward-bundle" : "",
            message.kind === "sticker" ? "is-sticker" : "",
            isLinkCard ? "is-link-preview" : "",
            message.status !== "sent" ? `is-${message.status}` : "",
            isFirst ? "group-start" : "",
            isLast && !separateCaption ? "group-end" : "",
            canOpenActions ? "message-bubble-actionable" : "",
            message.replyTo ? "has-reply" : "",
            recordShopArtist && !referencePosition ? "record-shop-text-bubble" : "",
            singerVoice ? "record-shop-voice-bubble" : "",
            hasOuterReferencePlate ? "reference-bubble-surface" : "",
          ]
            .filter(Boolean)
            .join(" ")}
        >
          {ornamentInBubble ? singerDecoration : null}
          {artist && !nativeReferencePosition && (recordShopArtist || hasOuterReferencePlate) ? <RecordShopBubbleArt
            key={artist} artist={artist} animateOnView={!isFirstInRun}
            referencePosition={hasOuterReferencePlate ? themedReferencePosition : undefined} /> : null}
          {message.replyTo ? (
            <button
              className="message-reply-preview"
              disabled={message.replyTo.is_deleted}
              onClick={(event) => {
                event.stopPropagation();
                window.dispatchEvent(new CustomEvent("sermo:reveal-message", { detail: { messageId: message.replyTo?.message_id } }));
              }}
              type="button"
            >
              <strong>{message.replyTo.is_deleted ? i18n.t("message.original") : quotedAuthor(message.replyTo.user)}</strong>
              <QuoteText reply={message.replyTo} />
            </button>
          ) : null}
          {separateCaption ? <LinkedMessageText hiddenUrl={link?.url} mentions={message.mentions} text={message.payload?.text ?? message.text} /> : content}
          {message.status === "pending" ? <span aria-hidden="true" className="message-send-state-overlay" /> : null}
          {!requestCard && !message.recordShop && isFirstInRun ? <NikoBubbleRunner /> : null}
          {!requestCard && !message.recordShop && isFirstInRun ? <BaxianCharacterRunner style={message.chatBubbleStyle} /> : null}
          {!requestCard && !message.recordShop ? <BaxianBubbleTransition animate={!isLast} style={message.chatBubbleStyle} /> : null}
          {!requestCard && !message.recordShop && isLast ? <FufuBubbleRunner /> : null}
        </div>
        {separateCaption ? (
          <div
            {...messageActions}
            className={`message-bubble ${groupClassName} is-link-preview${canOpenActions ? " message-bubble-actionable" : ""}`}
            data-reference-bubble-position="linked"
          >
            {content}
          </div>
        ) : null}
      </div>
    </div>
  );
});

function AuditStandaloneMessage({message, onOpenActions, children}: {
  message: ChatMessage;
  onOpenActions: MessageGroupBlockProps["onOpenActions"];
  children: ReactNode;
}) {
  const actionGesture = useMessageActionGesture((anchor, pointerX) => onOpenActions(message, anchor, pointerX), true);
  return <div tabIndex={0} aria-keyshortcuts="Shift+F10" className="platform-audit-standalone-message" {...actionGesture}>{children}</div>;
}

function MessageAvatarMentionTarget({ children, name, onMention, onOpenProfile }: { children: ReactNode; name: string; onMention?: () => void; onOpenProfile?: () => void }) {
  const timerRef = useRef<number | null>(null);
  const pointerStartRef = useRef<{ x: number; y: number } | null>(null);
  const suppressClickRef = useRef(false);

  const clearLongPress = () => {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = null;
    pointerStartRef.current = null;
  };

  useEffect(() => clearLongPress, []);

  const handlePointerDown = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (!onMention) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    clearLongPress();
    suppressClickRef.current = false;
    pointerStartRef.current = { x: event.clientX, y: event.clientY };
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      pointerStartRef.current = null;
      suppressClickRef.current = true;
      if ("vibrate" in navigator) navigator.vibrate(8);
      onMention();
    }, 420);
  };

  return (
    <button
      aria-label={i18n.t("chat.mentionUser", { name })}
      className="message-avatar-mention-trigger"
      onClick={(event) => {
        if (suppressClickRef.current) {
          suppressClickRef.current = false;
          event.preventDefault();
          event.stopPropagation();
          return;
        }
        onOpenProfile?.();
      }}
      onContextMenu={(event) => {
        if (!onMention) return;
        event.preventDefault();
        onMention();
      }}
      onPointerCancel={clearLongPress}
      onPointerDown={onMention ? handlePointerDown : undefined}
      onPointerLeave={clearLongPress}
      onPointerMove={(event) => {
        const start = pointerStartRef.current;
        if (!start) return;
        if (Math.abs(event.clientX - start.x) > 8 || Math.abs(event.clientY - start.y) > 8) clearLongPress();
      }}
      onPointerUp={clearLongPress}
      type="button"
    >
      {children}
    </button>
  );
}

function MessageGroupDivider({ group }: { group: MessageGroup }) {
  return group.dividerLabel ? <div className="day-divider">
    {group.magicDivider ? <ChatDateMagicMark label={group.dividerLabel} /> : group.dividerLabel}
  </div> : null;
}

const MessageGroupBlock = memo(function MessageGroupBlock({
  auditPreview,
  enteringMessageIds,
  group,
  onOpenImage,
  onOpenVideo,
  onOpenActions,
  onReplyMedia,
  onOpenOfficialNotice,
  onMentionAuthor,
  onOpenAuthorProfile,
  onOpenSelfProfile,
  onRevealSystemMessage,
  onOpenWeatherRequest,
  onDeclineWeatherRequest,
  onRetry,
  onToggleGroupSelection,
  onToggleSelection,
  selectedClientIds,
  selectionMode,
  showAuthor,
  showSelfAuthor = false,
  showSelfAvatar = false,
  liveAvatarFrame = false,
  selfAvatarFrame,
  selfAvatarName,
  selfAvatarUri,
  selfIsPermanentVip,
  messageTitle,
  systemContext,
}: MessageGroupBlockProps) {
  const systemMessage = group.messages.length === 1 && group.messages[0].kind === "system" ? group.messages[0] : null;
  if (systemMessage) {
    const systemText = <SystemMessageText
      message={systemMessage}
      context={systemContext}
      onOpenUser={onOpenAuthorProfile && ((userId) => {
        if (userId === systemContext?.viewerId && onOpenSelfProfile) onOpenSelfProfile();
        else onOpenAuthorProfile(userId);
      })}
      onJumpToMessage={onRevealSystemMessage}
    />;
    const messageId = typeof systemMessage.id === "number" ? systemMessage.id : undefined;
    const isBgmEntrance = systemMessage.payload?.bgm_entrance || systemMessage.payload?.event === "bgm_entrance";
    const row = (
      <div className="message-system-row" data-message-id={messageId}>
        {isBgmEntrance ? (
          <span className="bgm-entrance-message">
            {systemText}
            {systemMessage.payload?.uri ? <BgmAudioPill compact title={systemMessage.payload.song_title ?? "BGM"} uri={systemMessage.payload.uri} /> : null}
          </span>
        ) : systemText}
      </div>
    );
    return (
      <div>
        <MessageGroupDivider group={group} />
        {auditPreview ? <AuditStandaloneMessage message={systemMessage} onOpenActions={onOpenActions}>{row}</AuditStandaloneMessage> : row}
      </div>
    );
  }
  const officialNotice = group.messages.length === 1 && group.messages[0].kind === "official_notice" ? group.messages[0] : null;
  if (officialNotice) {
    const showActor = /^(submission_|square_|operator_)/.test(officialNotice.payload?.event ?? "") && Boolean(officialNotice.payload?.actor_name);
    const submissionChatId = Number(officialNotice.payload?.submission_chat_id);
    const canOpenSubmission = Boolean(onOpenOfficialNotice && Number.isInteger(submissionChatId) && submissionChatId > 0);
    const noticeContent = (
      <>
        <header><span className="material-symbols-outlined" aria-hidden="true">verified</span><strong>{i18n.t("message.officialNotice.badge")}</strong></header>
        <p>{officialNotice.text || i18n.t("message.officialNotice.placeholder")}</p>
        {showActor || canOpenSubmission ? (
          <footer>
            {showActor ? <span>{i18n.t("message.officialNotice.byActor", { name: officialNotice.payload?.actor_name ?? "" })}</span> : <span />}
            {canOpenSubmission ? (
              <span className="message-official-notice-jump">
                {i18n.t("message.officialNotice.openSubmission")}
                <span className="material-symbols-outlined" aria-hidden="true">arrow_forward</span>
              </span>
            ) : null}
          </footer>
        ) : null}
      </>
    );
    const plainNotice = (
      <article className="message-official-notice" data-message-id={typeof officialNotice.id === "number" ? officialNotice.id : undefined}>
        {noticeContent}
      </article>
    );
    return (
      <div>
        <MessageGroupDivider group={group} />
        {canOpenSubmission ? (
          <button
            aria-label={i18n.t("message.officialNotice.openSubmission")}
            className="message-official-notice is-actionable"
            data-message-id={typeof officialNotice.id === "number" ? officialNotice.id : undefined}
            onClick={() => onOpenOfficialNotice?.(officialNotice)}
            type="button"
          >
            {noticeContent}
          </button>
        ) : auditPreview ? <AuditStandaloneMessage message={officialNotice} onOpenActions={onOpenActions}>{plainNotice}</AuditStandaloneMessage> : plainNotice}
      </div>
    );
  }
  const runs = messageBubbleRuns(group.messages);
  const showGroupAvatar = group.from === "other" || showSelfAvatar || selectionMode;
  const groupAvatar = showGroupAvatar && group.anonymous ? (
    <span className="avatar message-avatar message-anonymous-avatar" aria-hidden="true">
      <span className="material-symbols-outlined">person</span>
    </span>
  ) : showGroupAvatar ? (
    <UserAvatar
      className="avatar message-avatar"
      userId={group.messages[0]?.userId}
      frame={liveAvatarFrame ? undefined : group.from === "self" ? selfAvatarFrame : group.avatarFrameStyle}
      name={group.from === "self" ? selfAvatarName ?? "" : group.name}
      uri={group.from === "self" ? selfAvatarUri : group.avatarUri}
      cacheKey={group.from === "self" ? undefined : group.avatarCacheKey}
    />
  ) : null;
  const selectableGroupMessages = group.messages.filter((message) => !["system", "official_notice", "submission_invite"].includes(message.kind));
  const groupSelected = selectableGroupMessages.length > 0 && selectableGroupMessages.every((message) => selectedClientIds.includes(message.clientId));
  const showGroupAuthor = group.anonymous || (group.from === "other" && showAuthor) || (group.from === "self" && showSelfAuthor);
  const authorName = group.anonymous && group.userId === 0
    ? i18n.t("square.anonymousUser")
    : group.from === "self" ? selfAvatarName ?? group.name : group.name;
  const firstRow = runs[0]?.rows[0];
  const portraitBesideAuthor = firstRow?.kind === "message" && !isRecordShopReferenceArtist(firstRow.message.recordShop?.artist)
    && Boolean(safeActivityImage(firstRow.message.recordShop?.portrait));
  const author = showGroupAuthor ? (
    <div className="message-author-name" title={portraitBesideAuthor ? authorName : undefined}>
      {group.anonymousPersona ? <AnonymousPersonaBadge persona={group.anonymousPersona} /> : authorName}
    </div>
  ) : null;

  return (
    <div className={group.submissionCurrent
      ? `submission-round-curtain${group.submissionCurrentStart ? " is-start" : ""}${group.submissionCurrentEnd ? " is-end" : ""}`
      : undefined}
    >
      {group.submissionCurrentStart ? (
        <header className="submission-round-curtain-head">
          <span><i aria-hidden="true" />{i18n.t("submission.currentRoundPrivate")}</span>
          <small>{i18n.t("submission.currentRoundPrivateHint")}</small>
        </header>
      ) : null}
      <MessageGroupDivider group={group} />
      <div className={`message-sender-group ${group.from}${selectionMode ? " is-selection-mode" : ""}${group.anonymousPersona ? " has-anonymous-persona" : ""}`}
        style={group.anonymousPersona ? anonymousPersonaStyle(group.anonymousPersona) : undefined}>
        {selectionMode && groupAvatar ? (
          <button
            aria-label={i18n.t("message.selectMergedGroup", { name: group.from === "self" && !group.anonymous ? selfAvatarName ?? group.name : group.name })}
            aria-pressed={groupSelected}
            className="message-avatar-selection-trigger"
            onClick={() => onToggleGroupSelection(selectableGroupMessages)}
            type="button"
          >
            {groupAvatar}
          </button>
        ) : !group.anonymous && group.from === "self" && groupAvatar && onOpenSelfProfile ? (
          <button className="message-avatar-selection-trigger" aria-label={i18n.t("profile.myCard")} onClick={onOpenSelfProfile} type="button">{groupAvatar}</button>
        ) : !group.anonymous && group.from === "other" && groupAvatar && typeof group.userId === "number" && (onMentionAuthor || onOpenAuthorProfile) ? (
          <MessageAvatarMentionTarget
            name={group.name}
            onMention={onMentionAuthor ? () => onMentionAuthor(group.userId!) : undefined}
            onOpenProfile={onOpenAuthorProfile ? () => onOpenAuthorProfile(group.userId!) : undefined}
          >
            {groupAvatar}
          </MessageAvatarMentionTarget>
        ) : groupAvatar}
        <div className="message-bubbles">
          {portraitBesideAuthor ? null : author}
          {runs.map(({ style, artist, rows, album }) => {
            const referenceArtist = isRecordShopReferenceArtist(artist) ? artist : undefined;
            const runMessages = referenceArtist ? rows.flatMap(row => row.kind === "gallery" ? row.messages : [row.message]) : [];
            return (
              <div
                key={group.messages[rows[0].index].clientId}
                className={`message-group message-bubble-run ${group.from} bubble-style-${style}${referenceArtist ? ` reference-bubble-chain${group.from === "self" ? " is-reference-bubble-self" : ""}` : ""}`}
                data-record-reference-artist={referenceArtist}
              >
                {referenceArtist && <ReferenceBubbleLinks
                  revision={runMessages.map(message => messageLinkPresentation(message)?.separateCaption ? `${message.clientId}:caption` : message.clientId).join("|")}
                  animated={runMessages.some(message => enteringMessageIds.includes(message.clientId))} />}
                {rows.map((row, index) => {
                  const referencePosition = referenceArtist ? index === 0 ? "first" : "linked" : undefined;
                  const cityMessage = row.kind === "message" && isWeatherCityRequest(row.message) ? row.message : undefined;
                  const requestId = cityMessage && typeof cityMessage.id === "number" ? cityMessage.id : null;
                  return row.kind === "gallery" ? (
                    <MessageImageGallery
                      key={`gallery:${row.messages[0].clientId}`}
                      auditPreview={auditPreview}
                      referenceArtist={referenceArtist}
                      referenceAlbum={index === 0 ? album : undefined}
                      referencePosition={referencePosition}
                      from={group.from}
                      isEntering={row.messages.some(message => enteringMessageIds.includes(message.clientId))}
                      isFirst={row.index === 0}
                      isLast={row.index + row.messages.length === group.messages.length}
                      messages={row.messages}
                      onOpenImage={onOpenImage}
                      onOpenActions={onOpenActions}
                      onRetry={onRetry}
                      onToggleSelection={onToggleSelection}
                      selectedClientIds={selectedClientIds}
                      selectionMode={selectionMode}
                    />
                  ) : (
                    <MessageBubbleRow
                      key={row.message.clientId}
                      auditPreview={auditPreview}
                      author={portraitBesideAuthor && row.index === 0 ? author : null}
                      bubbleStyle={style}
                      referenceArtist={referenceArtist}
                      referenceAlbum={index === 0 ? album : undefined}
                      referencePosition={referencePosition}
                      from={group.from}
                      isEntering={enteringMessageIds.includes(row.message.clientId)}
                      isFirstInRun={index === 0}
                      isFirst={row.index === 0}
                      isLast={row.index === group.messages.length - 1}
                      message={row.message}
                      messageTitle={messageTitle?.(row.message)}
                      onOpenImage={onOpenImage}
                      onOpenVideo={onOpenVideo}
                      onOpenActions={onOpenActions}
                      onReplyMedia={onReplyMedia}
                      onJumpToMessage={onRevealSystemMessage}
                      onRetry={onRetry}
                      onToggleSelection={onToggleSelection}
                      selected={selectedClientIds.includes(row.message.clientId)}
                      selectionMode={selectionMode}
                      weatherRequest={cityMessage && requestId !== null ? {
                        canRespond: typeof systemContext?.viewerId === "number" && cityMessage.payload?.weather_city_recipient_id === systemContext.viewerId,
                        onChoose: onOpenWeatherRequest && (() => onOpenWeatherRequest(requestId)),
                        onDecline: onDeclineWeatherRequest && (() => onDeclineWeatherRequest(requestId)),
                      } : undefined}
                    />
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}, (prev, next) => (
  prev.showAuthor === next.showAuthor
  && prev.showSelfAuthor === next.showSelfAuthor
  && prev.showSelfAvatar === next.showSelfAvatar
  && prev.liveAvatarFrame === next.liveAvatarFrame
  && prev.onOpenSelfProfile === next.onOpenSelfProfile
  && prev.selfAvatarFrame === next.selfAvatarFrame
  && prev.selfAvatarName === next.selfAvatarName
  && prev.selfAvatarUri === next.selfAvatarUri
  && prev.selfIsPermanentVip === next.selfIsPermanentVip
  && prev.messageTitle === next.messageTitle
  && prev.onReplyMedia === next.onReplyMedia
  && prev.systemContext?.viewerId === next.systemContext?.viewerId
  && prev.selectionMode === next.selectionMode
  && prev.selectedClientIds.join("|") === next.selectedClientIds.join("|")
  && groupRenderSignature(prev.group, prev.enteringMessageIds) === groupRenderSignature(next.group, next.enteringMessageIds)
));

interface MessageGroup {
  key: string;
  userId?: number;
  from: "self" | "other";
  name: string;
  anonymous?: boolean;
  anonymousPersona?: ChatMessage["anonymousPersona"];
  avatarUri?: string;
  avatarCacheKey?: string;
  isPermanentVip?: boolean;
  avatarFrameStyle?: ChatMessage["avatarFrameStyle"];
  dividerLabel?: string;
  magicDivider?: boolean;
  submissionCurrent?: boolean;
  submissionCurrentStart?: boolean;
  submissionCurrentEnd?: boolean;
  messages: ChatMessage[];
}

function buildMessageGroups(sourceMessages: ChatMessage[], separateMessages = false, dateMagic?: ChatDateMagicWindow | null): MessageGroup[] {
  const messages = mergeBgmEntranceMessages(sourceMessages);
  const groups: MessageGroup[] = [];
  messages.forEach((message, index) => {
    const previous = messages[index - 1];
    const startsMagicDate = isMagicChatTimestamp(dateMagic, message.createdAt)
      && (!previous || !isMagicChatTimestamp(dateMagic, previous.createdAt));
    const showDivider = startsMagicDate || shouldShowThreadDivider(message, previous);
    const magicLabel = showDivider ? magicChatTimestampLabel(dateMagic, message.createdAt, getActiveLocale()) : undefined;
    const dividerLabel = showDivider ? magicLabel ?? formatThreadDivider(message.createdAt) : undefined;
    const lastGroup = groups[groups.length - 1];
    if (
      !separateMessages
      && previous
      && lastGroup
      && !dividerLabel
      && shouldGroupMessages(message, previous)
    ) {
      lastGroup.messages.push(message);
      return;
    }
    groups.push({
      key: message.clientId,
      userId: message.userId,
      from: message.from,
      name: message.name,
      anonymous: message.anonymous,
      anonymousPersona: message.anonymousPersona,
      avatarUri: message.avatarUri,
      avatarCacheKey: message.avatarCacheKey,
      isPermanentVip: message.isPermanentVip,
      avatarFrameStyle: message.avatarFrameStyle,
      dividerLabel,
      magicDivider: Boolean(magicLabel),
      messages: [message],
    });
  });
  groups.forEach((group, index) => {
    const isCurrent = group.messages.every((message) => message.submissionVisible === false);
    if (!isCurrent) return;
    group.submissionCurrent = true;
    group.submissionCurrentStart = !groups[index - 1]?.messages.every((message) => message.submissionVisible === false);
    group.submissionCurrentEnd = !groups[index + 1]?.messages.every((message) => message.submissionVisible === false);
  });
  return groups;
}

function estimateMessageRowHeight(message: ChatMessage) {
  const replyHeight = message.replyTo ? 44 : 0;
  if (referenceBubbleArtist(message) && message.kind === "text" && !extractFirstMessageUrl(message.payload?.text ?? message.text)) {
    const text = message.payload?.text ?? message.text ?? "";
    const extraLines = Math.max(0, Math.ceil(Array.from(text).length / 16) - 1);
    return 80 + extraLines * 23 + replyHeight;
  }
  if (isWeatherCityRequest(message)) return message.from === "other" && message.payload?.weather_city_status === "pending" ? 136 : 83;
  if (message.kind === "system") return 34;
  if (message.kind === "official_notice") return 92;
  if (message.kind === "submission_invite") return 196;
  if (message.kind === "chronelle_invite") return 96;
  if (message.kind === "flash_image") return 148 + replyHeight;
  if (message.kind === "image") {
    const width = Number(message.payload?.pixel_width || message.payload?.image_metadata?.pixel_width || 0);
    const height = Number(message.payload?.pixel_height || message.payload?.image_metadata?.pixel_height || 0);
    const ratio = width > 0 && height > 0 ? height / width : 0.78;
    return Math.max(112, Math.min(310, Math.round(252 * ratio))) + replyHeight;
  }
  if (message.kind === "video") {
    const width = Number(message.payload?.pixel_width || message.payload?.video_metadata?.pixel_width || 0);
    const height = Number(message.payload?.pixel_height || message.payload?.video_metadata?.pixel_height || 0);
    const ratio = width > 0 && height > 0 ? height / width : 9 / 16;
    return Math.max(132, Math.min(310, Math.round(260 * ratio))) + replyHeight;
  }
  if (message.kind === "sticker") return 172;
  if (message.kind === "audio") return 76 + replyHeight;
  if (message.kind === "file") return 88 + replyHeight;
  if (message.kind === "location" || message.kind === "map_access") return 112 + replyHeight;
  if (message.kind === "statement") return 214 + replyHeight;
  if (message.kind === "activity") return 148 + replyHeight;
  if (message.kind === "forward_bundle") return 132 + replyHeight;
  if(['profile','research_task','research_comment','research_reply'].includes(message.kind))return 132 + replyHeight;

  const text = message.payload?.text ?? message.text ?? "";
  const hasLink = Boolean(extractFirstMessageUrl(text));
  const estimatedLines = Math.max(1, Math.ceil(Array.from(text).length / 18));
  return Math.min(180, 22 + estimatedLines * 23) + (hasLink ? 104 : 0) + replyHeight;
}

function estimateMessageGroupHeight(group: MessageGroup) {
  let height = group.dividerLabel ? 52 : 0;
  if (group.submissionCurrentStart) height += 47;
  if (group.submissionCurrentEnd) height += 14;
  if (group.from === "other") height += 18;
  for (const { artist, rows } of messageBubbleRuns(group.messages)) {
    for (const [index, row] of rows.entries()) {
      const gallery = row.kind === "gallery";
      const message = gallery ? row.messages[0] : row.message;
      if (isRecordShopReferenceArtist(artist)) height += index > 0 ? 5 : 53;
      if (gallery) {
        const count = row.messages.length;
        height += Math.ceil(Math.min(count, 18) / (count === 2 || count === 4 ? 2 : 3)) * 118 + 3;
      } else {
        height += estimateMessageRowHeight(message) + 3;
      }
    }
  }
  return Math.max(38, height + 16);
}

interface MessageBubbleRowProps {
  auditPreview?: boolean;
  author?: ReactNode;
  messageTitle?: string;
  bubbleStyle?: ChatBubbleStyle;
  from: "self" | "other";
  referenceArtist?: RecordShopReferenceArtist;
  referenceAlbum?: NonNullable<ChatMessage["recordShop"]>["album"];
  referencePosition?: ReferenceBubblePosition;
  isFirstInRun: boolean;
  isEntering: boolean;
  isFirst: boolean;
  isLast: boolean;
  message: ChatMessage;
  onOpenImage: (uris: string[], index: number, metadata?: Array<ImageMetadataDTO | null>, messageIds?: Array<number | null>) => void;
  onOpenVideo: (uri: string, metadata: VideoMetadataDTO | null, messageId: number | null) => void;
  onOpenActions: (message: ChatMessage, element: HTMLElement, pointerX?: number) => void;
  onReplyMedia?: (message: ChatMessage) => void;
  onJumpToMessage?: (messageId: number) => void;
  weatherRequest?: {
    canRespond: boolean;
    onChoose?: () => void;
    onDecline?: () => Promise<void>;
  };
  onRetry: (message: ChatMessage) => void;
  onToggleSelection: (message: ChatMessage) => void;
  selected: boolean;
  selectionMode: boolean;
}

interface MessageGroupBlockProps {
  auditPreview?: boolean;
  systemContext?:SystemMessageContext;
  enteringMessageIds: string[];
  group: MessageGroup;
  onOpenImage: (uris: string[], index: number, metadata?: Array<ImageMetadataDTO | null>, messageIds?: Array<number | null>) => void;
  onOpenVideo: (uri: string, metadata: VideoMetadataDTO | null, messageId: number | null) => void;
  onOpenActions: (message: ChatMessage, element: HTMLElement, pointerX?: number) => void;
  onReplyMedia?: (message: ChatMessage) => void;
  onOpenOfficialNotice?: (message: ChatMessage) => void;
  onMentionAuthor?: (userId: number) => void;
  onOpenAuthorProfile?: (userId: number) => void;
  onOpenSelfProfile?: () => void;
  onRevealSystemMessage?: (messageId: number) => void;
  onOpenWeatherRequest?: (messageId: number) => void;
  onDeclineWeatherRequest?: (messageId: number) => Promise<void>;
  onRetry: (message: ChatMessage) => void;
  onToggleGroupSelection: (messages: ChatMessage[]) => void;
  onToggleSelection: (message: ChatMessage) => void;
  selectedClientIds: string[];
  selectionMode: boolean;
  showAuthor: boolean;
  showSelfAuthor?: boolean;
  showSelfAvatar?: boolean;
  liveAvatarFrame?: boolean;
  selfAvatarFrame?: ChatMessage["avatarFrameStyle"];
  selfAvatarName?: string;
  selfAvatarUri?: string;
  selfIsPermanentVip?: boolean;
  messageTitle?: (message: ChatMessage) => string | undefined;
}

interface MessageMenuState {
  message: ChatMessage;
  selection?: MessageExcerpt & { root: HTMLElement; adjusted: boolean; dragging: boolean; revision: number };
  anchorX: number;
  anchorY: number;
  placement: "top" | "bottom";
  confirmDelete: boolean;
  expanded: boolean;
  origin: "chat" | "pinned";
}

type MessageSelectionAction = "copy" | "save" | "recall";

interface MessageSelectionActionPrompt {
  action: MessageSelectionAction;
  eligibleClientIds: string[];
  total: number;
}

interface ImagePreviewState {
  chatId?: number;
  fromPinned?: boolean;
  index: number;
  uris: string[];
  metadata: Array<ImageMetadataDTO | null>;
  messageIds: Array<number | null>;
  mixedMedia?: ChatPreviewImage[];
}

interface VideoPreviewState {
  uri: string;
  metadata: VideoMetadataDTO | null;
  messageId: number | null;
  chatId?: number;
  fromPinned?: boolean;
}

function formatImageFileSize(fileSize?: number | null) {
  if (fileSize == null) return "";
  if (fileSize >= 1024 * 1024) return `${(fileSize / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(fileSize / 1024))} KB`;
}

type VoiceComposerPhase = "idle" | "requesting" | "recording" | "stopping" | "recorded" | "sending" | "transcribing";

export interface VoiceComposerState {
  open: boolean;
  phase: VoiceComposerPhase;
  durationSeconds: number;
  bars: number[];
  analyser?: AnalyserNode | null;
  blob: Blob | null;
  mimeType: string;
}

interface ChatVoiceComposerRowProps {
  audioRef: RefObject<HTMLAudioElement>;
  labels: {
    generating: string;
    pausePreview: string;
    preparingMicrophone: string;
    preview: string;
    stopRecording: string;
  };
  onCancel: () => void;
  onPreviewEnded?: () => void;
  onPreviewPlayingChange: (playing: boolean) => void;
  onSend: () => void;
  onStop: () => void;
  onTogglePreview: () => void;
  previewPlaying: boolean;
  previewUri: string;
  state: VoiceComposerState;
}

export function ChatVoiceComposerRow({ audioRef, labels, onCancel, onPreviewEnded, onPreviewPlayingChange, onSend, onStop, onTogglePreview, previewPlaying, previewUri, state }: ChatVoiceComposerRowProps) {
  return <div className="composer-row composer-row-recording">
    <button className="composer-recording-delete" disabled={state.phase === "sending"} onClick={onCancel} type="button">
      <ComposerSvgIcon className="composer-inline-svg" kind="delete" />
    </button>
    <div className={`composer-recording-bar is-${state.phase}`}>
      <button
        aria-label={state.phase === "recorded" ? (previewPlaying ? labels.pausePreview : labels.preview) : labels.stopRecording}
        className="composer-recording-stop"
        disabled={!["recording", "recorded"].includes(state.phase)}
        onClick={state.phase === "recorded" ? onTogglePreview : onStop}
        type="button"
      >
        {state.phase === "recorded" ? <MessageControlIcon className="composer-inline-svg" kind={previewPlaying ? "pause" : "play"} />
          : state.phase === "requesting" || state.phase === "stopping" ? <span className="composer-recording-spinner" />
            : <ComposerSvgIcon className="composer-inline-svg composer-stop-svg" kind="stop" />}
      </button>
      <div className={`composer-recording-waveform${previewPlaying ? " is-previewing" : ""}`} aria-hidden="true">
        {state.phase === "requesting" ? <span className="composer-recording-state">{labels.preparingMicrophone}</span>
          : state.phase === "stopping" ? <span className="composer-recording-state">{labels.generating}</span>
            : state.bars.map((bar, index) => <span key={`wave-${index}`} className="composer-recording-bar-item" style={{ "--voice-level": `${bar}` } as CSSProperties} />)}
      </div>
      <span className={`composer-recording-time${state.durationSeconds >= AUDIO_MAX_DURATION_SECONDS ? " is-limit" : ""}`}>
        {formatDuration(state.durationSeconds)}
      </span>
    </div>
    <button className="composer-recording-send" disabled={state.phase !== "recorded"} onClick={onSend} type="button">
      {state.phase === "sending" ? <span className="composer-recording-spinner" /> : <span className="material-symbols-outlined">send</span>}
    </button>
    <audio
      ref={audioRef}
      hidden
      onEnded={() => {
        onPreviewPlayingChange(false);
        onPreviewEnded?.();
      }}
      onPause={() => onPreviewPlayingChange(false)}
      onPlay={() => onPreviewPlayingChange(true)}
      preload="metadata"
      src={previewUri}
    />
  </div>;
}

function getDirectPeer(chat: ChatDTO, currentUserId: number) {
  return chat.members.find((member) => member.user_id !== currentUserId) ?? chat.members[0] ?? null;
}

function sortChatDetailMembers(
  members: Array<{
    userId: number;
    name: string;
    avatarUri?: string;
    avatarCacheKey?: string;
    isSelf: boolean;
    isOwner: boolean;
    joinedAt?: number;
  }>
) {
  return [...members].sort((left, right) => (left.joinedAt ?? 0) - (right.joinedAt ?? 0) || left.userId - right.userId);
}

function mapChat(chat: ChatDTO, currentUserId: number): Chat {
  const peer = chat.group ? null : getDirectPeer(chat, currentUserId);
  const submissionAuthors = chat.submission?.authors?.length ? chat.submission.authors : chat.submission ? [chat.submission.author] : [];
  const submissionReviewers = chat.submission?.reviewers?.length ? chat.submission.reviewers : chat.submission ? [chat.submission.recipient] : [];
  const submissionCounterparts = chat.submission_role === "reviewer" ? submissionAuthors : submissionReviewers;
  const submissionCounterpart = submissionCounterparts[0];
  const title = chat.title || peer?.name || i18n.t("chat.unnamed");
  const presence = peer?.presence_status ?? (peer?.is_alive ? "online" : "offline");
  const isOwner = Boolean(chat.group && chat.owner?.user_id === currentUserId);
  const lastActivity = chat.last_message?.created_at ?? chat.last_chat_at;

  return {
    id: chat.chat_id,
    title,
    avatarUri: submissionCounterpart?.avatar_uri ?? peer?.avatar_uri,
    avatarCacheKey: submissionCounterpart?.avatar_cache_key ?? peer?.avatar_cache_key,
    avatarFrameStyle: submissionCounterpart?.avatar_frame_style ?? peer?.avatar_frame_style,
    subtitle: chat.group ? i18n.t("chat.memberCount", { count: chat.members.length }) : i18n.t(`presence.${presence}`),
    signature: chat.group ? '' : peer?.signature,
    ...chatListPreviewFromDto(chat.last_message),
    time: formatChatListTime(lastActivity),
    lastActivity,
    unread: chat.unread_count ?? 0,
    readAt: chat.last_read_at,
    readThrough: chat.last_read_message_id,
    online: chat.group ? false : Boolean(peer?.is_alive),
    presence: chat.group ? undefined : presence,
    verified: Boolean(peer?.verified),
    official: Boolean(submissionCounterpart?.official ?? peer?.official),
    operator: Boolean(submissionCounterpart?.operator ?? peer?.operator),
    members: chat.members.length,
    type: chat.group ? "group" : "direct",
    purpose: chat.purpose ?? "normal",
    submission: chat.submission,
    submissionRole: chat.submission_role,
    submissionCounterparts,
    isOwner,
    isSpaceGroup: Boolean(chat.is_space_group),
    pinned: Boolean(chat.pinned),
    organizer:chat.organizer,
    onlineReminderEnabled: Boolean(chat.online_reminder_enabled),
    notificationsMuted: Boolean(chat.notifications_muted),
    unreadBadgeMuted: Boolean(chat.unread_badge_muted),
    groupBackgroundTheme: chat.group_background_theme ?? "",
    usePersonalBackground: !chat.group_background_theme || Boolean(chat.use_personal_background),
    hasUnreadMention: Boolean(chat.has_unread_mention),
    detail: {
      summary: chat.group ? i18n.t("chat.groupSummary") : i18n.t("chat.directSummary"),
      relation: chat.group ? (isOwner ? i18n.t("chat.ownerRelation") : i18n.t("chat.memberRelation")) : i18n.t("chat.directRelation"),
      actions: chat.group ? (isOwner ? [i18n.t("chat.inviteMembers"), i18n.t("chat.disband")] : [i18n.t("chat.leave")]) : [i18n.t("chat.friendRequest"), i18n.t("chat.mute")],
      members: sortChatDetailMembers(
        chat.members.map((member) => ({
          userId: member.user_id,
          name: member.name,
          avatarUri: member.avatar_uri,
          avatarCacheKey: member.avatar_cache_key,
          avatarFrameStyle: member.avatar_frame_style,
          isSelf: member.user_id === currentUserId,
          isOwner: Boolean(chat.owner?.user_id === member.user_id),
          official: Boolean(member.official),
          operator: Boolean(member.operator),
          groupChatMute: member.group_chat_mute,
          submissionRole: member.submission_role,
          joinedAt: member.joined_at ?? chat.created_at,
          online: Boolean(member.is_alive),
        }))
      ),
    },
    messages: [],
  };
}

function sortChats(items: Chat[]) {
  return [...items].sort((left, right) => Number(right.pinned) - Number(left.pinned) || right.lastActivity - left.lastActivity);
}

function scrollThreadToBottom(
  element: HTMLDivElement | null,
  virtualListRef: RefObject<VirtualDynamicListHandle | null>,
  immediate = false,
) {
  if (!element) return;

  const scroll = () => {
    recordChatLayout("action", { kind: 4, scrollTop: Math.round(element.scrollTop), scrollHeight: element.scrollHeight });
    const virtualList = virtualListRef.current;
    if (virtualList) {
      // Commit the virtual range before the browser paints the scrolled position.
      flushSync(() => virtualList.scrollToEnd());
    } else {
      element.scrollTop = element.scrollHeight;
    }
  };
  if (immediate) scroll();
  else requestAnimationFrame(scroll);
}

function animateThreadScroll(element: HTMLDivElement, targetTop: number, duration = 220) {
  const startTop = element.scrollTop;
  const distance = targetTop - startTop;
  if (Math.abs(distance) < 1) {
    element.scrollTop = targetTop;
    return () => {};
  }

  let frameId = 0;
  const startAt = performance.now();
  const easeOutCubic = (value: number) => 1 - (1 - value) ** 3;

  const tick = (now: number) => {
    const progress = Math.min(1, (now - startAt) / duration);
    element.scrollTop = startTop + distance * easeOutCubic(progress);
    if (progress < 1) {
      frameId = requestAnimationFrame(tick);
    }
  };

  frameId = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(frameId);
}

function isNearThreadBottom(element: HTMLDivElement | null, threshold = 72) {
  if (!element) return true;
  return element.scrollHeight - element.scrollTop - element.clientHeight <= threshold;
}

function filterUsersByName(rows: UserDTO[], query: string) {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return rows;
  return rows.filter((user) => user.name.toLowerCase().includes(normalized));
}

function isChatAccessBoundaryError(error: unknown) {
  return error instanceof ApiError && (error.status === 403 || error.status === 404);
}

function chatAccessBoundaryMessage(error: unknown) {
  if (error instanceof ApiError && error.message) return error.message;
  return i18n.t("chat.accessDenied");
}

const CHAT_DRAFT_STORAGE_PREFIX = "sermo:chat-draft:v1";

function chatDraftStorageKey(scope: string, chatId: number) {
  return `${CHAT_DRAFT_STORAGE_PREFIX}:${scope}:${chatId}`;
}

function readChatDraft(scope: string, chatId: number) {
  try {
    return window.localStorage.getItem(chatDraftStorageKey(scope, chatId)) ?? "";
  } catch {
    return "";
  }
}

function writeChatDraft(scope: string, chatId: number, value: string) {
  try {
    const key = chatDraftStorageKey(scope, chatId);
    if (value) window.localStorage.setItem(key, value);
    else window.localStorage.removeItem(key);
  } catch {
    // Draft persistence should never interrupt typing or sending.
  }
}

function LiveChatsPage({
  purpose = "normal",
  embeddedChat,
}: {
  purpose?: "normal" | "submission";
  embeddedChat?: {id:number;onClose:()=>void;onProjectDetails?:()=>void};
}) {
  const openActivity=useActivityOverlay();
  const {theme: personalTheme, christmasBackgroundOverride}=usePersonalTheme();
  const christmasOverridesBackground=personalTheme==='christmas-2026'&&christmasBackgroundOverride;
  const { t, language } = useI18n();
  const { preferences, scope: preferenceScope } = useInterfacePreferences();
  const glassTransparency = useGlassTransparency(preferenceScope);
  const pageActive = usePageActive();
  const { discover: discoverFeature } = useFeatureDiscovery();
  const navigate = useNavigate();
  const location = useLocation();
  const { chatId } = useParams();
  const { session, chatDateMagic } = useAuth();
  const submissionMode = purpose === "submission";
  const routeSearchParams = new URLSearchParams(location.search);
  const requestedSubmissionView = routeSearchParams.get("view");
  const activeChatRouteValue = embeddedChat ? String(embeddedChat.id) : chatId;
  const [submissionView, setSubmissionView] = useState<"author" | "reviewer">(
    requestedSubmissionView === "author" || requestedSubmissionView === "reviewer"
      ? requestedSubmissionView
      : session?.user.official || session?.user.operator ? "reviewer" : "author",
  );
  const [submissionStatusFilter, setSubmissionStatusFilter] = useState<"all" | SubmissionStatus>("all");
  const [submissionReviewSheetOpen, setSubmissionReviewSheetOpen] = useState(false);
  const [submissionActionBusy, setSubmissionActionBusy] = useState(false);
  const [submissionWithdrawConfirmOpen, setSubmissionWithdrawConfirmOpen] = useState(false);
  const [submissionPublishSelection, setSubmissionPublishSelection] = useState(false);
  const [submissionCreateMenuOpen, setSubmissionCreateMenuOpen] = useState(false);
  const [submissionRecipients, setSubmissionRecipients] = useState<SubmissionRecipientDTO[]>([]);
  const [submissionRecipientsLoading, setSubmissionRecipientsLoading] = useState(false);
  const submissionCreateMenuRef = useRef<HTMLDivElement | null>(null);
  const newSubmissionRoute = submissionMode && location.pathname === "/app/submissions/new";
  const initialSubmissionRecipient = (location.state as ChatRouteState | null)?.recipient ?? null;
  const [newSubmissionRecipient, setNewSubmissionRecipient] = useState<SubmissionRecipientDTO | null>(initialSubmissionRecipient);
  const [newSubmissionTitle, setNewSubmissionTitle] = useState("");
  const [newSubmissionTitleOpen, setNewSubmissionTitleOpen] = useState(newSubmissionRoute && Boolean(initialSubmissionRecipient));
  const newSubmissionDraftIdRef = useRef(`submission-${crypto.randomUUID()}`.slice(0, 64));

  useEffect(() => {
    if (!newSubmissionRoute) return;
    if (!initialSubmissionRecipient) {
      if (!newSubmissionRecipient) navigate("/app/submissions", { replace: true });
      return;
    }
    setNewSubmissionRecipient(initialSubmissionRecipient);
    setNewSubmissionTitle("");
    setNewSubmissionTitleOpen(true);
    newSubmissionDraftIdRef.current = `submission-${crypto.randomUUID()}`.slice(0, 64);
  }, [location.key, newSubmissionRoute]);
  const listPath = submissionMode ? `/app/submissions?view=${submissionView}` : "/app/chats";
  const chatPath = (id: number) => submissionMode ? `/app/submissions/${id}?view=${submissionView}` : `/app/chats/${id}`;
  const stickerCacheScope = session ? `${session.user.space_id}:${session.user.user_id}` : null;

  useEffect(() => {
    if (!submissionMode || (requestedSubmissionView !== "author" && requestedSubmissionView !== "reviewer")) return;
    setSubmissionView(requestedSubmissionView);
  }, [requestedSubmissionView, submissionMode]);

  useEffect(() => {
    setSubmissionStatusFilter("all");
  }, [submissionView]);
  const initialMineStickerCache = useMemo(
    () => readTabCache<StickerPageCache<StickerDTO>>(stickerCacheScope, STICKER_MINE_CACHE_KEY),
    [stickerCacheScope],
  );
  const initialExploreStickerCache = useMemo(
    () => readTabCache<StickerPageCache<StickerAssetDTO>>(stickerCacheScope, STICKER_EXPLORE_CACHE_KEY),
    [stickerCacheScope],
  );
  const groupSquareEnabled = useGroupSquareEnabled();
  const [draft, setDraft] = useState("");
  const [replyingTo, setReplyingTo] = useState<QuotedMessageDTO | null>(null);
  const [detailsSheetOpen, setDetailsSheetOpen] = useState(false);
  const [submissionInvites, setSubmissionInvites] = useState<SubmissionInviteDTO[]>([]);
  const [addFriendOpen, setAddFriendOpen] = useState(false);
  const [messageSearchOpen, setMessageSearchOpen] = useState(false);
  const [historyManagerOpen, setHistoryManagerOpen] = useState(false);
  const [messageSearchKeyword, setMessageSearchKeyword] = useState("");
  const [messageSearchType, setMessageSearchType] = useState<number | null>(null);
  const [messageSearchResults, setMessageSearchResults] = useState<ChatMessageDTO[]>([]);
  const [messageSearchState, setMessageSearchState] = useState<"idle" | "loading" | "loading-more" | "error">("idle");
  const [messageSearchNextBefore, setMessageSearchNextBefore] = useState<number | null>(null);
  const [messageSearchHasMore, setMessageSearchHasMore] = useState(false);
  const [messageSearchTotal, setMessageSearchTotal] = useState(0);
  const [messageSearchShowScrollTop, setMessageSearchShowScrollTop] = useState(false);
  const messageSearchPanelRef = useRef<HTMLDivElement | null>(null);
  const messageSearchLoadMoreRef = useRef<HTMLDivElement | null>(null);
  const [messageSearchPreview, setMessageSearchPreview] = useState<{chatId: number; messageId: number} | null>(null);

  useEffect(() => {
    if (!submissionCreateMenuOpen) return;
    const closeMenu = (event: PointerEvent) => {
      if (!submissionCreateMenuRef.current?.contains(event.target as Node)) setSubmissionCreateMenuOpen(false);
    };
    window.addEventListener("pointerdown", closeMenu);
    return () => window.removeEventListener("pointerdown", closeMenu);
  }, [submissionCreateMenuOpen]);

  const toggleSubmissionCreateMenu = async () => {
    if (submissionCreateMenuOpen) {
      setSubmissionCreateMenuOpen(false);
      return;
    }
    setSubmissionCreateMenuOpen(true);
    if (submissionRecipients.length || submissionRecipientsLoading) return;
    setSubmissionRecipientsLoading(true);
    try {
      setSubmissionRecipients(await api.getSubmissionRecipients());
    } catch (error) {
      setSubmissionCreateMenuOpen(false);
      showToast(error instanceof ApiError ? error.message : t("submission.recipientsFailed"), "error");
    } finally {
      setSubmissionRecipientsLoading(false);
    }
  };

  const beginSubmissionWith = async (recipient: SubmissionRecipientDTO) => {
    if (recipient.relationship === "none" && recipient.role === "operator") {
      try {
        await api.createOperatorFriendRequest(recipient.user.user_id);
      } catch (error) {
        if (!(error instanceof ApiError) || !/already|exists|已/.test(error.message)) { // i18n-ignore: accepts legacy localized API errors
          showToast(error instanceof ApiError ? error.message : t("submission.friendFailed"), "error");
          return;
        }
      }
    }
    setSubmissionCreateMenuOpen(false);
    navigate("/app/submissions/new", { state: { recipient } });
  };

  const cancelNewSubmission = () => {
    setNewSubmissionTitleOpen(false);
    setNewSubmissionTitle("");
    setNewSubmissionRecipient(null);
    setMessages((current) => {
      if (!("-1" in current)) return current;
      const next = { ...current };
      delete next[-1];
      return next;
    });
    navigate("/app/submissions", { replace: true, state: null });
  };
  const [messageSearchHighlightId, setMessageSearchHighlightId] = useState<number | null>(null);
  const [messageSearchCalendarOpen, setMessageSearchCalendarOpen] = useState(false);
  const messageSearchCalendarInitialLoadRef = useRef(false);
  const [messageSearchCalendarMonth, setMessageSearchCalendarMonth] = useState(() => {
    const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai", year: "numeric", month: "2-digit" }).formatToParts(new Date());
    const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
    return { year: Number(values.year), month: Number(values.month) };
  });
  const [messageSearchCalendar, setMessageSearchCalendar] = useState<MessageSearchCalendarDTO | null>(null);
  const [messageSearchCalendarLoading, setMessageSearchCalendarLoading] = useState(false);
  const [pinnedDrawerOpen, setPinnedDrawerOpen] = useState(false);
  const [pinnedMessages, setPinnedMessages] = useState<PinnedMessageDTO[]>([]);
  const [pinnedScope, setPinnedScope] = useState("");
  const [pinnedLoadedScope, setPinnedLoadedScope] = useState("");
  const [pinSavingMessageId, setPinSavingMessageId] = useState<number | null>(null);
  const [profileDrawerUserId, setProfileDrawerUserId] = useState<number | null>(null);
  const [myCardOpen, setMyCardOpen] = useState(false);
  const [, setProfileSyncing] = useState(false);
  const [preferenceSaving, setPreferenceSaving] = useState<"pin" | "online" | "mute" | "badge" | "background" | null>(null);
  const [groupBackgroundOpen, setGroupBackgroundOpen] = useState(false);
  const [groupBackgroundSaving, setGroupBackgroundSaving] = useState(false);
  const [mentionSearch, setMentionSearch] = useState<string | null>(null);
  const [groupCreateOpen, setGroupCreateOpen] = useState(false);
  const [groupMuteTarget, setGroupMuteTarget] = useState<Chat["detail"]["members"][number] | null>(null);
  const [groupMuteBusy, setGroupMuteBusy] = useState(false);
  const [chatMemberPickerOpen, setChatMemberPickerOpen] = useState(false);
  const [composerMoreOpen, setComposerMoreOpen] = useState(false);
  const scheduleRef = useRef<ScheduleHandle>(null);
  const [openInviteChatId, setOpenInviteChatId] = useState<number | null>(null);
  const [returnedOpenInvite, setReturnedOpenInvite] = useState<{ chatId: number; messageId: number } | null>(null);
  const [anonymousIdentityOpen, setAnonymousIdentityOpen] = useState(false);
  const [anonymousIdentityActive, setAnonymousIdentityActive] = useState(false);
  const [anonymousIdentityError, setAnonymousIdentityError] = useState("");
  const composerMoreAnchor = useRef<HTMLButtonElement>(null);
  const [emojiPickerOpen, setEmojiPickerOpen] = useState(false);
  const [mobileEmojiPanelMounted, setMobileEmojiPanelMounted] = useState(false);
  const [composerActionSheet, setComposerActionSheet] = useState<"file" | "share" | "games" | null>(null);
  const [pockloPicker, setPockloPicker] = useState<string | null>(null);
  const [dropPicker,setDropPicker]=useState<string|null>(null);
  const pockloScope = session ? `${session.user.space_id}:${session.user.user_id}` : "";
  const pockloPickerKey = `${pockloScope}:${activeChatRouteValue}`;
  useEffect(() => setPockloPicker(null), [pockloPickerKey]);
  useEffect(()=>setDropPicker(null),[pockloPickerKey]);
  const dropReturnError=useExternalPickerReturn('drop',pockloScope,()=>setDropPicker(pockloPickerKey));
  const pockloReturnError = useExternalPickerReturn("pocklo", pockloScope, () => setPockloPicker(pockloPickerKey));
  const [stillfolioPicker, setStillfolioPicker] = useState<string | null>(null);
  useEffect(() => setStillfolioPicker(null), [pockloPickerKey]);
  const stillfolioReturnError = useExternalPickerReturn("stillfolio", pockloScope, () => setStillfolioPicker(pockloPickerKey));
  const stopStillfolioPicker = useRef<(() => void) | null>(null);
  const [mobileVoiceReady, setMobileVoiceReady] = useState(false);
  const [mobileMicrophoneSheet, setMobileMicrophoneSheet] = useState<"intro" | "requesting" | "blocked" | null>(null);
  const [mobileMicrophoneBusy, setMobileMicrophoneBusy] = useState(false);
  const [mobileHoldBusy, setMobileHoldBusy] = useState(false);
  const narrowComposerLayout = useMobileComposerLayout();
  const shortComposerLayout = useShortViewport();
  const portraitViewport = usePortraitViewport();
  const showChatWallpaper = narrowComposerLayout && portraitViewport;
  const [compactComposerOverride, setCompactComposerOverride] = useState<boolean | null>(null);
  const mobileComposerLayout = narrowComposerLayout || (compactComposerOverride ?? shortComposerLayout);
  useEffect(() => { setCompactComposerOverride(null); }, [shortComposerLayout]);
  const [emojiPage, setEmojiPage] = useState(STICKER_MY_PAGE);
  const [emojiUsage, setEmojiUsage] = useState<EmojiUsageDTO[]>([]);
  const [stickers, setStickers] = useState<StickerDTO[]>(() => initialMineStickerCache?.data.items ?? []);
  const [exploreStickers, setExploreStickers] = useState<StickerAssetDTO[]>(() => initialExploreStickerCache?.data.items ?? []);
  const [frequentExploreStickerIds, setFrequentExploreStickerIds] = useState<number[]>(() => initialExploreStickerCache?.data.frequentIds ?? []);
  const [mineStickersLoading, setMineStickersLoading] = useState(false);
  const [exploreStickersLoading, setExploreStickersLoading] = useState(false);
  const [mineStickersHasMore, setMineStickersHasMore] = useState(() => initialMineStickerCache?.data.hasMore ?? false);
  const [exploreStickersHasMore, setExploreStickersHasMore] = useState(() => initialExploreStickerCache?.data.hasMore ?? false);
  const mineStickerOffsetRef = useRef(initialMineStickerCache?.data.nextOffset ?? 0);
  const exploreStickerOffsetRef = useRef(initialExploreStickerCache?.data.nextOffset ?? 0);
  const mineStickerRequestRef = useRef(false);
  const exploreStickerRequestRef = useRef(false);
  const exploreStickerUsageRefreshRef = useRef(0);
  const [stickerSaving, setStickerSaving] = useState(false);
  const [stickerManagerOpen, setStickerManagerOpen] = useState(false);
  const [stickerManagerInitialSeries,setStickerManagerInitialSeries]=useState<number|undefined>();

  useEffect(() => {
    const profileSegment = drawerPathFromSearch(location.search).find((item) => /^user-profile-\d+$/.test(item));
    if (!profileSegment) return;
    const userId = Number(profileSegment.replace("user-profile-", ""));
    if (Number.isFinite(userId) && userId > 0) setProfileDrawerUserId(userId);
  }, [location.search]);
  const [locationPickerOpen, setLocationPickerOpen] = useState(false);
  const [locationSending, setLocationSending] = useState(false);
  const [locationMessagePreview, setLocationMessagePreview] = useState<{
    location: { latitude: number; longitude: number; address?: string };
    owner: TinyUserDTO;
  } | null>(null);
  const [travelMapOpen, setTravelMapOpen] = useState(false);
  const [travelMapOtherUser, setTravelMapOtherUser] = useState<TinyUserDTO | null>(null);
  const [travelMapMenu, setTravelMapMenu] = useState<{ user: TinyUserDTO; access: TravelMapAccessDTO } | null>(null);
  const [travelMapSaving, setTravelMapSaving] = useState(false);
  const [travelMapRevokeConfirmOpen, setTravelMapRevokeConfirmOpen] = useState(false);
  const [chatTravelMapOpen, setChatTravelMapOpen] = useState(false);
  const [chatTravelMapAccess, setChatTravelMapAccess] = useState<ChatTravelMapAccessDTO | null>(null);
  const [chatTravelMapGrantConfirmOpen, setChatTravelMapGrantConfirmOpen] = useState(false);
  const [desktopComposerTool, setDesktopComposerTool] = useState<"voice" | null>(null);
  const [clipboardUpload, setClipboardUpload] = useState<ClipboardUploadCandidate | null>(null);
  const [photoEditor, setPhotoEditor] = useState<{files: File[]; others: File[]; chatId: number; scope: string; identity: AnonymousPersonaLease | null; scheduled?: Map<string, File>} | null>(null);
  const [flashPermission, setFlashPermission] = useState<boolean>(false);
  useEffect(() => {
    if (!photoEditor) return;
    const request = new AbortController();
    const key = "chat.message.flash_image";
    void api.getCapability(key, photoEditor.scope, request.signal).then((result) => {
      if (!request.signal.aborted) setFlashPermission(result.capabilities[key]?.allowed === true);
    }).catch(() => {});
    return () => request.abort();
  }, [photoEditor]);
  const [fileDropActive, setFileDropActive] = useState(false);
  const [viewState, setViewState] = useState<AppViewState>("idle");
  const [chatHealthSnapshot, setChatHealthSnapshot] = useState<ChatHealthSnapshot>({ lastFailureAt: null, lastSuccessAt: null });
  const [healthClock, setHealthClock] = useState(() => Date.now());
  const [pageError, setPageError] = useState<string | null>(null);
  const [sendState, setSendState] = useState<"idle" | "sending">("idle");
  const [groupCreateState, setGroupCreateState] = useState<"idle" | "loading-users" | "creating">("idle");
  const [chats, setChats] = useState<Chat[]>([]);
  const [messages, setMessages] = useState<Record<number, ChatMessage[]>>({});
  const messagesByChatRef = useRef(messages);
  messagesByChatRef.current = messages;
  const newMessagesRef = useRef({ key: "", latestKnownId: 0, pending: new Map<number, ChatMessage>() });
  const [newMessageNotice, setNewMessageNotice] = useState<{ key: string; count: number } | null>(null);
  const [hasOlderMessages, setHasOlderMessages] = useState(false);
  const [hasNewerMessages, setHasNewerMessages] = useState(false);
  const [olderState, setOlderState] = useState<"idle" | "loading">("idle");
  const [newerState, setNewerState] = useState<"idle" | "loading">("idle");
  const hasNewerMessagesRef = useRef(false);
  const latestWindowRequestRef = useRef<Promise<boolean> | null>(null);
  const olderPageRequestRef = useRef(false);
  const historyPagingIntentRef = useRef(new HistoryPagingIntent());
  const historyTouchYRef = useRef<number | null>(null);
  const newerPageRequestRef = useRef(false);
  const [enteringMessageIds, setEnteringMessageIds] = useState<string[]>([]);
  const [messageMenu, setMessageMenu] = useState<MessageMenuState | null>(null);
  const [messageDeleteState, setMessageDeleteState] = useState<"idle" | "deleting">("idle");
  const [messageSelectionMode, setMessageSelectionMode] = useState(false);
  const [selectedMessageClientIds, setSelectedMessageClientIds] = useState<string[]>([]);
  const [batchDeleteConfirmOpen, setBatchDeleteConfirmOpen] = useState(false);
  const [messageSelectionAction, setMessageSelectionAction] = useState<MessageSelectionAction | null>(null);
  const [messageSelectionActionPrompt, setMessageSelectionActionPrompt] = useState<MessageSelectionActionPrompt | null>(null);
  const [forwardPickerOpen, setForwardPickerOpen] = useState(false);
  const [forwardExcerpt, setForwardExcerpt] = useState<MessageExcerpt>();
  const [forwardRouteOpen, setForwardRouteOpen] = useState(false);
  const [forwardMode, setForwardMode] = useState<"individual" | "bundle">("bundle");
  const [forwardSourceMessageIds, setForwardSourceMessageIds] = useState<number[]>([]);
  const [forwardSourcePreviewMessages, setForwardSourcePreviewMessages] = useState<ChatMessageDTO[]>([]);
  const forwardContainsFlash = forwardSourcePreviewMessages.some((message) => message.type === MESSAGE_TYPE_FLASH_IMAGE);
  const [forwardTargetChatIds, setForwardTargetChatIds] = useState<number[]>([]);
  const [forwardSending, setForwardSending] = useState(false);
  const [forwardBundlePreview, setForwardBundlePreview] = useState<ChatMessagePayloadDTO | null>(null);

  useEffect(() => {
    const bundleSegment = drawerPathFromSearch(location.search).find((item) => /^forward-bundle-\d+(?:-\d+)?$/.test(item));
    if (!bundleSegment) return;
    const [bundleId, deliveryId] = bundleSegment.slice("forward-bundle-".length).split("-").map(Number);
    const message = Object.values(messages).flat().find((item) =>
      item.payload?.bundle_id === bundleId && (!deliveryId || item.id === deliveryId)
    );
    if (message?.payload) setForwardBundlePreview(message.payload);
  }, [location.search, messages]);
  const [clearHistoryConfirmOpen, setClearHistoryConfirmOpen] = useState(false);
  const [clearHistorySaving, setClearHistorySaving] = useState(false);
  const [deleteSubmissionConfirmOpen, setDeleteSubmissionConfirmOpen] = useState(false);
  const [deleteSubmissionSaving, setDeleteSubmissionSaving] = useState(false);
  const [restoreHistoryConfirmOpen, setRestoreHistoryConfirmOpen] = useState(false);
  const [restoreHistorySaving, setRestoreHistorySaving] = useState(false);
  const [restoreHistoryPassword, setRestoreHistoryPassword] = useState("");
  const [historyRecoveryStatus, setHistoryRecoveryStatus] = useState<ChatHistoryRecoveryStatusDTO | null>(null);
  const [historyReloadVersion, setHistoryReloadVersion] = useState(0);
  const [closingChatSnapshot, setClosingChatSnapshot] = useState<Chat | null>(null);
  const [isClosingChatView, setIsClosingChatView] = useState(false);
  const [groupTitle, setGroupTitle] = useState("");
  const [groupQuery, setGroupQuery] = useState("");
  const [groupCandidates, setGroupCandidates] = useState<UserDTO[]>([]);
  const [groupFriendPool, setGroupFriendPool] = useState<UserDTO[]>([]);
  const [groupSelectedIds, setGroupSelectedIds] = useState<number[]>([]);
  const [chatMemberLockedIds, setChatMemberLockedIds] = useState<number[]>([]);
  const [chatMemberPickerMode, setChatMemberPickerMode] = useState<"add" | "remove" | "transfer" | "submission-author" | "submission-reviewer">("add");
  const [groupOwnerTransferConfirmOpen, setGroupOwnerTransferConfirmOpen] = useState(false);
  const [groupRenameOpen, setGroupRenameOpen] = useState(false);
  const [groupRenameValue, setGroupRenameValue] = useState("");
  const [groupManageState, setGroupManageState] = useState<"idle" | "saving" | "loading-candidates">("idle");
  const [currentUserVerified, setCurrentUserVerified] = useState<boolean | null>(null);
  const [currentUserMe, setCurrentUserMe] = useState<UserMeDTO | null>(null);
  const [paintedChatBackgroundUri, setPaintedChatBackgroundUri] = useState<string | null>(null);
  const [detailMemberLimit, setDetailMemberLimit] = useState(CHAT_DETAIL_MEMBER_PAGE_SIZE);
  const [groupDangerConfirmOpen, setGroupDangerConfirmOpen] = useState(false);
  const [friendDangerConfirmOpen, setFriendDangerConfirmOpen] = useState(false);
  const [friendDeleteSaving, setFriendDeleteSaving] = useState(false);
  const [voiceComposer, setVoiceComposer] = useState<VoiceComposerState>({
    open: false,
    phase: "idle",
    durationSeconds: 0,
    bars: Array.from({ length: 12 }, () => 0.2),
    blob: null,
    mimeType: "",
  });
  const [voicePreviewUri, setVoicePreviewUri] = useState("");
  const [voicePreviewPlaying, setVoicePreviewPlaying] = useState(false);
  const [imagePreview, setImagePreview] = useState<ImagePreviewState | null>(null);
  const [videoPreview, setVideoPreview] = useState<VideoPreviewState | null>(null);
  const [sendTasks, setSendTasks] = useState<Record<string, number>>({});
  const cancelledSendIdsRef = useRef(new Set<string>());
  const localObjectUrlsRef = useRef(new Set<string>());
  const mentionEditorRef = useRef<MentionComposerHandle | null>(null);
  const messageMenuRef = useRef<HTMLDivElement | null>(null);
  const menuPointerStartedHere = useRef(false);
  useOverlayLayer(messageMenuRef, Boolean(messageMenu && !messageMenu.confirmDelete));
  const replyingToRef = useRef<QuotedMessageDTO | null>(null);
  const composerRef = useRef<HTMLFormElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [cloudFilePickerOpen, setCloudFilePickerOpen] = useState(false);
  const stickerInputRef = useRef<HTMLInputElement | null>(null);
  const clipboardPreviewUrlsRef = useRef(new Set<string>());
  const fileDropDepthRef = useRef(0);

  useEffect(() => {
    if (!videoPreview?.messageId) return;
    if (videoPreview.metadata?.status === 2) return;
    if (videoPreview.metadata?.status === 1 && videoPreview.metadata.geocoding_status !== 0) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      void api.getMediaMetadata<VideoMetadataDTO>(videoPreview.messageId as number, controller.signal)
        .then((metadata) => setVideoPreview((current) => current && !controller.signal.aborted
          && current.messageId === videoPreview.messageId ? { ...current, metadata } : current))
        .catch(() => undefined);
    }, 1200);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [videoPreview]);
  const messageScrollRef = useRef<HTMLDivElement | null>(null);
  const virtualMessageListRef = useRef<VirtualDynamicListHandle | null>(null);
  const messageGroupIndexRef = useRef(new Map<number, number>());
  const messageRevealRequestRef = useRef(0);
  const chatLayoutRef = useRef<HTMLElement | null>(null);
  const chatMainPaneRef = useRef<HTMLElement | null>(null);
  const desktopChatHeaderRef = useRef<HTMLElement>(null);
  const initialScrollDoneRef = useRef<number | null>(null);
  const initialBottomAnchorRef = useRef<number | null>(null);
  const stickToBottomRef = useRef(true);
  const pendingRevealRef = useRef<{ chatId: number; previousHeight: number; previousScrollTop: number } | null>(null);
  const cancelScrollAnimationRef = useRef<(() => void) | null>(null);
  const revealAnimatingRef = useRef(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const voicePreviewAudioRef = useRef<HTMLAudioElement | null>(null);

  const sendProgress = useMemo(() => {
    const values = Object.values(sendTasks);
    if (!values.length) return null;
    return values.reduce((total, progress) => total + progress, 0) / values.length;
  }, [sendTasks]);

  useEffect(() => {
    const rawUri = currentUserMe?.chat_background_uri;
    if (currentUserMe?.chat_background_theme !== "custom" || !rawUri) {
      setPaintedChatBackgroundUri(null);
      return;
    }

    const resolvedUri = resolveStableResourceUri(rawUri) ?? rawUri;
    if (
      paintedChatBackgroundUri
      && normalizeStableResourceUri(paintedChatBackgroundUri) === normalizeStableResourceUri(resolvedUri)
    ) return;

    let cancelled = false;
    const image = new Image();
    image.onload = () => {
      if (!cancelled) setPaintedChatBackgroundUri(resolvedUri);
    };
    image.src = resolvedUri;
    return () => {
      cancelled = true;
      image.onload = null;
    };
  }, [currentUserMe?.chat_background_theme, currentUserMe?.chat_background_uri, paintedChatBackgroundUri]);

  const updateSendTask = (clientId: string, progress: number) => {
    setSendTasks((current) => ({ ...current, [clientId]: Math.max(current[clientId] ?? 0, Math.min(1, progress)) }));
  };

  const finishSendTask = (clientId: string) => {
    updateSendTask(clientId, 1);
    window.setTimeout(() => {
      setSendTasks((current) => {
        if (!(clientId in current)) return current;
        const next = { ...current };
        delete next[clientId];
        return next;
      });
    }, 420);
  };

  const audioCaptureRef = useRef<NoiseReducedAudioCapture | null>(null);
  const recordingTimerRef = useRef<number | null>(null);
  const recordingChunksRef = useRef<Blob[]>([]);
  const recordingCancelledRef = useRef(false);
  const recordingStopRequestedRef = useRef(false);
  const recordingAttemptRef = useRef(0);
  const recordingStartedAtRef = useRef(0);
  const desktopLiveRef=useRef<LiveTranscription|null>(null);
  const pendingLiveReceipts=useRef(new Map<string,string>());
  const desktopTextRequested=useRef(false);
  const desktopTextBusy=useRef(false);
  const latestVoiceDraft=useRef(draft);latestVoiceDraft.current=draft;
  const [desktopTranscript,setDesktopTranscript]=useState<LiveTranscript>({status:'connecting',text:'',finalText:'',partialText:''});
  const mobileMicrophoneConfirmedRef = useRef(false);
  const [composerHeight, setComposerHeight] = useState(80);
  const stopComposerMeasurement = useRef<(() => void) | null>(null);
  const attachComposer = useCallback((element: HTMLFormElement | null) => {
    stopComposerMeasurement.current?.();
    stopComposerMeasurement.current = null;
    composerRef.current = element;
    if (!element) return;

    let frame = 0;
    const scheduleMeasurement = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        setComposerHeight(element.offsetHeight);
      });
    };
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(scheduleMeasurement);
    observer?.observe(element, { box: "border-box" });
    scheduleMeasurement();
    stopComposerMeasurement.current = () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
    };
  }, []);
  const [visualViewportHeight, setVisualViewportHeight] = useState(0);
  const mobileMentionAnchorRef = useRef<HTMLDivElement | null>(null);
  const mentionTouchRef = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const suppressMentionClickUntilRef = useRef(0);
  const [mobileMentionPosition, setMobileMentionPosition] = useState({ top: 0, left: 0, width: 0, maxHeight: 260 });
  const visualViewportBaselineRef = useRef(0);
  const currentUserId = session?.user.user_id ?? 0;
  const forwardRequiresBundle = forwardSourcePreviewMessages.some(
    (message) => message.type === MESSAGE_TYPE_AUDIO && message.user.user_id !== currentUserId,
  );
  const emojiUsageCacheKey = currentUserId ? `sermo:emoji-usage:v1:${currentUserId}` : "";
  const frequentEmojis = emojiUsage.slice(0, 8).map((item) => item.emoji);
  const visibleEmojis =
    emojiPage < 0
      ? []
      : emojiPage === 0
      ? [...frequentEmojis, ...EMOJI_PAGES[0].emojis.filter((emoji) => !frequentEmojis.includes(emoji))].slice(0, 48)
      : [...EMOJI_PAGES[emojiPage].emojis];

  const storeEmojiUsage = (rows: EmojiUsageDTO[]) => {
    const sorted = sortEmojiUsage(rows).slice(0, 50);
    setEmojiUsage(sorted);
    if (emojiUsageCacheKey) {
      window.localStorage.setItem(emojiUsageCacheKey, JSON.stringify(sorted));
    }
  };

  const syncEmojiUsage = async () => {
    if (!currentUserId) return;
    try {
      storeEmojiUsage(await api.getEmojiUsage());
    } catch {
      // Emoji ranking is an enhancement and must not interrupt message sending.
    }
  };

  const recordOptimisticEmojiUsage = (text: string) => {
    const emojis = extractMessageEmojis(text);
    if (!emojis.length) return;
    const counts = new Map<string, number>();
    emojis.forEach((emoji) => counts.set(emoji, (counts.get(emoji) ?? 0) + 1));
    const nowSeconds = Date.now() / 1000;
    const nextRows = emojiUsage.map((item) => ({ ...item }));
    counts.forEach((count, emoji) => {
      const existing = nextRows.find((item) => item.emoji === emoji);
      if (existing) {
        existing.use_count += count;
        existing.last_used_at = nowSeconds;
      } else {
        nextRows.push({ emoji, use_count: count, last_used_at: nowSeconds });
      }
    });
    storeEmojiUsage(nextRows);
  };

  useEffect(() => {
    if (!emojiUsageCacheKey) {
      setEmojiUsage([]);
      return;
    }
    try {
      const cached = JSON.parse(window.localStorage.getItem(emojiUsageCacheKey) ?? "[]") as EmojiUsageDTO[];
      setEmojiUsage(sortEmojiUsage(cached).slice(0, 50));
    } catch {
      setEmojiUsage([]);
    }
    const controller = new AbortController();
    api.getEmojiUsage(controller.signal)
      .then(storeEmojiUsage)
      .catch(() => undefined);
    return () => controller.abort();
  }, [emojiUsageCacheKey]);
  const currentUserName = session?.user.name ?? t("common.me");
  const baseCacheScope = session ? buildChatCacheScope(session.user.space_id, session.user.user_id) : null;
  const favoritesEnabled=useSwitch(baseCacheScope,'favorites');
  useEffect(() => {
    if (!baseCacheScope) return;
    const onProgress = (event: Event) => {
      const {scope,id,progress} = (event as CustomEvent).detail;
      if (scope !== baseCacheScope) return;
      if (progress === null) setSendTasks(current => {
        const next = {...current};
        delete next["upload:"+id];
        return next;
      });
      else if (progress === 1) finishSendTask("upload:"+id);
      else updateSendTask("upload:"+id,progress);
    };
    const onRemove = (event: Event) => {
      const id = (event as CustomEvent).detail;
      if (!id) return;
      const entry = Object.entries(messagesByChatRef.current).find(([,rows]) => rows.some(row => row.clientId===id && row.status==="pending"));
      if (!entry) return;
      const chatId = Number(entry[0]);
      const removed = entry[1].find(row=>row.clientId===id);
      if (removed?.localPreviewUri && localObjectUrlsRef.current.delete(removed.localPreviewUri)) releaseLocalMedia(removed.localPreviewUri);
      setMessages(current=>({...current,[chatId]:(current[chatId]??[]).filter(row=>row.clientId!==id || row.status!=="pending")}));
      const last = entry[1].filter(row=>row.clientId!==id).slice(-1)[0];
      setChats(current=>sortChats(current.map(chat=>chat.id!==chatId || chat.previewMessageId!==id ? chat :
        last ? {...chat,...chatListPreview(last),lastActivity:last.createdAt,time:last.time} :
        {...chat,preview:"",previewBadge:null,previewMessageId:undefined})));
    };
    window.addEventListener(OUTBOX_EVENT,onRemove);
    window.addEventListener("frienden:upload-progress",onProgress);
    return () => {
      window.removeEventListener(OUTBOX_EVENT,onRemove);
      window.removeEventListener("frienden:upload-progress",onProgress);
    };
  },[baseCacheScope]);
  const discovery = useComposerDiscovery(baseCacheScope);
  const cacheScope = baseCacheScope ? (submissionMode ? `${baseCacheScope}:submission:${submissionView}` : baseCacheScope) : null;
  const replaceChatsFromServer = (rows: ChatDTO[]) => {
    const nextChats = sortChats(rows.map((item) => mapChat(item, currentUserId)));
    if (cacheScope) void chatCache.persistChatList(cacheScope, nextChats, "server");
    setChats((cacheScope && chatCache.getChatList(cacheScope)?.chats) || nextChats);
  };
  const updateDraft = (value: string) => {
    setDraft(value);
    if (cacheScope && selectedChat) writeChatDraft(cacheScope, selectedChat.id, value);
  };
  const composerBusy = sendState === "sending" || mobileHoldBusy || voiceComposer.phase === "sending" || voiceComposer.phase === "stopping" || voiceComposer.phase === "transcribing" || locationSending;
  const routeState = location.state as ChatRouteState | null;
  const chatAccessNotice = routeState?.chatAccessError ?? null;

  useEffect(() => {
    if (!chatAccessNotice) return;
    showToast(t("chat.unavailable"), "error");
    navigate(listPath, { replace: true, state: null });
  }, [chatAccessNotice, navigate]);
  const chatHealth = resolveChatHealth(chatHealthSnapshot, healthClock);
  const growthCapability = (key: string, fallbackLevel: number) => currentUserMe?.growth?.capabilities?.[key] ?? {
    available: (currentUserMe?.growth?.level ?? 1) >= fallbackLevel,
    required_level: fallbackLevel,
  };
  const requireComposerCapability = (key: string, fallbackLevel: number, label: string) => {
    const capability = growthCapability(key, fallbackLevel);
    if (capability.available) return true;
    showToast(t("growth.capabilityRequired", { level: capability.required_level, capability: label }), "error");
    return false;
  };
  const canCreateGroup = growthCapability("chat.group.create", 4).available;
  const canUseOnlineReminder = growthCapability("chat.reminder.online", 7).available;
  const canDownloadAudio = growthCapability("chat.message.download.audio", 8).available;
  const currentUserIsPermanentVip = Boolean(currentUserMe?.is_permanent_vip ?? session?.user.is_permanent_vip);
  const canReviewSubmissionInvites = Boolean(currentUserMe?.official || currentUserMe?.operator || session?.user.official || session?.user.operator);
  const currentUserIsOperator = Boolean(currentUserMe?.operator || session?.user.operator);
  const isWithinRecallWindow = (message: ChatMessage) => {
    if (message.kind === "chronelle_invite" || message.from !== "self" || message.status !== "sent" || typeof message.id !== "number") return false;
    if (selectedChat?.purpose === "submission") {
      return submissionCanSend && message.submissionVisible === false && message.submissionRound === selectedChat.submission?.current_round;
    }
    const recallWindowSeconds = currentUserIsPermanentVip ? 7 * 24 * 60 * 60 : 2 * 60;
    return Math.max(0, Math.floor(Date.now() / 1000) - message.createdAt) <= recallWindowSeconds;
  };
  const canRecallMessage = (message: ChatMessage) =>
    isWithinRecallWindow(message) && !pinnedMessages.some((pin) => pin.message.message_id === message.id);

  useEffect(() => () => {
    localObjectUrlsRef.current.forEach(releaseLocalMedia);
    localObjectUrlsRef.current.clear();
    clipboardPreviewUrlsRef.current.forEach((uri) => URL.revokeObjectURL(uri));
    clipboardPreviewUrlsRef.current.clear();
  }, []);

  useEffect(() => {
    setChatHealthSnapshot(getChatHealth(cacheScope));
    const handleHealth = (event: Event) => {
      const detail = (event as CustomEvent<{ scope: string; snapshot: ChatHealthSnapshot }>).detail;
      if (detail.scope === cacheScope) setChatHealthSnapshot(detail.snapshot);
    };
    const timer = window.setInterval(() => setHealthClock(Date.now()), 10_000);
    window.addEventListener(CHAT_HEALTH_EVENT, handleHealth);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener(CHAT_HEALTH_EVENT, handleHealth);
    };
  }, [cacheScope]);

  const cleanupRecordingResources = () => {
    if (recordingTimerRef.current) {
      window.clearInterval(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }
    audioCaptureRef.current?.cleanup();
    audioCaptureRef.current = null;
    mediaRecorderRef.current = null;
  };

  const resetVoiceComposer = () => {
    const recorder=mediaRecorderRef.current;
    if(recorder)recorder.ondataavailable=null;
    if(recorder?.state==='recording'){recorder.onstop=null;try{recorder.stop()}catch{/* Capture may already have ended. */}}
    desktopLiveRef.current?.cancel();desktopLiveRef.current=null;
    desktopTextRequested.current=false;desktopTextBusy.current=false;
    setDesktopTranscript({status:'connecting',text:'',finalText:'',partialText:''});
    recordingCancelledRef.current = false;
    recordingStopRequestedRef.current = false;
    cleanupRecordingResources();
    recordingChunksRef.current = [];
    voicePreviewAudioRef.current?.pause();
    setVoicePreviewPlaying(false);
    setVoicePreviewUri((current) => {
      if (current) URL.revokeObjectURL(current);
      return "";
    });
    setVoiceComposer({
      open: false,
      phase: "idle",
      durationSeconds: 0,
      bars: Array.from({ length: 12 }, () => 0.2),
      blob: null,
      mimeType: "",
    });
  };

  const triggerMessageEntrance = (messageId: number | string, duration = 260) => {
    const key = String(messageId);
    setEnteringMessageIds((current) => (current.includes(key) ? current : [...current, key]));
    window.setTimeout(() => {
      setEnteringMessageIds((current) => current.filter((item) => item !== key));
    }, duration);
  };

  const queueThreadReveal = (chatId: number) => {
    const element = messageScrollRef.current;
    if (!element) return;
    revealAnimatingRef.current = true;
    pendingRevealRef.current = {
      chatId,
      previousHeight: element.scrollHeight,
      previousScrollTop: element.scrollTop,
    };
  };

  const closeMessageMenu = () => {
    if (messageDeleteState === "deleting") return;
    setMessageMenu(null);
  };

  const setReplyTarget = (reply: QuotedMessageDTO | null) => {
    replyingToRef.current = reply;
    setReplyingTo(reply);
  };

  const consumeReplyTarget = () => {
    const reply = replyingToRef.current;
    setReplyTarget(null);
    return reply;
  };

  const closeChatSearchDrawers = () => {
    const drawerStack = window.history.state?.sermoDrawerStack;
    const path = drawerPathFromSearch(window.location.search);
    if (Array.isArray(drawerStack) && drawerStack.length >= 2 && path.slice(-2).join('/') === 'chat-details/message-search') {
      window.history.go(-2);
    } else {
      setMessageSearchOpen(false);
      setDetailsSheetOpen(false);
    }
  };

  const startReply = (message: ChatMessage, origin: 'chat' | 'pinned' | 'search' = messageMenu?.origin ?? 'chat', selection?: MessageMenuState["selection"]) => {
    const reply = quoteFromMessage(message);
    if (!reply) return;
    if (selection?.adjusted) {
      const chars = Array.from(selection.root.textContent ?? "");
      const offset = selection.offset;
      reply.content = selection.text;
      reply.excerpt = { offset, before: chars.slice(0, offset).join(""), after: chars.slice(offset + Array.from(selection.text).length).join("") };
    }
    setReplyTarget(reply);
    setMessageMenu(null);
    if (origin === 'pinned') setPinnedDrawerOpen(false);
    if (origin === 'search') closeChatSearchDrawers();
    window.setTimeout(() => {
      recordChatLayout("action", { kind: 1 });
      mentionEditorRef.current?.focus();
    }, origin === 'chat' ? 0 : 240);
  };
  const startReplyRef = useRef(startReply);
  startReplyRef.current = startReply;

  const revealPinnedMessage = (messageId: number) => {
    setMessageMenu(null);
    setPinnedDrawerOpen(false);
    window.dispatchEvent(new CustomEvent("sermo:reveal-message", { detail: { messageId } }));
  };

  const revealSystemMessage = (messageId: number) => {
    if (!selectedChat) return;
    window.dispatchEvent(new CustomEvent("sermo:reveal-message", { detail: { chatId: selectedChat.id, messageId } }));
  };

  const togglePinnedMessage = async (message: ChatMessage) => {
    if (typeof message.id !== "number" || !canManagePinnedMessages) return;
    const existing = pinnedMessages.find((pin) => pin.message.message_id === message.id);
    const pinnedByCurrentUser = existing?.pinned_by_users.some((user) => user.user_id === currentUserId) ?? false;
    const removeAllPins = Boolean(existing && selectedChat?.type === "group" && selectedChat.isOwner);
    setPinSavingMessageId(message.id);
    setMessageMenu(null);
    try {
      if (existing && (pinnedByCurrentUser || removeAllPins)) {
        await api.unpinMessage(message.id);
        const remainingUsers = removeAllPins ? [] : existing.pinned_by_users.filter((user) => user.user_id !== currentUserId);
        setPinnedMessages((current) =>
          remainingUsers.length
            ? current.map((pin) => pin.message.message_id === message.id ? { ...pin, pinned_by_users: remainingUsers } : pin)
            : current.filter((pin) => pin.message.message_id !== message.id)
        );
        if (pinnedMessages.length === 1 && !remainingUsers.length) setPinnedDrawerOpen(false);
        showToast(t("pin.removed"));
      } else {
        const created = await api.pinMessage(message.id);
        setPinnedMessages((current) => [created, ...current.filter((pin) => pin.message.message_id !== message.id)]);
        showToast(t("pin.added"));
      }
    } catch (error) {
      showToast(error instanceof ApiError ? error.message : t("pin.failed"), "error");
    } finally {
      setPinSavingMessageId(null);
    }
  };

  const openMessageMenu = (message: ChatMessage, element: HTMLElement, pointerX?: number, origin: MessageMenuState["origin"] = "chat") => {
    if (messageSelectionMode || ["system", "official_notice", "submission_invite"].includes(message.kind)) return;
    const root = message.kind === "text" ? element.querySelector<HTMLElement>(".message-text") : null;
    menuPointerStartedHere.current = false;
    const text = root?.textContent;
    const selection = root && text?.trim() ? { root, text, offset: 0, adjusted: false, dragging: false, revision: 0 } : undefined;
    const rect = element.getBoundingClientRect();
    const spaceAbove = rect.top - 12;
    const spaceBelow = window.innerHeight - rect.bottom - 12;
    const placement: "top" | "bottom" = spaceAbove >= 190 || spaceAbove > spaceBelow ? "top" : "bottom";
    setMessageMenu({
      message,
      selection,
      anchorX: pointerX ?? rect.left + rect.width / 2,
      anchorY: placement === "top" ? rect.top - (selection ? 22 : 10) : rect.bottom + (selection ? 22 : 10),
      placement,
      confirmDelete: false,
      expanded: false,
      origin,
    });
  };

  const openPinnedMessageMenu = (message: ChatMessageDTO, element: HTMLElement, pointerX?: number) => {
    openMessageMenu(mapChatMessage(message, currentUserId), element, pointerX, "pinned");
  };

  const cancelMessageSelection = () => {
    if (messageDeleteState === "deleting" || messageSelectionAction) return;
    setMessageSelectionMode(false);
    setSelectedMessageClientIds([]);
    setBatchDeleteConfirmOpen(false);
    setMessageSelectionActionPrompt(null);
    setSubmissionPublishSelection(false);
  };

  const toggleMessageSelection = (message: ChatMessage) => {
    if (messageDeleteState === "deleting" || ["system", "official_notice", "submission_invite"].includes(message.kind)) return;
    setSelectedMessageClientIds((current) => {
      if (current.includes(message.clientId)) return current.filter((item) => item !== message.clientId);
      if (current.length >= 50) {
        showToast(t("message.selectionLimit", { count: 50 }), "error");
        return current;
      }
      return [...current, message.clientId];
    });
  };

  const toggleMessageGroupSelection = (groupMessages: ChatMessage[]) => {
    const selectableIds = groupMessages.filter((message) => !["system", "official_notice", "submission_invite"].includes(message.kind)).map((message) => message.clientId);
    if (!selectableIds.length) return;
    setSelectedMessageClientIds((current) => {
      const selected = new Set(current);
      if (selectableIds.every((clientId) => selected.has(clientId))) {
        return current.filter((clientId) => !selectableIds.includes(clientId));
      }
      const additions = selectableIds.filter((clientId) => !selected.has(clientId));
      if (current.length + additions.length > 50) {
        showToast(t("message.selectionLimit", { count: 50 }), "error");
        return current;
      }
      return [...current, ...additions];
    });
  };

  const startMessageSelection = (message: ChatMessage) => {
    if (selectedChat?.purpose === "submission") return;
    if (["system", "official_notice", "submission_invite"].includes(message.kind)) return;
    const fromPinnedDrawer = messageMenu?.origin === "pinned";
    setMessageMenu(null);
    setReplyTarget(null);
    setComposerMoreOpen(false);
    setEmojiPickerOpen(false);
    setMessageSelectionMode(true);
    setSelectedMessageClientIds([message.clientId]);
    if (fromPinnedDrawer && typeof message.id === "number") {
      setPinnedDrawerOpen(false);
      window.dispatchEvent(new CustomEvent("sermo:reveal-message", { detail: { messageId: message.id } }));
    }
  };

  useLayoutEffect(() => {
    const menu = messageMenuRef.current;
    if (!menu || !messageMenu) return;
    menu.style.setProperty("--message-menu-shift-x", "0px");
    menu.style.setProperty("--message-menu-shift-y", "0px");
    const rect = menu.getBoundingClientRect();
    const safeInset = 12;
    let shift = 0;
    if (rect.left < safeInset) shift = safeInset - rect.left;
    if (rect.right + shift > window.innerWidth - safeInset) {
      shift -= rect.right + shift - (window.innerWidth - safeInset);
    }
    menu.style.setProperty("--message-menu-shift-x", `${Math.round(shift)}px`);
    const shiftY = rect.top < safeInset ? safeInset - rect.top
      : rect.bottom > window.innerHeight - safeInset ? window.innerHeight - safeInset - rect.bottom : 0;
    menu.style.setProperty("--message-menu-shift-y", `${Math.round(shiftY)}px`);
  }, [messageMenu, pinnedMessages]);

  useEffect(() => {
    if (!cacheScope) return;
    const controller = new AbortController();
    let didLoadNetwork = false;
    setViewState("loading");
    setPageError(null);

    const memoryRecord = chatCache.getChatList(cacheScope);
    if (memoryRecord?.chats.length) {
      setChats(memoryRecord.chats);
      setViewState("ready");
    } else {
      void chatCache.hydrateChatList(cacheScope).then((cached) => {
        if (controller.signal.aborted || didLoadNetwork || !cached?.chats.length) return;
        setChats(cached.chats);
        setViewState("ready");
      });
    }

    if (!pageActive) return () => controller.abort();

    api
      .getChats(controller.signal, purpose, submissionMode ? submissionView : undefined)
      .then((rows) => {
        if (controller.signal.aborted) return;
        recordChatHealth(cacheScope, true);
        didLoadNetwork = true;
        replaceChatsFromServer(rows);
        setViewState("ready");
      })
      .catch((apiError) => {
        if (controller.signal.aborted) return;
        recordChatHealth(cacheScope, false);
        const message = apiError instanceof ApiError ? apiError.message : t("chat.loadFailed");
        setPageError(message);
        setViewState("error");
      });

    return () => controller.abort();
  }, [cacheScope, currentUserId, pageActive, purpose, submissionMode, submissionView]);

  useEffect(() => {
    if (!cacheScope) return;
    const handleListUpdate = (event: Event) => {
      const detail = (event as CustomEvent<ChatListUpdatedDetail>).detail;
      if (detail?.scope !== cacheScope || detail.source !== "server") return;
      // Preserve local sends, unread counts and preference edits while refreshing peer metadata.
      setChats((current) => applyChatMetadata(current, detail.chats));
    };
    window.addEventListener(CHAT_LIST_UPDATED_EVENT, handleListUpdate);
    return () => window.removeEventListener(CHAT_LIST_UPDATED_EVENT, handleListUpdate);
  }, [cacheScope]);

  useEffect(() => {
    if (!pageActive) return;
    const controller = new AbortController();
    let syncing = false;
    const sync = () => {
      if (syncing || controller.signal.aborted) return;
      syncing = true;
      api.getUserMe(controller.signal)
        .then(setCurrentUserMe)
        .catch(() => undefined)
        .finally(() => {
          syncing = false;
        });
    };
    void sync();
    const timer = window.setInterval(sync, 30_000);
    return () => {
      controller.abort();
      window.clearInterval(timer);
    };
  }, [currentUserId, pageActive]);

  const provisionalSubmissionChat = useMemo<Chat | null>(() => {
    if (!newSubmissionRoute || !newSubmissionRecipient || !session) return null;
    const recipient = newSubmissionRecipient.user;
    const now = Math.floor(Date.now() / 1000);
    return {
      id: -1,
      title: newSubmissionTitle.trim() || t("submission.unnamed"),
      avatarUri: recipient.avatar_uri,
      avatarCacheKey: recipient.avatar_cache_key,
      avatarFrameStyle: recipient.avatar_frame_style,
      subtitle: t("submission.status.draft"),
      preview: "",
      time: "",
      lastActivity: now,
      unread: 0,
      online: false,
      verified: Boolean(recipient.verified),
      official: newSubmissionRecipient.role === "official",
      operator: newSubmissionRecipient.role === "operator",
      members: 2,
      type: "group",
      purpose: "submission",
      submission: {
        author: { user_id: session.user.user_id, name: session.user.name, avatar_uri: session.user.avatar_uri ?? "" },
        recipient,
        authors: [{ user_id: session.user.user_id, name: session.user.name, avatar_uri: session.user.avatar_uri ?? "" }],
        reviewers: [recipient],
        status: "draft",
        submitted_at: null,
        published_statement_id: null,
        current_round: 1,
        action_required: false,
      },
      submissionRole: "author",
      submissionCounterparts: [recipient],
      isOwner: false,
      pinned: false,
      onlineReminderEnabled: false,
      notificationsMuted: false,
      unreadBadgeMuted: false,
      groupBackgroundTheme: "",
      usePersonalBackground: true,
      hasUnreadMention: false,
      detail: {
        summary: t("chat.groupSummary"),
        relation: t("chat.memberRelation"),
        actions: [],
        members: [
          { userId: session.user.user_id, name: session.user.name, avatarUri: session.user.avatar_uri, avatarFrameStyle: session.user.avatar_frame_style, isSelf: true, isOwner: false, submissionRole: "author" },
          { userId: recipient.user_id, name: recipient.name, avatarUri: recipient.avatar_uri, avatarCacheKey: recipient.avatar_cache_key, avatarFrameStyle: recipient.avatar_frame_style, isSelf: false, isOwner: true, submissionRole: "reviewer" },
        ],
      },
      messages: [],
    };
  }, [newSubmissionRecipient, newSubmissionRoute, newSubmissionTitle, session, t]);

  const selectedChat = useMemo(() => {
    if (provisionalSubmissionChat) return provisionalSubmissionChat;
    const numericChatId = Number(activeChatRouteValue);
    if (!numericChatId) return null;
    return chats.find((chat) => chat.id === numericChatId) ?? null;
  }, [activeChatRouteValue, chats, provisionalSubmissionChat]);
  const canSendAnonymously = selectedChat?.type === "group" && selectedChat.purpose === "normal";
  const anonymousChatId = canSendAnonymously && !isClosingChatView ? selectedChat.id : null;
  const groupPersona = useAnonymousPersona(baseCacheScope, "chat", anonymousChatId);
  const anonymousLease = anonymousIdentityActive ? groupPersona.lease : null;
  const anonymousChat = Boolean(anonymousLease);
  useEffect(() => {
    setAnonymousIdentityOpen(false);
    setAnonymousIdentityActive(false);
    setAnonymousIdentityError("");
  }, [anonymousChatId, baseCacheScope]);
  const canInviteGroupMember = selectedChat?.purpose !== "research" && growthCapability("chat.group.invite", 4).available;
  const canRenameGroup = selectedChat?.purpose !== "research" && growthCapability("chat.group.rename", 5).available;
  const canEditDetailGroupName = canRenameGroup && (!selectedChat?.isSpaceGroup || selectedChat.isOwner);
  const equippedRecordShopArtist = currentUserMe?.record_shop_bubbles?.equipped || undefined;
  const pendingMessageAppearance: PendingMessageAppearance = {
    isPermanentVip: currentUserMe?.is_permanent_vip ?? session?.user.is_permanent_vip,
    chatBubbleStyle: currentUserMe?.chat_bubble_style ?? session?.user.chat_bubble_style,
    avatarFrameStyle: currentUserMe?.avatar_frame_style ?? session?.user.avatar_frame_style,
    submissionRound: selectedChat?.purpose === "submission" ? selectedChat.submission?.current_round : undefined,
    submissionVisible: selectedChat?.purpose === "submission" ? false : undefined,
    recordShop: isRecordShopReferenceArtist(equippedRecordShopArtist)
      && !submissionMode && !(currentUserMe?.official ?? session?.user.official) ? recordShopPreviews[equippedRecordShopArtist] : undefined,
  };
  const composerAuthor = (identity: AnonymousPersonaLease | null) => identity
    ? { userId: 0, name: t("square.anonymousUser"), anonymous: true, anonymousPersona: identity.persona }
    : { userId: currentUserId, name: currentUserName, ...pendingMessageAppearance };

  const sendComposerMessage = async (chatId: number, type: number, content: string, clientId: string, {
    identity, replyTo, mentions, resource, receipt, scope = baseCacheScope ?? undefined,
  }: {
    identity: AnonymousPersonaLease | null;
    replyTo?: QuotedMessageDTO | null;
    mentions?: number[];
    resource?: number;
    receipt?: string;
    scope?: string;
  }) => {
    let lease = identity;
    if (lease && lease.expires_at <= Date.now() / 1000) {
      const refreshed = await groupPersona.create();
      if (!refreshed || refreshed.persona.id !== lease.persona.id) throw new Error(t("composer.anonymousUnavailable"));
      lease = refreshed;
    }
    const excerpt = replyTo?.excerpt ? { offset: replyTo.excerpt.offset, text: replyTo.content } : undefined;
    return api.sendMessage(chatId, type, content, replyTo?.message_id, clientId, mentions, resource, receipt, scope, Boolean(lease), lease?.token, excerpt);
  };
  const canManageGroupMutes = Boolean(selectedChat?.type === "group" && selectedChat.purpose !== "submission" && (selectedChat.isOwner || currentUserIsOperator));
  const submissionStatus = selectedChat?.submission?.status;
  const submissionRole = selectedChat?.submissionRole;
  const isSubmissionOriginator = Boolean(
    selectedChat?.purpose === "submission" && selectedChat.submission?.author.user_id === currentUserId,
  );
  const submissionCanSend = !submissionMode || (
    (submissionRole === "author" && (submissionStatus === "draft" || submissionStatus === "revision"))
    || (submissionRole === "reviewer" && submissionStatus === "review")
  );
  const submissionStatusLabel = (status?: SubmissionStatus) => status ? t(`submission.status.${status}` as TranslationKey) : "";
  const selectedChatId = selectedChat && selectedChat.id > 0 ? selectedChat.id : null;
  const scheduleKey = baseCacheScope && selectedChatId && selectedChat?.purpose === "normal"
    ? `sermo:compose-later:${baseCacheScope}:${selectedChatId}` : "";
  const [scheduleModes, setScheduleModes] = useState<Record<string, boolean>>({});
  const restoredMode = useMemo(() => {
    try { return sessionStorage.getItem(scheduleKey) === "1"; } catch { return false; }
  }, [scheduleKey]);
  const scheduling = !!scheduleKey && !anonymousChat && (scheduleModes[scheduleKey] ?? restoredMode);
  // Floating tags sit outside the box measured by the composer's ResizeObserver.
  const composerTagSpace = !messageSelectionMode && (anonymousChat || scheduling) ? 42 : 0;
  const setScheduling = (value: boolean) => {
    setScheduleModes(current => ({ ...current, [scheduleKey]: value }));
    // Reloading a draft in this tab must not silently switch it to send-now.
    try {
      if (value) sessionStorage.setItem(scheduleKey, "1");
      else sessionStorage.removeItem(scheduleKey);
    } catch { /* Keep the mode in memory if storage is unavailable. */ }
  };
  useEffect(() => {
    setOpenInviteChatId(null);
    setReturnedOpenInvite(null);
  }, [selectedChatId]);
  const openInviteReturn = routeSearchParams.get("chronelle_invite");
  useEffect(() => {
    if (!selectedChatId || !openInviteReturn || selectedChat?.purpose !== "normal") return;
    if (openInviteReturn === "new") {
      setOpenInviteChatId(selectedChatId);
    } else {
      const messageId = Number(openInviteReturn);
      if (Number.isSafeInteger(messageId) && messageId > 0) setReturnedOpenInvite({ chatId: selectedChatId, messageId });
    }
    const query = new URLSearchParams(window.location.search);
    query.delete("chronelle_invite");
    navigate({ pathname: location.pathname, search: query.toString() }, { replace: true });
  }, [selectedChatId, selectedChat?.purpose, openInviteReturn, location.pathname, navigate]);
  const weatherScope = session ? `${session.user.space_id}:${session.user.user_id}` : null;
  const weatherScopeRef = useRef(weatherScope);
  weatherScopeRef.current = weatherScope;
  const [weatherPanel, setWeatherPanel] = useState<{ chatId: number; scope: string; messageId?: number } | null>(null);
  useEffect(() => setWeatherPanel(null), [selectedChatId, weatherScope]);
  const [weatherRevision, setWeatherRevision] = useState(0);
  const refreshChatWeather = () => setWeatherRevision(previous => previous + 1);
  const myWeatherCity = currentUserMe && currentUserMe.user_id === currentUserId ? currentUserMe.home_city : null;
  const threadVoicePlayer = useThreadVoicePlayback(
    selectedChat && !isClosingChatView ? `${cacheScope}:${selectedChat.id}` : undefined,
    voicePreviewAudioRef,
  );
  const canInviteSubmissionAuthors = Boolean(
    selectedChat?.purpose === "submission"
      && isSubmissionOriginator
      && selectedChat.id > 0,
  );
  const canInviteSubmissionReviewers = Boolean(
    selectedChat?.purpose === "submission" && submissionRole === "reviewer" && selectedChat.id > 0,
  );
  const canManageSubmissionMembers = canInviteSubmissionAuthors || canInviteSubmissionReviewers;
  const selectedChatIdRef = useRef<number | null>(selectedChatId);
  const canReplyToMedia = Boolean(selectedChatId && submissionCanSend && !messageSelectionMode);
  const quoteSharedMedia = useCallback((message: ChatMessage) => {
    if (selectedChatIdRef.current === selectedChatId) startReplyRef.current(message, 'chat');
  }, [selectedChatId]);
  const quotePinnedMedia = useCallback((message: ChatMessage) => {
    if (selectedChatIdRef.current === selectedChatId) startReplyRef.current(message, 'pinned');
  }, [selectedChatId]);
  selectedChatIdRef.current = selectedChatId;
  useEffect(() => () => stopStillfolioPicker.current?.(), [selectedChatId, pockloScope]);
  const selectedDirectPeer = useMemo<TinyUserDTO | null>(() => {
    if (!selectedChat || selectedChat.type !== "direct") return null;
    const member = selectedChat.detail.members.find((item) => !item.isSelf);
    return member ? { user_id: member.userId, name: member.name, avatar_uri: member.avatarUri } : null;
  }, [selectedChat]);
  const mentionCandidates = useMemo(() => {
    if (!selectedChat || selectedChat.type !== "group" || mentionSearch === null) return [];
    const query = mentionSearch.toLocaleLowerCase(getActiveLocale());
    return selectedChat.detail.members
      .filter((member) => !member.isSelf && (!query || member.name.toLocaleLowerCase(getActiveLocale()).includes(query)))
      .slice(0, 6);
  }, [mentionSearch, selectedChat]);
  useLayoutEffect(() => {
    if (mentionSearch === null || !mobileMentionAnchorRef.current) return;
    const anchor = mobileMentionAnchorRef.current;
    const updateHeight = () => {
      const visibleTop = window.visualViewport?.offsetTop ?? 0;
      const bounds = anchor.getBoundingClientRect();
      setMobileMentionPosition({
        top: bounds.top - 10,
        left: bounds.left,
        width: bounds.width,
        maxHeight: Math.max(48, Math.min(260, Math.floor(bounds.top - visibleTop - 18))),
      });
    };
    updateHeight();
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(updateHeight);
    observer?.observe(anchor);
    window.visualViewport?.addEventListener("resize", updateHeight);
    window.visualViewport?.addEventListener("scroll", updateHeight);
    return () => {
      observer?.disconnect();
      window.visualViewport?.removeEventListener("resize", updateHeight);
      window.visualViewport?.removeEventListener("scroll", updateHeight);
    };
  }, [mentionSearch, composerHeight, visualViewportHeight]);
  const mentionUserIdsForText = (text: string) => {
    return Array.from(text.matchAll(/<@(\d+)>/g), (match) => Number(match[1]));
  };
  const selectMention = (member: Chat["detail"]["members"][number]) => {
    mentionEditorRef.current?.insertMention(member);
  };
  const handleMentionPointerDown = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (event.pointerType !== "touch") return;
    mentionTouchRef.current = { x: event.clientX, y: event.clientY, moved: false };
  };
  const handleMentionPointerMove = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const touch = mentionTouchRef.current;
    if (!touch || event.pointerType !== "touch") return;
    if (Math.hypot(event.clientX - touch.x, event.clientY - touch.y) > 8) touch.moved = true;
  };
  const handleMentionPointerUp = (event: ReactPointerEvent<HTMLButtonElement>, member: Chat["detail"]["members"][number]) => {
    if (event.pointerType !== "touch") return;
    const touch = mentionTouchRef.current;
    mentionTouchRef.current = null;
    suppressMentionClickUntilRef.current = performance.now() + 500;
    if (touch && !touch.moved) selectMention(member);
  };
  const mentionGroupMember = (userId: number) => {
    if (!selectedChat || selectedChat.type !== "group") return;
    const member = selectedChat.detail.members.find((item) => item.userId === userId && !item.isSelf);
    if (!member) return;
    mentionEditorRef.current?.insertMention(member);
  };
  const profileDrawerSeed = useMemo(() => {
    if (profileDrawerUserId === null) return null;
    for (const chat of chats) {
      const member = chat.detail.members.find((item) => item.userId === profileDrawerUserId);
      if (member) {
        return {
          user_id: member.userId,
          name: member.name,
          avatar_uri: member.avatarUri,
          is_alive: chat.type === "direct" ? chat.online : undefined,
        };
      }
    }
    return null;
  }, [chats, profileDrawerUserId]);

  const displayedChat = selectedChat ?? (isClosingChatView ? closingChatSnapshot : null);
  useEffect(() => {
    setPhotoEditor(current => current && current.chatId === selectedChat?.id
      && current.scope === `${session?.user.space_id}:${session?.user.user_id}` ? current : null);
  }, [selectedChat?.id, session?.user.space_id, session?.user.user_id]);
  const displayedDirectPeer = displayedChat?.type === "direct" ? displayedChat.detail.members.find((member) => !member.isSelf) : undefined;
  const chronelleDetailsPeerId = selectedChat?.type === "direct" && selectedChat.purpose !== "submission"
    ? selectedChat.detail.members.find(member => !member.isSelf)?.userId : undefined;
  const { data: chatCalendar, loading: calendarLoading } = useChatCalendarAvailability(displayedChat?.purpose === "normal" ? displayedDirectPeer?.userId : undefined);
  const { actions: preferredQuickActions } = useChatQuickActions(`${session?.user.space_id}:${currentUserId}`, displayedChat?.type === "direct" ? "direct" : "group");
  const copySuggestions = useGroupCopySuggestions(displayedChat?.type === "group" && displayedChat.purpose !== "submission" ? displayedChat.id : undefined, currentUserId);
  const [quickActionsExpanded, setQuickActionsExpanded] = useState(false);
  const [groupCopyOpen, setGroupCopyOpen] = useState(false);
  useEffect(() => { setQuickActionsExpanded(false); setGroupCopyOpen(false); }, [displayedChat?.id, currentUserId]);
  useEffect(() => { setQuickActionsExpanded(false); }, [shortComposerLayout]);
  const routeChatId = useMemo(() => {
    if (!activeChatRouteValue) return null;
    const numericChatId = Number(activeChatRouteValue);
    return Number.isInteger(numericChatId) && numericChatId > 0 ? numericChatId : null;
  }, [activeChatRouteValue]);
  const selectedMessages = useMemo(
    () => (displayedChat ? sortMessages(messages[displayedChat.id] ?? []) : []),
    [displayedChat, messages]
  );
  const newMessageNoticeKey = baseCacheScope && selectedChatId ? `${baseCacheScope}:${selectedChatId}` : "";
  const newMessageCount = newMessageNotice?.key === newMessageNoticeKey ? newMessageNotice.count : 0;

  useLayoutEffect(() => {
    if (newMessagesRef.current.key !== newMessageNoticeKey) {
      newMessagesRef.current = {
        key: newMessageNoticeKey,
        latestKnownId: typeof selectedChat?.previewMessageId === "number" ? selectedChat.previewMessageId : 0,
        pending: new Map(),
      };
      setNewMessageNotice(null);
    }
    if (!hasNewerMessagesRef.current) {
      const notice = newMessagesRef.current;
      for (const message of selectedMessages) {
        if (typeof message.id === "number") notice.latestKnownId = Math.max(notice.latestKnownId, message.id);
      }
    }
  }, [newMessageNoticeKey, selectedChat?.previewMessageId, selectedMessages, hasNewerMessages]);

  const clearNewMessageNotice = () => {
    const notice = newMessagesRef.current;
    if (notice.key !== newMessageNoticeKey || !notice.pending.size) return;
    notice.pending.clear();
    setNewMessageNotice(null);
  };

  const trackNewMessages = (
    arrivals: ChatMessage[],
    updates: ChatMessage[] = [],
    removed: { chatId: number; messageId: number }[] = [],
  ) => {
    const notice = newMessagesRef.current;
    if (!newMessageNoticeKey || notice.key !== newMessageNoticeKey) return;
    const previousCount = notice.pending.size;
    for (const message of arrivals) {
      if (message.from === "other" && typeof message.id === "number") notice.pending.set(message.id, message);
    }
    for (const message of updates) {
      if (typeof message.id === "number" && notice.pending.has(message.id)) notice.pending.set(message.id, message);
    }
    for (const item of removed) {
      if (item.chatId === selectedChatId) notice.pending.delete(item.messageId);
    }
    if (notice.pending.size !== previousCount) {
      setNewMessageNotice(notice.pending.size ? { key: notice.key, count: notice.pending.size } : null);
    }
  };

  const activeWeatherPanel = weatherPanel?.chatId === selectedChatId && weatherPanel.scope === weatherScope ? weatherPanel : null;
  const openWeatherPanel = (messageId?: number) => {
    if (selectedChatId && weatherScope) setWeatherPanel({ chatId: selectedChatId, scope: weatherScope, messageId });
  };
  const latestWeatherRequest = selectedMessages.filter(message => isWeatherCityRequest(message) && message.from === "self").pop();
  const personalChatBackgroundTheme = currentUserMe?.chat_background_theme ?? "default";
  const sharedGroupBackground = selectedChat?.type === "group" && !selectedChat.usePersonalBackground
    ? selectedChat.groupBackgroundTheme : null;
  const preferredChatBackgroundTheme = sharedGroupBackground && !isWeatherBackgroundStyle(sharedGroupBackground)
    ? sharedGroupBackground : personalChatBackgroundTheme;
  const weatherSettingsEnabled = !submissionMode && isWeatherBackgroundStyle(preferredChatBackgroundTheme);
  const weatherCityState = useChatWeatherCity(pageActive && weatherSettingsEnabled ? selectedChatId : null, weatherScope,
    showChatWallpaper && !christmasOverridesBackground,
    `${weatherRevision}:${latestWeatherRequest?.id}:${latestWeatherRequest?.payload?.weather_city_status}:${myWeatherCity?.id}`);
  const weatherReport = weatherCityState?.report ?? null;
  const chatWeather = weatherReport?.weather ?? null;
  const weatherCityLabel = weatherReport?.city?.city || weatherReport?.city?.region;

  const finishWeatherChange = (panel: NonNullable<typeof weatherPanel>, dto?: ChatMessageDTO, responseDto?: ChatMessageDTO) => {
    if (weatherScopeRef.current !== panel.scope) return;
    if (dto) {
      const message = mapChatMessage(dto, currentUserId);
      const items = [{ chatId: panel.chatId, message, updated: message.payload?.weather_city_status !== "pending" }];
      if (responseDto) {
        items.push({ chatId: panel.chatId, message: mapChatMessage(responseDto, currentUserId), updated: false });
        const thread = messagesByChatRef.current[panel.chatId] ?? [];
        if (selectedChatIdRef.current === panel.chatId && !hasNewerMessagesRef.current
          && (thread[thread.length - 1]?.id === message.id || isNearThreadBottom(messageScrollRef.current))) {
          stickToBottomRef.current = true;
        }
      }
      setMessages(previous => ({ ...previous, [panel.chatId]: mergeMessages(previous[panel.chatId] ?? [], items.map(item => item.message)) }));
      setChats(previous => sortChats(previous.map(chat => chat.id === panel.chatId
        ? { ...chat, ...latestChatListPreview(items, chat, formatChatListTime) } : chat)));
    }
    refreshChatWeather();
    setWeatherPanel(previous => previous === panel ? null : previous);
  };
  const saveWeatherCity = async (panel: NonNullable<typeof weatherPanel>, source: ChatWeatherCity["source"], cityId?: string) => {
    await api.setChatWeatherCity(panel.chatId, { source, city_id: cityId }, panel.scope);
    finishWeatherChange(panel);
  };
  const requestWeatherCity = async (panel: NonNullable<typeof weatherPanel>) => {
    const result = await api.requestChatWeatherCity(panel.chatId, panel.scope);
    finishWeatherChange(panel, result.message);
    if (weatherScopeRef.current === panel.scope && selectedChatIdRef.current === panel.chatId) {
      stickToBottomRef.current = true;
      showToast(t("weather.chat.requestSent"));
    }
  };
  const respondWeatherCity = async (panel: NonNullable<typeof weatherPanel>, messageId: number, reply: ChatWeatherReply) => {
    const result = await api.respondToChatWeatherCity(panel.chatId, messageId, reply, panel.scope);
    finishWeatherChange(panel, result.message, result.response_message);
  };
  const declineWeatherRequest = async (messageId: number) => {
    if (!selectedChatId || !weatherScope) return;
    await respondWeatherCity({ chatId: selectedChatId, scope: weatherScope, messageId }, messageId, { action: "decline" });
  };
  const orderedPinnedMessages = useMemo(
    () => pinnedScope === `${currentUserId}:${displayedChat?.id}` ? [...pinnedMessages].sort((left, right) => right.pinned_at - left.pinned_at || right.pin_id - left.pin_id) : [],
    [pinnedMessages, pinnedScope, currentUserId, displayedChat?.id]
  );
  const canManagePinnedMessages = Boolean(selectedChat);

  useLayoutEffect(() => { setPinnedMessages([]); setPinnedScope(`${currentUserId}:${selectedChat?.id}`); setPinnedDrawerOpen(false); }, [currentUserId, selectedChat?.id]);

  useEffect(() => {
    if (!selectedChat) {
      setPinnedMessages([]);
      return;
    }
    if (!pageActive) return;
    const controller = new AbortController();
    let syncing = false;
    const sync = () => {
      if (syncing || controller.signal.aborted) return;
      syncing = true;
      api.getPinnedMessages(selectedChat.id, controller.signal)
        .then((items) => { if (!controller.signal.aborted) { setPinnedMessages(items); setPinnedScope(`${currentUserId}:${selectedChat.id}`); } })
        .catch(() => undefined)
        .finally(() => {
          syncing = false;
          if (!controller.signal.aborted) setPinnedLoadedScope(`${currentUserId}:${selectedChat.id}`);
        });
    };
    sync();
    const interval = window.setInterval(sync, 5000);
    return () => {
      controller.abort();
      window.clearInterval(interval);
    };
  }, [historyReloadVersion, pageActive, selectedChat?.id, currentUserId]);

  useEffect(() => {
    setReplyTarget(null);
    setMessageSelectionMode(false);
    setSelectedMessageClientIds([]);
    setBatchDeleteConfirmOpen(false);
  }, [selectedChat?.id]);

  useEffect(() => {
    const scheduledFrames = new Set<number>();
    const scheduledTimers = new Set<number>();
    const highlightedElements = new Set<HTMLElement>();

    const clearScheduledReveal = () => {
      scheduledFrames.forEach((frame) => window.cancelAnimationFrame(frame));
      scheduledFrames.clear();
      scheduledTimers.forEach((timer) => window.clearTimeout(timer));
      scheduledTimers.clear();
      highlightedElements.forEach((element) => element.classList.remove("is-reply-target"));
      highlightedElements.clear();
    };

    const findMessageElement = (messageId: number) => (
      messageScrollRef.current?.querySelector<HTMLElement>(`[data-message-id="${messageId}"]`) ?? null
    );

    const alignMountedMessage = (messageId: number) => {
      const scroller = messageScrollRef.current;
      const element = findMessageElement(messageId);
      if (!scroller || !element) return null;

      const scrollerRect = scroller.getBoundingClientRect();
      const elementRect = element.getBoundingClientRect();
      const viewportCenter = scrollerRect.top + scroller.clientTop + scroller.clientHeight / 2;
      const elementCenter = elementRect.top + elementRect.height / 2;
      const desiredScrollTop = Math.max(
        0,
        Math.min(
          scroller.scrollTop + elementCenter - viewportCenter,
          scroller.scrollHeight - scroller.clientHeight
        )
      );
      const movement = desiredScrollTop - scroller.scrollTop;
      if (Math.abs(movement) > 0.5) scroller.scrollTo({ top: desiredScrollTop, behavior: "auto" });
      return { element, movement };
    };

    const scheduleExactReveal = (messageId: number) => {
      clearScheduledReveal();
      const requestId = messageRevealRequestRef.current + 1;
      messageRevealRequestRef.current = requestId;
      let attempts = 0;
      let stableFrames = 0;

      const scheduleFrame = (callback: () => void) => {
        const frame = window.requestAnimationFrame(() => {
          scheduledFrames.delete(frame);
          callback();
        });
        scheduledFrames.add(frame);
      };

      const settle = () => {
        if (messageRevealRequestRef.current !== requestId) return;
        attempts += 1;

        const groupIndex = messageGroupIndexRef.current.get(messageId);
        const aligned = alignMountedMessage(messageId);
        if (!aligned) {
          if (groupIndex !== undefined && (attempts === 1 || attempts % 4 === 0)) {
            virtualMessageListRef.current?.scrollToIndex(groupIndex, "center", "auto");
          }
          if (attempts < 48) scheduleFrame(settle);
          return;
        }

        stableFrames = Math.abs(aligned.movement) <= 1 ? stableFrames + 1 : 0;
        if (stableFrames < 4 && attempts < 48) {
          scheduleFrame(settle);
          return;
        }

        aligned.element.classList.add("is-reply-target");
        highlightedElements.add(aligned.element);
        const highlightTimer = window.setTimeout(() => {
          scheduledTimers.delete(highlightTimer);
          aligned.element.classList.remove("is-reply-target");
          highlightedElements.delete(aligned.element);
        }, 1200);
        scheduledTimers.add(highlightTimer);

        // Virtual rows can be remeasured after media or fonts settle. Recheck briefly
        // so the requested message, rather than only its group, remains centered.
        [160, 520].forEach((delay) => {
          const timer = window.setTimeout(() => {
            scheduledTimers.delete(timer);
            if (messageRevealRequestRef.current === requestId) alignMountedMessage(messageId);
          }, delay);
          scheduledTimers.add(timer);
        });
      };

      const groupIndex = messageGroupIndexRef.current.get(messageId);
      if (groupIndex !== undefined) virtualMessageListRef.current?.scrollToIndex(groupIndex, "center", "auto");
      scheduleFrame(settle);
    };

    const revealElement = (messageId: number) => {
      if (!findMessageElement(messageId) && messageGroupIndexRef.current.get(messageId) === undefined) return false;
      scheduleExactReveal(messageId);
      return true;
    };

    const reveal = (event: Event) => {
      const detail = (event as CustomEvent<{ chatId?: number; messageId?: number }>).detail;
      const messageId = Number(detail?.messageId);
      if (!selectedChat || (detail?.chatId !== undefined && detail.chatId !== selectedChat.id) ||
        !Number.isSafeInteger(messageId) || messageId <= 0 || revealElement(messageId)) return;

      const chatId = selectedChat.id;
      const requestId = ++messageRevealRequestRef.current;
      clearScheduledReveal();
      const pageSize = MESSAGE_PAGE_SIZE;
      const isCurrentReveal = () => selectedChatIdRef.current === chatId && messageRevealRequestRef.current === requestId;
      void Promise.all([
        api.getMessages({ chat_id: chatId, limit: pageSize + 1, before: messageId + 1 }),
        api.getMessages({ chat_id: chatId, limit: pageSize + 1, after: messageId }),
      ])
        .then(([olderRows, newerRows]) => {
          if (!isCurrentReveal()) return;
          const loaded = sortMessages(
            [...olderRows.slice(0, pageSize), ...newerRows.slice(0, pageSize)]
              .map((row) => mapChatMessage(row, currentUserId))
          );
          if (!loaded.some((message) => message.id === messageId)) {
            setPageError(t("message.locateOriginalFailed"));
            return;
          }
          setMessages((current) => ({ ...current, [chatId]: loaded }));
          setHasOlderMessages(olderRows.length > pageSize);
          hasNewerMessagesRef.current = newerRows.length > pageSize;
          setHasNewerMessages(newerRows.length > pageSize);
          stickToBottomRef.current = false;
          scheduleExactReveal(messageId);
        })
        .catch(() => {
          if (isCurrentReveal()) setPageError(t("message.locateOriginalFailed"));
        });
    };

    window.addEventListener("sermo:reveal-message", reveal);
    return () => {
      messageRevealRequestRef.current += 1;
      clearScheduledReveal();
      window.removeEventListener("sermo:reveal-message", reveal);
    };
  }, [currentUserId, selectedChat?.id]);

  const located=useRef("");
  useEffect(()=>{
    const messageId=Number(new URLSearchParams(location.search).get("locate"));
    if(!selectedChat||!Number.isSafeInteger(messageId)||messageId<=0||located.current===location.key||viewState!=="ready")return;
    const chatId=selectedChat.id;
    const timer=setTimeout(()=>{
      located.current=location.key;
      window.dispatchEvent(new CustomEvent("sermo:reveal-message",{detail:{chatId,messageId}}));
    },150);
    return ()=>clearTimeout(timer);
  },[location.key,location.search,selectedChat?.id,viewState]);

  const redirectToChatListWithNotice = (message: string, blockedChatId?: number) => {
    setDetailsSheetOpen(false);
    setMessageMenu(null);
    setClosingChatSnapshot(null);
    setIsClosingChatView(false);
    setHasOlderMessages(false);
    hasNewerMessagesRef.current = false;
    setHasNewerMessages(false);
    setOlderState("idle");
    setNewerState("idle");
    setPageError(null);

    if (blockedChatId) {
      setMessages((current) => {
        if (!(blockedChatId in current)) return current;
        const next = { ...current };
        delete next[blockedChatId];
        return next;
      });
      setChats((current) => {
        const next = current.filter((chat) => chat.id !== blockedChatId);
        if (next.length !== current.length && cacheScope) {
          void chatCache.persistChatList(cacheScope, next);
        }
        return next;
      });
    }

    navigate(listPath, {
      replace: true,
      state: {
        chatAccessError: message,
      },
    });
  };

  useEffect(() => {
    if (!activeChatRouteValue) return;
    if (!routeChatId) {
      redirectToChatListWithNotice(t("chat.invalidLink"));
      return;
    }
    if (selectedChat || viewState === "idle" || viewState === "loading") return;
    if (embeddedChat) return;
    redirectToChatListWithNotice(pageError ?? t("chat.accessDenied"), routeChatId);
  }, [activeChatRouteValue, routeChatId, selectedChat, viewState, pageError]);

  useEffect(() => {
    if (!DEBUG_CHAT_SEND) return;
    console.log("[chat-close] location", location.pathname);
  }, [location.pathname]);

  useEffect(() => {
    if (selectedChat) {
      setClosingChatSnapshot(null);
      setIsClosingChatView(false);
    }
  }, [selectedChat]);

  useEffect(() => {
    return () => {
      recordingAttemptRef.current += 1;
      recordingCancelledRef.current = true;
      resetVoiceComposer();
    };
  }, []);

  useEffect(() => {
    recordingAttemptRef.current += 1;
    recordingCancelledRef.current = true;
    if (mediaRecorderRef.current?.state === "recording") {
      mediaRecorderRef.current.stop();
    }
    resetVoiceComposer();
  }, [selectedChat?.id]);

  const loadMoreMessageSearchResults = async () => {
    if (!selectedChat || !messageSearchHasMore || messageSearchNextBefore === null || messageSearchState === "loading-more") return;
    setMessageSearchState("loading-more");
    try {
      const response = await api.searchMessages({
        chat_id: selectedChat.id,
        limit: 30,
        keyword: messageSearchKeyword.trim() || undefined,
        type: messageSearchType ?? undefined,
        before: messageSearchNextBefore,
      });
      setMessageSearchResults((current) => {
        const known = new Set(current.map((message) => message.message_id));
        return [...current, ...response.items.filter((message) => message.type !== MESSAGE_TYPE_SYSTEM && !known.has(message.message_id))];
      });
      setMessageSearchHasMore(response.has_more);
      setMessageSearchNextBefore(response.next_before);
      setMessageSearchTotal(response.total_count);
      setMessageSearchState("idle");
    } catch {
      setMessageSearchState("error");
    }
  };

  useEffect(() => {
    if (!messageSearchOpen || !selectedChat) return;
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => {
      setMessageSearchState("loading");
      api.searchMessages({
        chat_id: selectedChat.id,
        limit: 30,
        keyword: messageSearchKeyword.trim() || undefined,
        type: messageSearchType ?? undefined,
      }, controller.signal)
        .then((response) => {
          setMessageSearchResults(response.items.filter((message) => message.type !== MESSAGE_TYPE_SYSTEM));
          setMessageSearchHasMore(response.has_more);
          setMessageSearchNextBefore(response.next_before);
          setMessageSearchTotal(response.total_count);
          setMessageSearchState("idle");
        })
        .catch((error) => {
          if ((error as Error).name !== "AbortError") setMessageSearchState("error");
        });
    }, 220);
    return () => {
      window.clearTimeout(timeoutId);
      controller.abort();
    };
  }, [historyReloadVersion, messageSearchKeyword, messageSearchOpen, messageSearchType, selectedChat?.id]);

  useEffect(() => {
    const sentinel = messageSearchLoadMoreRef.current;
    const scrollRoot = messageSearchPanelRef.current?.closest(".drawer-body");
    if (!messageSearchOpen || !sentinel || !scrollRoot || !messageSearchHasMore || messageSearchState === "loading" || messageSearchState === "loading-more") return;
    const observer = new IntersectionObserver((entries) => {
      if (entries[0]?.isIntersecting) void loadMoreMessageSearchResults();
    }, { root: scrollRoot, rootMargin: "360px 0px" });
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [messageSearchHasMore, messageSearchOpen, messageSearchResults.length, messageSearchState]);

  useEffect(() => {
    const scrollRoot = messageSearchPanelRef.current?.closest(".drawer-body");
    if (!messageSearchOpen || !scrollRoot) return;
    const update = () => setMessageSearchShowScrollTop(scrollRoot.scrollTop > 320);
    update();
    scrollRoot.addEventListener("scroll", update, { passive: true });
    return () => scrollRoot.removeEventListener("scroll", update);
  }, [messageSearchOpen]);

  useEffect(() => {
    if (!messageSearchCalendarOpen || !selectedChat) return;
    const controller = new AbortController();
    setMessageSearchCalendarLoading(true);
    void api.getMessageSearchCalendar(selectedChat.id, messageSearchCalendarMonth.year, messageSearchCalendarMonth.month, controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return;
        setMessageSearchCalendar(data);
        const initialLoad = messageSearchCalendarInitialLoadRef.current;
        messageSearchCalendarInitialLoadRef.current = false;
        const latest = data.range?.latest_date;
        const viewedMonth = `${messageSearchCalendarMonth.year}-${String(messageSearchCalendarMonth.month).padStart(2, "0")}`;
        if (initialLoad && !data.days.some((day) => day.date.startsWith(viewedMonth)) && latest && !latest.startsWith(viewedMonth)) {
          const [year, month] = latest.split("-").map(Number);
          setMessageSearchCalendarMonth({ year, month });
        }
      })
      .catch((error) => {
        if ((error as Error).name !== "AbortError") setMessageSearchCalendar(null);
      })
      .finally(() => {
        if (!controller.signal.aborted) setMessageSearchCalendarLoading(false);
      });
    return () => controller.abort();
  }, [messageSearchCalendarOpen, messageSearchCalendarMonth, selectedChat?.id]);

  const revealMessageFromSearch = (messageId: number) => {
    setMessageSearchPreview(null);
    setMessageSearchCalendarOpen(false);
    closeChatSearchDrawers();
    window.setTimeout(() => window.dispatchEvent(new CustomEvent("sermo:reveal-message", { detail: { messageId } })), 240);
  };

  const messageSearchMediaResults = messageSearchResults.filter((message) => (
    message.type === MESSAGE_TYPE_IMAGE || message.type === MESSAGE_TYPE_VIDEO
  ));
  const messageSearchPreviewIndex = messageSearchPreview && messageSearchPreview.chatId === selectedChatId
    ? messageSearchMediaResults.findIndex((message) => message.message_id === messageSearchPreview.messageId) : -1;
  const searchPreviewSource = messageSearchMediaResults[messageSearchPreviewIndex];
  const openMessageSearchMedia = (messageId: number) => {
    if (selectedChatId) setMessageSearchPreview({chatId: selectedChatId, messageId});
  };
  const messageSearchMediaItems: MediaResourceGridItem[] = messageSearchMediaResults.map((message) => ({
    id: message.message_id,
    kind: message.type === MESSAGE_TYPE_VIDEO ? "video" : "image",
    uri: message.payload?.uri || "",
    thumbnailUri: message.payload?.thumbnail_uri,
    createdAt: message.created_at,
    durationSeconds: message.payload?.duration_seconds ?? message.payload?.video_metadata?.duration_seconds,
    label: message.payload?.file_name || message.user.name,
  }));

  const closeMessageSearchPreview = () => {
    const message = searchPreviewSource;
    setMessageSearchPreview(null);
    if (!message) return;
    setMessageSearchHighlightId(message.message_id);
    window.setTimeout(() => {
      recordChatLayout("action", { kind: 2 });
      document.querySelector(`[data-resource-id="${message.message_id}"]`)?.scrollIntoView({ block: "center", behavior: "smooth" });
    }, 80);
    window.setTimeout(() => setMessageSearchHighlightId((current) => current === message.message_id ? null : current), 1800);
  };

  useEffect(() => {
    if (!detailsSheetOpen) return;
    setDetailMemberLimit(CHAT_DETAIL_MEMBER_PAGE_SIZE);
  }, [detailsSheetOpen, selectedChat?.id]);

  useEffect(() => {
    if (!detailsSheetOpen || !selectedChat) {
      setHistoryRecoveryStatus(null);
      return;
    }
    const controller = new AbortController();
    api.getChatHistoryRecoveryStatus(selectedChat.id, controller.signal)
      .then(setHistoryRecoveryStatus)
      .catch(() => setHistoryRecoveryStatus(null));
    return () => controller.abort();
  }, [detailsSheetOpen, historyReloadVersion, selectedChat?.id]);

  useEffect(() => {
    const submissionPickerOpen = chatMemberPickerOpen
      && (chatMemberPickerMode === "submission-author" || chatMemberPickerMode === "submission-reviewer");
    if ((!detailsSheetOpen && !submissionPickerOpen) || selectedChat?.purpose !== "submission" || !canManageSubmissionMembers) {
      setSubmissionInvites([]);
      return;
    }
    const controller = new AbortController();
    api.getSubmissionInvites(selectedChat.id, controller.signal).then(setSubmissionInvites).catch(() => setSubmissionInvites([]));
    return () => controller.abort();
  }, [canManageSubmissionMembers, chatMemberPickerMode, chatMemberPickerOpen, detailsSheetOpen, selectedChat?.id, selectedChat?.purpose]);


  useEffect(() => {
    return;
  }, []);

  useEffect(() => {
    if (!DEBUG_CHAT_SEND || !selectedChat) return;
    console.log("[chat] selectedMessages", {
      chatId: selectedChat.id,
      count: selectedMessages.length,
      items: selectedMessages.map((message) => ({
        id: message.id,
        clientId: message.clientId,
        status: message.status,
        text: message.text,
      })),
    });
  }, [selectedChat, selectedMessages]);

  const messageGroups = useMemo(() => buildMessageGroups(selectedMessages, false, chatDateMagic), [selectedMessages, chatDateMagic, t]);
  const openConversationMedia = (uris: string[], index: number, metadata: Array<ImageMetadataDTO | null>, messageIds: Array<number | null>) => {
    const id = messageIds[index];
    const items: ChatPreviewImage[] = selectedMessages.flatMap(message => {
      if (typeof message.id !== "number" || !message.payload?.uri || (message.kind !== "image" && message.kind !== "video")) return [];
      return [{
        uri: message.payload.uri, kind: message.kind, messageId: message.id, sourceMessage: forwardPreviewMessage(message),
        posterUri: message.payload.thumbnail_uri, createdAt: message.createdAt,
        metadata: message.kind === "video" ? message.payload.video_metadata : message.payload.image_metadata,
        owner: {user_id: message.userId ?? 0, name: message.name, avatar_uri: message.avatarUri, avatar_cache_key: message.avatarCacheKey},
      }];
    });
    const mediaIndex = id != null ? items.findIndex(item => item.messageId === id) : -1;
    setImagePreview({
      chatId: selectedChat?.id, uris, metadata, messageIds,
      index: mediaIndex >= 0 ? mediaIndex : index,
      mixedMedia: mediaIndex >= 0 ? items : undefined,
    });
  };

  messageGroupIndexRef.current = new Map(
    messageGroups.flatMap((group, groupIndex) => group.messages.flatMap((message) => (
      typeof message.id === "number" ? [[message.id, groupIndex] as const] : []
    )))
  );

  const closeChatView = () => {
    threadVoicePlayer.stop();
    voicePreviewAudioRef.current?.pause();
    if (embeddedChat) { embeddedChat.onClose(); return; }
    if (!window.matchMedia("(max-width: 719px)").matches || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setDetailsSheetOpen(false);
      setMessageMenu(null);
      setIsClosingChatView(false);
      setClosingChatSnapshot(null);
      navigate(listPath);
      return;
    }
    if (!selectedChat) {
      if (DEBUG_CHAT_SEND) {
        console.log("[chat-close] no selectedChat, navigate immediately");
      }
      navigate(listPath);
      return;
    }

    if (DEBUG_CHAT_SEND) {
      console.log("[chat-close] start closing", {
        chatId: selectedChat.id,
      });
    }
    setDetailsSheetOpen(false);
    setMessageMenu(null);
    setClosingChatSnapshot(selectedChat);
    setIsClosingChatView(true);
  };

  useEffect(() => {
    if (!selectedChatId || !cacheScope) return;
    const controller = new AbortController();
    setOlderState("idle");
    historyPagingIntentRef.current.reset();
    historyTouchYRef.current = null;
    setNewerState("idle");
    setHasOlderMessages(false);
    hasNewerMessagesRef.current = false;
    setHasNewerMessages(false);

    const restoreScroll = (releaseAnchor = false) => {
      requestAnimationFrame(() => requestAnimationFrame(() => {
        const element = messageScrollRef.current;
        if (!element) return;
        scrollThreadToBottom(element, virtualMessageListRef, true);
        stickToBottomRef.current = true;
        if (releaseAnchor) {
          window.setTimeout(() => {
            if (initialBottomAnchorRef.current === selectedChatId) {
              initialBottomAnchorRef.current = null;
            }
          }, 180);
        }
      }));
    };

    initialBottomAnchorRef.current = selectedChatId;

    let restoredThread = chatCache.getThread(cacheScope, selectedChatId);
    if (restoredThread?.messages.length) {
      setMessages((current) => ({
        ...current,
        [selectedChatId]: mergeMessages(restoredThread?.messages ?? [], current[selectedChatId] ?? []),
      }));
      setHasOlderMessages(restoredThread.hasOlderMessages);
      restoreScroll();
    }

    const loadLatestMessages = async () => {
      try {
        if (!restoredThread) {
          restoredThread = await chatCache.hydrateThread(cacheScope, selectedChatId);
          if (controller.signal.aborted) return;
          if (restoredThread?.messages.length) {
            setMessages((current) => ({
              ...current,
              [selectedChatId]: mergeMessages(restoredThread?.messages ?? [], current[selectedChatId] ?? []),
            }));
            setHasOlderMessages(restoredThread.hasOlderMessages);
            restoreScroll();
          }
        }

        const beforeRequest = messagesByChatRef.current[selectedChatId] ?? restoredThread?.messages ?? [];
        const rows = await api.getMessages(
          {
            chat_id: selectedChatId,
            limit: MESSAGE_PAGE_SIZE + 1,
          },
          controller.signal
        );
        recordChatHealth(cacheScope, true);
        const normalized = sortMessages(rows.slice(0, MESSAGE_PAGE_SIZE).map((row) => mapChatMessage(row, currentUserId)));
        let cachedMessages = restoredThread?.messages ?? [];
        const cachedIds = latestWindowOverlaps(cachedMessages, normalized)
          ? cachedMessages.flatMap((message) => (typeof message.id === "number" ? [message.id] : []))
          : [];
        const reconciledDeletedIds = new Set<number>();
        for (let index = 0; index < cachedIds.length; index += 50) {
          const result = await api.reconcileMessages(selectedChatId, cachedIds.slice(index, index + 50));
          result.deleted_message_ids.forEach((messageId) => reconciledDeletedIds.add(messageId));
        }
        if (reconciledDeletedIds.size) {
          cachedMessages
            .filter((message) => typeof message.id === "number" && reconciledDeletedIds.has(message.id))
            .forEach((message) => purgeCachedMedia([message.payload?.uri, message.payload?.thumbnail_uri]));
          cachedMessages = cachedMessages.filter((message) => typeof message.id !== "number" || !reconciledDeletedIds.has(message.id));
        }
        if (controller.signal.aborted) return;
        const mergedMessages = mergeMessages([], latestWindowCandidates(cachedMessages, normalized));
        if (DEBUG_CHAT_SEND) {
          console.log("[chat] loadLatestMessages response", {
            chatId: selectedChatId,
            normalized: normalized.map((message) => ({
              id: message.id,
              clientId: message.clientId,
              status: message.status,
              text: message.text,
            })),
            cachedCount: cachedMessages.length,
            reusedCachedTail: mergedMessages.length > normalized.length,
          });
        }
        setMessages((current) => {
          const currentMessages = (current[selectedChatId] ?? []).filter(message => typeof message.id !== "number" || !reconciledDeletedIds.has(message.id));
          const activeMessages = mergeMessages([], historyLoadCandidates(mergedMessages, beforeRequest, currentMessages));
          if (DEBUG_CHAT_SEND) {
            console.log("[chat] loadLatestMessages merge", {
              chatId: selectedChatId,
              priorCount: currentMessages.length,
              mergedCount: activeMessages.length,
            });
          }
          return {
            ...current,
            [selectedChatId]: activeMessages,
          };
        });
        const hasOlder = rows.length > MESSAGE_PAGE_SIZE;
        setHasOlderMessages(hasOlder);
        restoreScroll(true);
      } catch (apiError) {
        if (initialBottomAnchorRef.current === selectedChatId) {
          initialBottomAnchorRef.current = null;
        }
        if (!controller.signal.aborted) recordChatHealth(cacheScope, false);
        if (isChatAccessBoundaryError(apiError)) {
          redirectToChatListWithNotice(chatAccessBoundaryMessage(apiError), selectedChatId);
          return;
        }
        if (!controller.signal.aborted) {
          const hasLocalMessages = Boolean((messages[selectedChatId] ?? []).length || restoredThread?.messages.length);
          if (!hasLocalMessages) {
            const message = apiError instanceof ApiError ? apiError.message : t("message.loadFailed");
            setPageError(message);
          }
        }
      }
    };

    void loadLatestMessages();
    return () => {
      const element = messageScrollRef.current;
      if (!hasNewerMessagesRef.current) {
        chatCache.updateThreadScroll(cacheScope, selectedChatId, element?.scrollTop ?? 0);
      }
      controller.abort();
      if (initialBottomAnchorRef.current === selectedChatId) {
        initialBottomAnchorRef.current = null;
      }
    };
  }, [cacheScope, currentUserId, historyReloadVersion, selectedChatId]);

  const moveToLatestMessageWindow = async () => {
    if (!selectedChat || !hasNewerMessagesRef.current) return true;
    if (latestWindowRequestRef.current) return latestWindowRequestRef.current;

    const chatId = selectedChat.id;
    const notice = newMessagesRef.current;
    const task = (async () => {
      try {
        setNewerState("loading");
        const rows = await api.getMessages({ chat_id: chatId, limit: MESSAGE_PAGE_SIZE + 1 });
        if (selectedChatIdRef.current !== chatId || notice !== newMessagesRef.current) return false;
        const normalized = sortMessages(
          rows.slice(0, MESSAGE_PAGE_SIZE).map((row) => mapChatMessage(row, currentUserId)),
        );
        const firstLatestId = normalized.reduce(
          (first, message) => typeof message.id === "number" ? Math.min(first, message.id) : first,
          Number.POSITIVE_INFINITY,
        );
        const latestIds = new Set(normalized.map(message => message.id));
        const arrivals = [...notice.pending.entries()]
          .filter(([id]) => (!normalized.length || id >= firstLatestId) && !latestIds.has(id))
          .map(([, message]) => message);
        const existing = messagesByChatRef.current[chatId] ?? [];
        const latestMessages = mergeMessages(mergeMessages([], latestWindowCandidates(existing, normalized)), arrivals);
        const hasOlder = rows.length > MESSAGE_PAGE_SIZE;
        setMessages((current) => ({ ...current, [chatId]: latestMessages }));
        setHasOlderMessages(hasOlder);
        hasNewerMessagesRef.current = false;
        setHasNewerMessages(false);
        if (cacheScope) {
          const snapshot = {
            messages: latestMessages,
            hasOlderMessages: hasOlder,
            hasNewerMessages: false,
            scrollTop: 0,
            updatedAt: Date.now(),
          };
          chatCache.setThread(cacheScope, chatId, snapshot);
          void chatCache.persistThread(cacheScope, chatId, snapshot);
        }
        stickToBottomRef.current = true;
        requestAnimationFrame(() => scrollThreadToBottom(messageScrollRef.current, virtualMessageListRef));
        return true;
      } catch (apiError) {
        if (isChatAccessBoundaryError(apiError)) {
          redirectToChatListWithNotice(chatAccessBoundaryMessage(apiError), chatId);
          return false;
        }
        setPageError(apiError instanceof ApiError ? apiError.message : t("message.historyLoadFailed"));
        return false;
      } finally {
        if (selectedChatIdRef.current === chatId) setNewerState("idle");
      }
    })();
    latestWindowRequestRef.current = task;
    try {
      return await task;
    } finally {
      if (latestWindowRequestRef.current === task) latestWindowRequestRef.current = null;
    }
  };

  const jumpToNewMessages = async () => {
    const chatId = selectedChatId;
    const notice = newMessagesRef.current;
    if (!chatId || !await moveToLatestMessageWindow() || notice !== newMessagesRef.current) return;
    cancelScrollAnimationRef.current?.();
    revealAnimatingRef.current = false;
    const jumpId = ++messageRevealRequestRef.current;
    initialBottomAnchorRef.current = chatId;
    stickToBottomRef.current = true;
    clearNewMessageNotice();

    const settleUntil = performance.now() + 320;
    const settleAtLatest = () => {
      if (notice !== newMessagesRef.current || initialBottomAnchorRef.current !== chatId) return;
      const element = messageScrollRef.current;
      if (!element || messageRevealRequestRef.current !== jumpId) {
        initialBottomAnchorRef.current = null;
        return;
      }
      if (!isNearThreadBottom(element, 2)) scrollThreadToBottom(element, virtualMessageListRef, true);
      if (performance.now() < settleUntil) requestAnimationFrame(settleAtLatest);
      else initialBottomAnchorRef.current = null;
    };
    requestAnimationFrame(settleAtLatest);
  };

  useEffect(() => {
    if (!selectedChat) {
      initialScrollDoneRef.current = null;
      initialBottomAnchorRef.current = null;
      stickToBottomRef.current = true;
      return;
    }

    if (!selectedMessages.length) return;
    if (initialScrollDoneRef.current === selectedChat.id) return;

    scrollThreadToBottom(messageScrollRef.current, virtualMessageListRef);
    initialScrollDoneRef.current = selectedChat.id;
    stickToBottomRef.current = true;
  }, [selectedChat, selectedMessages.length]);

  const receiptTarget = useMemo(() => latestReceiptTarget(selectedMessages),[selectedMessages]);
  useChatRead(messageScrollRef, newMessageNoticeKey, getGestureLockScope(session), selectedChatId,
    pageActive && !hasNewerMessages ? receiptTarget : null, state => {
      setChats(current => current.map(chat => chat.id === state.chat_id ? {...chat,...readFields(chat,state)} : chat));
    });

  useEffect(() => {
    setMessageMenu(null);
    setComposerMoreOpen(false);
    setEmojiPickerOpen(false);
    setEmojiPage(STICKER_MY_PAGE);
    setStickerManagerOpen(false);
  }, [selectedChat?.id]);

  useEffect(() => {
    const mineCache = readTabCache<StickerPageCache<StickerDTO>>(stickerCacheScope, STICKER_MINE_CACHE_KEY);
    const exploreCache = readTabCache<StickerPageCache<StickerAssetDTO>>(stickerCacheScope, STICKER_EXPLORE_CACHE_KEY);
    setStickers(mineCache?.data.items ?? []);
    setMineStickersHasMore(mineCache?.data.hasMore ?? false);
    mineStickerOffsetRef.current = mineCache?.data.nextOffset ?? 0;
    setExploreStickers(exploreCache?.data.items ?? []);
    setFrequentExploreStickerIds(exploreCache?.data.frequentIds ?? []);
    setExploreStickersHasMore(exploreCache?.data.hasMore ?? false);
    exploreStickerOffsetRef.current = exploreCache?.data.nextOffset ?? 0;
  }, [stickerCacheScope]);

  useEffect(() => {
    if (!currentUserId || !stickerCacheScope) {
      setStickers([]);
      setMineStickersHasMore(false);
      mineStickerOffsetRef.current = 0;
      return;
    }
    const cached = readTabCache<StickerPageCache<StickerDTO>>(stickerCacheScope, STICKER_MINE_CACHE_KEY);
    const controller = new AbortController();
    mineStickerRequestRef.current = true;
    setMineStickersLoading(!cached?.data.items.length);
    void api.getStickers(0, STICKER_PAGE_SIZE, controller.signal)
      .then((response) => {
        const preserveCachedPages = Boolean(cached?.data.items.length && cached.data.nextOffset > response.next_offset);
        const items = preserveCachedPages
          ? mergeStickerPage(response.items, cached!.data.items, (item) => item.sticker_id)
          : response.items;
        const hasMore = preserveCachedPages ? cached!.data.hasMore : response.has_more;
        const nextOffset = preserveCachedPages ? cached!.data.nextOffset : response.next_offset;
        setStickers(items);
        setMineStickersHasMore(hasMore);
        mineStickerOffsetRef.current = nextOffset;
        writeTabCache(stickerCacheScope, STICKER_MINE_CACHE_KEY, { items, hasMore, nextOffset });
      })
      .catch(() => undefined)
      .finally(() => {
        mineStickerRequestRef.current = false;
        if (!controller.signal.aborted) setMineStickersLoading(false);
      });
    return () => controller.abort();
  }, [currentUserId, stickerCacheScope]);

  useEffect(() => {
    if (!emojiPickerOpen || emojiPage !== STICKER_EXPLORE_PAGE || !currentUserId || !stickerCacheScope) return;
    const cached = readTabCache<StickerPageCache<StickerAssetDTO>>(stickerCacheScope, STICKER_EXPLORE_CACHE_KEY);
    if (cached && Date.now() - cached.updatedAt < STICKER_CACHE_MAX_AGE) return;
    const controller = new AbortController();
    const requestId = ++exploreStickerUsageRefreshRef.current;
    exploreStickerRequestRef.current = true;
    setExploreStickersLoading(!cached?.data.items.length);
    void api.exploreStickers(0, STICKER_PAGE_SIZE, controller.signal)
      .then((response) => {
        if (controller.signal.aborted || requestId !== exploreStickerUsageRefreshRef.current) return;
        const preserveCachedPages = Boolean(cached?.data.items.length && cached.data.nextOffset > response.next_offset);
        const pageItems = preserveCachedPages
          ? mergeStickerPage(response.items, cached!.data.items, (item) => item.sticker_asset_id)
          : response.items;
        const frequentItems = response.frequent_items ?? [];
        const items = mergeStickerPage(frequentItems, pageItems, (item) => item.sticker_asset_id);
        const frequentIds = frequentItems.map((item) => item.sticker_asset_id);
        const hasMore = preserveCachedPages ? cached!.data.hasMore : response.has_more;
        const nextOffset = preserveCachedPages ? cached!.data.nextOffset : response.next_offset;
        setExploreStickers(items);
        setFrequentExploreStickerIds(frequentIds);
        setExploreStickersHasMore(hasMore);
        exploreStickerOffsetRef.current = nextOffset;
        writeTabCache(stickerCacheScope, STICKER_EXPLORE_CACHE_KEY, { items, hasMore, nextOffset, frequentIds });
      })
      .catch(() => undefined)
      .finally(() => {
        exploreStickerRequestRef.current = false;
        if (!controller.signal.aborted) setExploreStickersLoading(false);
      });
    return () => controller.abort();
  }, [currentUserId, emojiPage, emojiPickerOpen, stickerCacheScope]);

  const loadMoreMineStickers = async () => {
    if (!currentUserId || !mineStickersHasMore || mineStickerRequestRef.current) return;
    mineStickerRequestRef.current = true;
    setMineStickersLoading(true);
    try {
      const response = await api.getStickers(mineStickerOffsetRef.current, STICKER_PAGE_SIZE);
      setStickers((current) => {
        const known = new Set(current.map((item) => item.sticker_id));
        const items = [...current, ...response.items.filter((item) => !known.has(item.sticker_id))];
        writeTabCache(stickerCacheScope, STICKER_MINE_CACHE_KEY, {
          items,
          hasMore: response.has_more,
          nextOffset: response.next_offset,
        });
        return items;
      });
      setMineStickersHasMore(response.has_more);
      mineStickerOffsetRef.current = response.next_offset;
    } catch {
      // Keep the page available so a later scroll can retry transient failures.
    } finally {
      mineStickerRequestRef.current = false;
      setMineStickersLoading(false);
    }
  };

  const loadMoreExploreStickers = async () => {
    if (!currentUserId || !exploreStickersHasMore || exploreStickerRequestRef.current) return;
    exploreStickerRequestRef.current = true;
    setExploreStickersLoading(true);
    try {
      const response = await api.exploreStickers(exploreStickerOffsetRef.current, STICKER_PAGE_SIZE);
      setExploreStickers((current) => {
        const known = new Set(current.map((item) => item.sticker_asset_id));
        const items = [...current, ...response.items.filter((item) => !known.has(item.sticker_asset_id))];
        writeTabCache(stickerCacheScope, STICKER_EXPLORE_CACHE_KEY, {
          items,
          hasMore: response.has_more,
          nextOffset: response.next_offset,
          frequentIds: frequentExploreStickerIds,
        });
        return items;
      });
      setExploreStickersHasMore(response.has_more);
      exploreStickerOffsetRef.current = response.next_offset;
    } catch {
      // Keep the page available so a later scroll can retry transient failures.
    } finally {
      exploreStickerRequestRef.current = false;
      setExploreStickersLoading(false);
    }
  };

  const handleStickerGridScroll = (
    event: ReactUIEvent<HTMLDivElement>,
    page: "mine" | "explore",
  ) => {
    const grid = event.currentTarget;
    if (grid.scrollHeight - grid.scrollTop - grid.clientHeight > 96) return;
    if (page === "mine") void loadMoreMineStickers();
    else void loadMoreExploreStickers();
  };

  const persistMineStickerCache = (items: StickerDTO[]) => {
    writeTabCache(stickerCacheScope, STICKER_MINE_CACHE_KEY, {
      items,
      hasMore: mineStickersHasMore,
      nextOffset: mineStickerOffsetRef.current,
    });
  };

  const persistExploreStickerCache = (items: StickerAssetDTO[], frequentIds = frequentExploreStickerIds) => {
    writeTabCache(stickerCacheScope, STICKER_EXPLORE_CACHE_KEY, {
      items,
      hasMore: exploreStickersHasMore,
      nextOffset: exploreStickerOffsetRef.current,
      frequentIds,
    });
  };

  const refreshExploreStickerUsage = async () => {
    if (!stickerCacheScope) return;
    const requestId = ++exploreStickerUsageRefreshRef.current;
    try {
      const response = await api.exploreStickers(0, STICKER_PAGE_SIZE);
      if (requestId !== exploreStickerUsageRefreshRef.current) return;
      const frequentItems = response.frequent_items ?? [];
      const frequentIds = frequentItems.map((item) => item.sticker_asset_id);
      const cached = readTabCache<StickerPageCache<StickerAssetDTO>>(stickerCacheScope, STICKER_EXPLORE_CACHE_KEY);
      const preserveCachedPages = Boolean(cached?.data.items.length && cached.data.nextOffset > response.next_offset);
      const pageItems = preserveCachedPages
        ? mergeStickerPage(response.items, cached!.data.items, (item) => item.sticker_asset_id)
        : response.items;
      const items = mergeStickerPage(frequentItems, pageItems, (item) => item.sticker_asset_id);
      const hasMore = preserveCachedPages ? cached!.data.hasMore : response.has_more;
      const nextOffset = preserveCachedPages ? cached!.data.nextOffset : response.next_offset;
      setExploreStickers(items);
      setFrequentExploreStickerIds(frequentIds);
      setExploreStickersHasMore(hasMore);
      exploreStickerOffsetRef.current = nextOffset;
      writeTabCache(stickerCacheScope, STICKER_EXPLORE_CACHE_KEY, { items, hasMore, nextOffset, frequentIds });
    } catch {
      // Sending succeeded; a later panel refresh can recover the ranking.
    }
  };

  useEffect(() => {
    cacheMediaLocally([...stickers, ...exploreStickers].map((sticker) => resolveStableResourceUri(sticker.uri) ?? sticker.uri));
  }, [exploreStickers, stickers]);

  useEffect(() => {
    const nextDraft = cacheScope && selectedChat ? readChatDraft(cacheScope, selectedChat.id) : "";
    setDraft(nextDraft);
    setMentionSearch(null);
    setMobileEmojiPanelMounted(false);
    setComposerActionSheet(null);
    setMobileVoiceReady(false);
    window.requestAnimationFrame(() => mentionEditorRef.current?.moveCaretToEnd());
  }, [cacheScope, selectedChat?.id]);

  const insertEmoji = (emoji: string) => {
    mentionEditorRef.current?.insertTextWithoutFocus(emoji);
  };

  useEffect(() => {
    if (!emojiPickerOpen || mobileComposerLayout) return;
    const closeOnOutsidePointer = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (target.closest(".desktop-emoji-reveal, .desktop-emoji-trigger")) return;
      setEmojiPickerOpen(false);
    };
    document.addEventListener("pointerdown", closeOnOutsidePointer, true);
    return () => document.removeEventListener("pointerdown", closeOnOutsidePointer, true);
  }, [emojiPickerOpen, mobileComposerLayout]);

  useEffect(() => {
    if (!desktopComposerTool || mobileComposerLayout) return;
    const closeOnOutsidePointer = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (target.closest(".desktop-tool-popover, .desktop-tool-trigger")) return;
      setDesktopComposerTool(null);
    };
    document.addEventListener("pointerdown", closeOnOutsidePointer, true);
    return () => document.removeEventListener("pointerdown", closeOnOutsidePointer, true);
  }, [desktopComposerTool, mobileComposerLayout]);

  const toggleDesktopComposerTool = (tool: "voice") => {
    setEmojiPickerOpen(false);
    setComposerMoreOpen(false);
    setDesktopComposerTool((current) => current === tool ? null : tool);
  };

  const suspendMobileComposerInput = () => {
    mentionEditorRef.current?.blur();
    setMentionSearch(null);
  };

  const toggleMobileEmojiPanel = () => {
    setComposerMoreOpen(false);
    suspendMobileComposerInput();
    setMobileVoiceReady(false);
    setComposerActionSheet(null);
    if (!emojiPickerOpen) setMobileEmojiPanelMounted(true);
    setEmojiPickerOpen((current) => !current);
  };

  const prepareMobileVoice = async () => {
    setComposerMoreOpen(false);
    if (mobileMicrophoneBusy) return;
    suspendMobileComposerInput();
    setEmojiPickerOpen(false);
    setComposerActionSheet(null);
    if (!requireComposerCapability("chat.message.send.audio", 3, t("message.sendAudio"))) return;
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      showToast(t("audio.unsupported"), "error");
      return;
    }
    if (mobileVoiceReady) {
      setMobileVoiceReady(false);
      return;
    }
    if (mobileMicrophoneConfirmedRef.current) {
      setMobileVoiceReady(true);
      return;
    }

    setMobileMicrophoneBusy(true);
    const permission = await readMicrophonePermission();
    setMobileMicrophoneBusy(false);
    if (permission === "granted") {
      mobileMicrophoneConfirmedRef.current = true;
      setMobileVoiceReady(true);
      return;
    }
    setMobileMicrophoneSheet(permission === "denied" ? "blocked" : "intro");
  };

  const authorizeMobileMicrophone = async () => {
    if (mobileMicrophoneBusy) return;
    setMobileMicrophoneBusy(true);
    setMobileMicrophoneSheet("requesting");
    try {
      await requestMicrophoneAccess();
      mobileMicrophoneConfirmedRef.current = true;
      setMobileMicrophoneSheet(null);
      setMobileVoiceReady(true);
    } catch (error) {
      const errorName = error instanceof DOMException ? error.name : "";
      if (errorName === "NotAllowedError" || errorName === "SecurityError") {
        setMobileMicrophoneSheet("blocked");
      } else {
        setMobileMicrophoneSheet(null);
        setPageError(errorName === "NotFoundError"
          ? t("audio.noMicrophone")
          : errorName === "NotReadableError"
            ? t("audio.inUse")
            : t("audio.startUnavailable"));
      }
    } finally {
      setMobileMicrophoneBusy(false);
    }
  };

  const configureSchedule = (parts: ScheduleDraft[], consumeText = false) => {
    // Intercept before optimistic insertion, media uploads or the offline outbox.
    if (selectedChatId !== selectedChatIdRef.current || !scheduleRef.current) return false;
    setEmojiPickerOpen(false);
    setComposerMoreOpen(false);
    setDesktopComposerTool(null);
    setMobileVoiceReady(false);
    suspendMobileComposerInput();
    return scheduleRef.current.configure(parts, consumeText);
  };

  const sendSticker = async (sticker: StickerAssetDTO | StickerDTO) => {
    if (!selectedChat || stickerSaving || groupPersona.pending) return;
    const content = JSON.stringify("sticker_id" in sticker
      ? { sticker_id: sticker.sticker_id } : { asset_id: sticker.sticker_asset_id });
    if (scheduling) {
      configureSchedule([{ type: MESSAGE_TYPE_STICKER, content, thumbnail: sticker.uri, label: t("sticker.messagePlaceholder") }]);
      return;
    }
    if (!await moveToLatestMessageWindow()) return;
    const clientId = `temp:sticker:${Date.now()}:${Math.random().toString(36).slice(2, 8)}`;
    const createdAt = Math.floor(Date.now() / 1000);
    const optimisticMessage: ChatMessage = {
      id: clientId,
      clientId,
      ...composerAuthor(anonymousLease),
      from: "self",
      type: MESSAGE_TYPE_STICKER,
      kind: "sticker",
      time: formatTime(createdAt),
      createdAt,
      text: t("sticker.messagePlaceholder"),
      payload: {
        kind: "sticker",
        uri: sticker.uri,
        sticker_asset_id: sticker.sticker_asset_id,
        content_hash: sticker.content_hash,
        pixel_width: sticker.pixel_width,
        pixel_height: sticker.pixel_height,
      },
      status: "pending",
    };
    setMessages((current) => ({
      ...current,
      [selectedChat.id]: sortMessages([...(current[selectedChat.id] ?? []), optimisticMessage]),
    }));
    setChats((current) => sortChats(current.map((chat) => chat.id === selectedChat.id
      ? updateChatSummary(chat, optimisticMessage)
      : chat)));
    triggerMessageEntrance(clientId);
    stickToBottomRef.current = true;
    updateSendTask(clientId, 0.2);
    try {
      const created = await sendComposerMessage(
        selectedChat.id,
        MESSAGE_TYPE_STICKER,
        content,
        clientId,
        { identity: anonymousLease },
      );
      updateSendTask(clientId, 0.9);
      const delivered = mapChatMessage(created, currentUserId);
      setMessages((current) => ({
        ...current,
        [selectedChat.id]: confirmPendingMessage(current[selectedChat.id] ?? [], clientId, delivered),
      }));
      if (!("sticker_id" in sticker)) void refreshExploreStickerUsage();
    } catch {
      setMessages((current) => ({
        ...current,
        [selectedChat.id]: updateMessageStatus(current[selectedChat.id] ?? [], clientId, "failed"),
      }));
    } finally {
      finishSendTask(clientId);
    }
  };

  const addStickerFromFile = async (file: File) => {
    if (stickerSaving || !requireComposerCapability("menu.sticker.create", 6, t("sticker.create"))) return;
    setStickerSaving(true);
    try {
      const sticker = await addStickerFile(file);
      setStickers((current) => {
        const items = [sticker, ...current.filter((item) => item.sticker_id !== sticker.sticker_id)];
        persistMineStickerCache(items);
        return items;
      });
      setExploreStickers((current) => {
        const items = current.filter((item) => item.sticker_asset_id !== sticker.sticker_asset_id);
        const frequentIds = frequentExploreStickerIds.filter((id) => id !== sticker.sticker_asset_id);
        setFrequentExploreStickerIds(frequentIds);
        persistExploreStickerCache(items, frequentIds);
        return items;
      });
      showToast(t("sticker.added"));
    } catch {
      showToast(t("sticker.addFailed"), "error");
    } finally {
      setStickerSaving(false);
      if (stickerInputRef.current) stickerInputRef.current.value = "";
    }
  };

  const closeStickerManager = () => { if (!stickerSaving) setStickerManagerOpen(false); };

  const openStickerManager = (seriesId?:number) => {
    if (!requireComposerCapability("menu.sticker.create", 6, t("sticker.create"))) return;
    setEmojiPickerOpen(false);
    setStickerManagerInitialSeries(seriesId);
    setStickerManagerOpen(true);
  };

  const collectExploredSticker = async (asset: StickerAssetDTO) => {
    if (stickerSaving) return;
    setStickerSaving(true);
    try {
      const sticker = await api.collectStickerAsset(asset.sticker_asset_id);
      setStickers((current) => {
        const items = [sticker, ...current.filter((item) => item.sticker_id !== sticker.sticker_id)];
        persistMineStickerCache(items);
        return items;
      });
      setExploreStickers((current) => {
        const items = current.filter((item) => item.sticker_asset_id !== asset.sticker_asset_id);
        const frequentIds = frequentExploreStickerIds.filter((id) => id !== asset.sticker_asset_id);
        setFrequentExploreStickerIds(frequentIds);
        persistExploreStickerCache(items, frequentIds);
        return items;
      });
      showToast(t("sticker.added"));
    } catch {
      showToast(t("sticker.addFailed"), "error");
    } finally {
      setStickerSaving(false);
    }
  };

  const ownsStickerMessage = (message: ChatMessage) => {
    const assetId = message.payload?.sticker_asset_id;
    const contentHash = message.payload?.content_hash;
    return stickers.some((sticker) => (
      (assetId && sticker.sticker_asset_id === assetId)
      || (contentHash && sticker.content_hash === contentHash)
    ));
  };

  const collectStickerMessage = async () => {
    if (!messageMenu || messageMenu.message.kind !== "sticker") return;
    const assetId = messageMenu.message.payload?.sticker_asset_id;
    if (!assetId || ownsStickerMessage(messageMenu.message) || stickerSaving) return;
    setMessageMenu(null);
    setStickerSaving(true);
    try {
      const sticker = await api.collectStickerAsset(assetId);
      setStickers((current) => {
        const items = [sticker, ...current.filter((item) => item.sticker_id !== sticker.sticker_id)];
        persistMineStickerCache(items);
        return items;
      });
      setExploreStickers((current) => {
        const items = current.filter((item) => item.sticker_asset_id !== assetId);
        persistExploreStickerCache(items);
        return items;
      });
      showToast(t("sticker.added"));
    } catch {
      showToast(t("sticker.addFailed"), "error");
    } finally {
      setStickerSaving(false);
    }
  };

  const collectImageAsSticker = async () => {
    if (!messageMenu || messageMenu.message.kind !== "image" || typeof messageMenu.message.id !== "number") return;
    if (!requireComposerCapability("menu.sticker.create", 6, t("sticker.create"))) {
      setMessageMenu(null);
      return;
    }
    const messageId = messageMenu.message.id;
    setMessageMenu(null);
    try {
      const sticker = await api.collectMessageSticker(messageId);
      setStickers((current) => {
        const items = [sticker, ...current.filter((item) => item.sticker_id !== sticker.sticker_id)];
        persistMineStickerCache(items);
        return items;
      });
      setExploreStickers((current) => {
        const items = current.filter((item) => item.sticker_asset_id !== sticker.sticker_asset_id);
        persistExploreStickerCache(items);
        return items;
      });
      showToast(t("sticker.added"));
    } catch {
      showToast(t("sticker.addFailed"), "error");
    }
  };

  function selectAllMessageText() {
    setMessageMenu(menu => {
      const selection = menu?.selection;
      if (!menu || !selection) return menu;
      const rect = selection.root.getBoundingClientRect();
      const above = rect.top > 116 || rect.top > window.innerHeight - rect.bottom;
      return { ...menu, anchorX: rect.left + rect.width / 2, anchorY: above ? rect.top - 30 : rect.bottom + 30,
        placement: above ? "top" : "bottom", selection: { ...selection, offset: 0, text: selection.root.textContent ?? "", revision: selection.revision + 1 } };
    });
  }

  useEffect(() => {
    if (!messageMenu) return;

    const close = () => {
      setMessageMenu(null);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
      if (!messageMenu.selection || messageMenu.confirmDelete || !(event.ctrlKey || event.metaKey) || event.altKey) return;
      const key = event.key.toLowerCase();
      if (key !== "c" && key !== "a") return;
      event.preventDefault();
      if (messageMenu.selection.dragging || event.repeat) return;
      if (key === "c") void copyMessageText();
      else if (messageMenu.selection.adjusted) selectAllMessageText();
    };

    window.addEventListener("resize", close);
    window.addEventListener("scroll", close, true);
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("resize", close);
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [messageMenu]);

  useLayoutEffect(() => {
    if (!selectedChat) {
      pendingRevealRef.current = null;
      return;
    }

    const pendingReveal = pendingRevealRef.current;
    if (!pendingReveal || pendingReveal.chatId !== selectedChat.id) return;

    const element = messageScrollRef.current;
    pendingRevealRef.current = null;
    if (!element) {
      revealAnimatingRef.current = false;
      return;
    }

    const delta = element.scrollHeight - pendingReveal.previousHeight;
    const targetTop = Math.max(0, pendingReveal.previousScrollTop + delta);
    cancelScrollAnimationRef.current?.();
    if (DEBUG_CHAT_SEND) {
      console.log("[chat] reveal start", {
        chatId: selectedChat.id,
        previousHeight: pendingReveal.previousHeight,
        nextHeight: element.scrollHeight,
        previousScrollTop: pendingReveal.previousScrollTop,
        targetTop,
        delta,
      });
    }
    cancelScrollAnimationRef.current = animateThreadScroll(element, targetTop);
    window.setTimeout(() => {
      revealAnimatingRef.current = false;
    }, 240);
  }, [selectedChat, selectedMessages.length]);

  useEffect(() => {
    if (!selectedChatId) return;
    if (!stickToBottomRef.current) return;
    if (revealAnimatingRef.current) return;

    scrollThreadToBottom(messageScrollRef.current, virtualMessageListRef);
  }, [composerHeight, composerTagSpace, visualViewportHeight, selectedChatId]);

  useEffect(() => {
    if (!selectedChat || !selectedMessages.length) return;
    if (
      !shouldFollowLatestWindow(hasNewerMessagesRef.current, stickToBottomRef.current)
      || revealAnimatingRef.current
    ) return;
    scrollThreadToBottom(messageScrollRef.current, virtualMessageListRef);
  }, [selectedChat?.id, selectedMessages.length, selectedMessages[selectedMessages.length - 1]?.clientId]);

  useEffect(() => {
    if (typeof document === "undefined") return;

    const shouldLockViewport = Boolean(selectedChat) && narrowComposerLayout;
    if (!shouldLockViewport) {
      delete document.body.dataset.chatDetail;
      return;
    }

    document.body.dataset.chatDetail = "true";

    return () => {
      delete document.body.dataset.chatDetail;
    };
  }, [narrowComposerLayout, selectedChat]);

  useEffect(() => {
    return () => {
      cancelScrollAnimationRef.current?.();
      revealAnimatingRef.current = false;
    };
  }, []);

  useEffect(() => {
    const handleSync = (event: Event) => {
      const detail = (event as CustomEvent<ChatSyncEventDetail>).detail;
      if (!detail || (detail.scope && detail.scope !== baseCacheScope)) return;
      if (!detail.items.length && !detail.removed?.length && !detail.chatStates?.length && !detail.threadWindows?.length) return;

      const viewingLatest = shouldFollowLatestWindow(hasNewerMessagesRef.current, isNearThreadBottom(messageScrollRef.current));
      const activeWindow = detail.threadWindows?.find(window => window.chatId === selectedChat?.id);
      if (activeWindow) {
        const { chatId, messages: latest, hasOlderMessages: hasOlder } = activeWindow;
        if (hasNewerMessagesRef.current) {
          const latestKnownId = newMessagesRef.current.latestKnownId;
          if (latestKnownId) trackNewMessages(latest.filter(message => typeof message.id === "number" && message.id > latestKnownId));
          return;
        }
        const repair = latestWindowRepair(messagesByChatRef.current[chatId] ?? [], latest);
        if (!repair.missing.length) return;
        if (viewingLatest) {
          stickToBottomRef.current = true;
        } else {
          trackNewMessages(repair.missing);
          if (repair.replace) {
            hasNewerMessagesRef.current = true;
            setHasNewerMessages(true);
            return;
          }
        }
        if (repair.replace) setHasOlderMessages(hasOlder);
        setMessages(current => {
          const existing = current[chatId] ?? [];
          const { missing, replace } = latestWindowRepair(existing, latest);
          if (!missing.length) return current;
          return { ...current, [chatId]: mergeMessages(replace ? existing.filter(message => typeof message.id !== "number") : existing, missing) };
        });
        return;
      }
      if (!detail.items.length && !detail.removed?.length && !detail.chatStates?.length) return;

      const grouped = new Map<number, ChatSyncEventDetail["items"]>();
      const chatStates = new Map((detail.chatStates ?? []).map((state) => [state.chat_id, state]));
      detail.items.forEach((item) => {
        const bucket = grouped.get(item.chatId) ?? [];
        bucket.push(item);
        grouped.set(item.chatId, bucket);
      });

      const currentChatIncoming = selectedChat ? grouped.get(selectedChat.id) : undefined;
      const visibleThreadIds = new Set(selectedMessages.map(message => message.id));
      const newArrivals = (currentChatIncoming ?? []).filter(({ message, updated, restored }) =>
        !updated && !restored && !visibleThreadIds.has(message.id));
      if (viewingLatest && newArrivals.length) stickToBottomRef.current = true;
      trackNewMessages(viewingLatest ? [] : newArrivals.map(item => item.message),
        currentChatIncoming?.map(item => item.message), detail.removed);
      if (pageActive && !hasNewerMessagesRef.current && currentChatIncoming?.length) {
        newArrivals.forEach(({ message }) => {
          if (message.from !== "other") return;
          const artist = referenceBubbleArtist(message);
          if (artist) triggerMessageEntrance(message.clientId, 620);
        });
      }

      setMessages((current) => {
        const next = { ...current };
        for (const removed of detail.removed ?? []) {
          const existing = next[removed.chatId] ?? [];
          const target = existing.find((message) => message.id === removed.messageId);
          if (target) purgeCachedMedia([target.payload?.uri, target.payload?.thumbnail_uri]);
          next[removed.chatId] = existing.filter((message) => message.id !== removed.messageId);
        }
        for (const [chatId, items] of grouped) {
          if (chatId === selectedChat?.id && hasNewerMessagesRef.current) continue;
          next[chatId] = mergeMessages(next[chatId] ?? [], items.map((item) => item.message));
        }
        return next;
      });
      if (detail.removed?.length) {
        const removedIds = new Set(detail.removed.map((item) => item.messageId));
        setPinnedMessages((current) => current.filter((pin) => !removedIds.has(pin.message.message_id)));
      }

      setChats((currentChats) =>
        sortChats(
          currentChats.map((chat) => {
            const incoming = grouped.get(chat.id);
            const readState = chatStates.get(chat.id);
            if (!incoming?.length && !readState) return chat;
            return {
              ...chat,
              ...latestChatListPreview(incoming ?? [], chat, formatChatListTime),
              ...readFields(chat,readState),
              unreadBadgeMuted: readState?.unread_badge_muted ?? chat.unreadBadgeMuted,
            };
          })
        )
      );

    };

    window.addEventListener(CHAT_SYNC_EVENT, handleSync as EventListener);
    return () => {
      window.removeEventListener(CHAT_SYNC_EVENT, handleSync as EventListener);
    };
  }, [baseCacheScope, newMessageNoticeKey, pageActive, selectedChat, selectedMessages]);

  useEffect(() => {
    if (!cacheScope || !chats.length) return;
    chatCache.setChatList(cacheScope, chats);
    const timer = window.setTimeout(() => {
      void chatCache.persistChatList(cacheScope, chats);
    }, 180);

    return () => window.clearTimeout(timer);
  }, [cacheScope, chats]);

  useEffect(() => {
    if (!cacheScope || !selectedChat || hasNewerMessages) return;

    const timer = window.setTimeout(() => {
      chatCache.setThread(cacheScope, selectedChat.id, {
        messages: selectedMessages,
        hasOlderMessages,
        hasNewerMessages: false,
        scrollTop: messageScrollRef.current?.scrollTop ?? 0,
        updatedAt: Date.now(),
      });
      void chatCache.persistThread(cacheScope, selectedChat.id, {
        messages: selectedMessages,
        hasOlderMessages,
        hasNewerMessages: false,
        scrollTop: messageScrollRef.current?.scrollTop ?? 0,
        updatedAt: Date.now(),
      });
    }, 180);

    return () => window.clearTimeout(timer);
  }, [cacheScope, hasNewerMessages, hasOlderMessages, selectedChat, selectedMessages]);

  const submissionFilterStatuses: SubmissionStatus[] = submissionView === "author"
    ? ["draft", "review", "revision", "ready", "published", "terminated", "withdrawn"]
    : ["review", "revision", "ready", "published", "terminated", "withdrawn"];
  const submissionStatusCounts = chats.reduce<Partial<Record<SubmissionStatus, number>>>((counts, chat) => {
    const status = chat.submission?.status;
    if (status) counts[status] = (counts[status] ?? 0) + 1;
    return counts;
  }, {});
  const visibleSubmissionFilterStatuses = submissionFilterStatuses.filter((status) => (submissionStatusCounts[status] ?? 0) > 0);
  useEffect(() => {
    if (submissionStatusFilter === "all" || (submissionStatusCounts[submissionStatusFilter] ?? 0) > 0) return;
    setSubmissionStatusFilter("all");
  }, [chats, submissionStatusFilter]);
  const listDrafts = useMemo(()=>{
    const result=new Map<number,string>();
    if(cacheScope&&!submissionMode)for(const chat of chats){
      const text=readChatDraft(cacheScope,chat.id);
      if(text.trim())result.set(chat.id,text);
    }
    return result;
  },[chats,cacheScope,submissionMode,selectedChatId]);
  const organizer=useOrganizer(submissionMode?null:baseCacheScope,chats,setChats);
  const filteredChats = submissionMode && submissionStatusFilter !== "all"
    ? chats.filter((chat) => chat.submission?.status === submissionStatusFilter)
    : organizer.rows;
  const detailMembers = selectedChat?.detail.members ?? [];
  const submissionAuthorIds = new Set((selectedChat?.submission?.authors?.length ? selectedChat.submission.authors : selectedChat?.submission ? [selectedChat.submission.author] : []).map((member) => member.user_id));
  const submissionReviewerIds = new Set((selectedChat?.submission?.reviewers?.length ? selectedChat.submission.reviewers : selectedChat?.submission ? [selectedChat.submission.recipient] : []).map((member) => member.user_id));
  const submissionAuthorMembers = detailMembers.filter((member) => member.submissionRole === "author" || submissionAuthorIds.has(member.userId));
  const submissionReviewerMembers = detailMembers.filter((member) => member.submissionRole === "reviewer" || submissionReviewerIds.has(member.userId));
  const visibleDetailMembers = detailMembers.slice(0, detailMemberLimit);
  const hasMoreDetailMembers = detailMembers.length > detailMemberLimit;
  const availableGroupBackgrounds = GROUP_BACKGROUND_OPTIONS.filter(([theme]) => (
    theme === "default"
    || theme === selectedChat?.groupBackgroundTheme
    || currentUserMe?.resource_inventory?.some((entry) => entry.resource_type === "background" && entry.resource_key === theme)
  ));
  const submissionMemberPickerRole = chatMemberPickerMode === "submission-author"
    ? "author"
    : chatMemberPickerMode === "submission-reviewer"
      ? "reviewer"
      : null;
  const pendingSubmissionInvitesByUserId = new Map(
    submissionInvites
      .filter((invite) => invite.status === "pending" && invite.role === submissionMemberPickerRole)
      .map((invite) => [invite.invitee.user_id, invite])
  );
  const chatMemberNewIds = groupSelectedIds.filter(
    (userId) => !chatMemberLockedIds.includes(userId) && !pendingSubmissionInvitesByUserId.has(userId)
  );
  const chatMemberActionIds = chatMemberPickerMode === "remove" || chatMemberPickerMode === "transfer" ? groupSelectedIds : chatMemberNewIds;

  const updateSelectedChatPreference = async (kind: "pin" | "online" | "mute" | "badge" | "background", enabled: boolean) => {
    if (!selectedChat || preferenceSaving) return;
    if (kind === "online" && enabled && !requireComposerCapability("chat.reminder.online", 7, t("chat.enableOnlineReminder"))) return;
    const chatIdToUpdate = selectedChat.id;
    const field = kind === "pin" ? "pinned" : kind === "online" ? "onlineReminderEnabled" : kind === "mute" ? "notificationsMuted" : kind === "badge" ? "unreadBadgeMuted" : "usePersonalBackground";
    setPreferenceSaving(kind);
    setChats((current) => sortChats(current.map((chat) => (chat.id === chatIdToUpdate ? { ...chat, [field]: enabled, ...(kind === "mute" && !enabled ? { unreadBadgeMuted: false } : {}), ...(kind === "badge" && enabled ? { notificationsMuted: true } : {}) } : chat))));
    try {
      const preference = await api.updateChatPreference(chatIdToUpdate, {
        ...(kind === "pin" ? { pinned: enabled ? 1 : 0 } : kind === "online" ? { online_reminder_enabled: enabled ? 1 : 0 } : kind === "mute" ? { notifications_muted: enabled ? 1 : 0 } : kind === "badge" ? { unread_badge_muted: enabled ? 1 : 0 } : { use_personal_background: enabled ? 1 : 0 }),
      });
      setChats((current) =>
        sortChats(
          current.map((chat) =>
            chat.id === chatIdToUpdate
              ? { ...chat, pinned: preference.pinned, onlineReminderEnabled: preference.online_reminder_enabled, notificationsMuted: preference.notifications_muted, unreadBadgeMuted: preference.unread_badge_muted, usePersonalBackground: preference.use_personal_background }
              : chat
          )
        )
      );
    } catch (apiError) {
      setChats((current) => sortChats(current.map((chat) => (chat.id === chatIdToUpdate ? { ...chat, [field]: !enabled, notificationsMuted: selectedChat.notificationsMuted, unreadBadgeMuted: selectedChat.unreadBadgeMuted } : chat))));
      setPageError(apiError instanceof ApiError ? apiError.message : t("chat.settingsSaveFailed"));
    } finally {
      setPreferenceSaving(null);
    }
  };

  const saveGroupBackground = async (theme: Exclude<ChatBackgroundTheme, "custom"> | "") => {
    if (!selectedChat || !selectedChat.isOwner || groupBackgroundSaving) return;
    setGroupBackgroundSaving(true);
    try {
      applyUpdatedGroupChat(await api.updateGroupBackground(selectedChat.id, theme));
      setGroupBackgroundOpen(false);
      showToast(t("chat.groupBackgroundUpdated"));
    } catch (apiError) {
      setPageError(apiError instanceof ApiError ? apiError.message : t("chat.settingsSaveFailed"));
    } finally {
      setGroupBackgroundSaving(false);
    }
  };

  const ensureCurrentUserVerified = async () => {
    if (currentUserVerified !== null) return currentUserVerified;
    const users = await api.getSpaceUsers({ limit: 200, offset: 0 });
    const verified = users.find((user) => user.user_id === currentUserId)?.verified ?? false;
    setCurrentUserVerified(verified);
    return verified;
  };

  const openChatMemberAdder = async () => {
    if (!selectedChat) return;
    const capabilityKey = selectedChat.type === "group" ? "chat.group.invite" : "chat.group.create";
    const label = selectedChat.type === "group" ? t("chat.inviteGroupMembers") : t("chat.createGroup");
    if (!requireComposerCapability(capabilityKey, 4, label)) return;
    const verified = await ensureCurrentUserVerified();
    if (!verified) {
      setPageError(t("chat.verifyToAddMembers"));
      return;
    }
    setDetailsSheetOpen(false);
    setGroupQuery("");
    setChatMemberPickerMode("add");
    const lockedIds = selectedChat.detail.members.filter((member) => !member.isSelf).map((member) => member.userId);
    setChatMemberLockedIds(lockedIds);
    setGroupSelectedIds(lockedIds);
    setChatMemberPickerOpen(true);
  };

  const openSubmissionMemberAdder = (role: "author" | "reviewer") => {
    if (!selectedChat || (role === "author" ? !canInviteSubmissionAuthors : !canInviteSubmissionReviewers)) return;
    setDetailsSheetOpen(false);
    setGroupQuery("");
    setChatMemberPickerMode(role === "author" ? "submission-author" : "submission-reviewer");
    setChatMemberLockedIds([
      ...selectedChat.detail.members.map((member) => member.userId),
      ...submissionInvites.filter((invite) => invite.role === role && invite.status === "pending").map((invite) => invite.invitee.user_id),
    ]);
    setGroupSelectedIds([]);
    setChatMemberPickerOpen(true);
  };

  const openChatMemberRemover = () => {
    if (!selectedChat || selectedChat.type !== "group" || !selectedChat.isOwner) return;
    setDetailsSheetOpen(false);
    setGroupQuery("");
    setChatMemberPickerMode("remove");
    setChatMemberLockedIds(
      selectedChat.detail.members.filter((member) => member.isSelf || member.isOwner).map((member) => member.userId)
    );
    setGroupSelectedIds([]);
    setChatMemberPickerOpen(true);
  };

  const openGroupOwnerTransfer = () => {
    if (!selectedChat || selectedChat.type !== "group" || !selectedChat.isOwner) return;
    setDetailsSheetOpen(false);
    setGroupQuery("");
    setChatMemberPickerMode("transfer");
    setChatMemberLockedIds([currentUserId]);
    setGroupSelectedIds([]);
    setChatMemberPickerOpen(true);
  };

  const closeChatMemberPicker = () => {
    if (groupManageState === "saving") return;
    setChatMemberPickerOpen(false);
    setGroupQuery("");
    setGroupSelectedIds([]);
    setChatMemberLockedIds([]);
    setChatMemberPickerMode("add");
  };

  const removeFriend = async () => {
    if (!selectedChat || selectedChat.type !== "direct") return;
    const peer = selectedChat.detail.members.find((member) => !member.isSelf);
    if (!peer) {
      setPageError(t("friends.currentMissing"));
      return;
    }

    try {
      setFriendDeleteSaving(true);
      await api.removeFriendRequest(peer.userId);
      setFriendDangerConfirmOpen(false);
      setDetailsSheetOpen(false);
      showToast(t("friends.deleted"));
    } catch (apiError) {
      showToast(apiError instanceof ApiError ? apiError.message : t("common.deleteFailed"), "error");
    } finally {
      setFriendDeleteSaving(false);
    }
  };

  useEffect(() => {
    if (!groupCreateOpen && !chatMemberPickerOpen) return;

    const controller = new AbortController();
    const submissionReviewerPicker = chatMemberPickerMode === "submission-reviewer";
    const submissionMemberPicker = chatMemberPickerMode === "submission-author" || chatMemberPickerMode === "submission-reviewer";
    if (groupCreateOpen) {
      setGroupCreateState((current) => (current === "creating" ? current : "loading-users"));
    }
    if (chatMemberPickerOpen) {
      setGroupManageState("loading-candidates");
    }

    Promise.all([
      submissionReviewerPicker ? api.getSpaceUsers({ limit: 200, offset: 0 }, controller.signal) : api.getFriends(controller.signal),
      currentUserVerified === null && !submissionMemberPicker ? api.getSpaceUsers({ limit: 200, offset: 0 }, controller.signal) : Promise.resolve([] as UserDTO[]),
    ])
      .then(([friendRows, spaceUsers]) => {
        if (!submissionMemberPicker) {
          const verified = currentUserVerified ?? spaceUsers.find((user) => user.user_id === currentUserId)?.verified ?? false;
          setCurrentUserVerified(verified);
        }
        setGroupFriendPool(friendRows.filter((user) => user.user_id !== currentUserId));
        setGroupCreateState((current) => (current === "creating" ? current : "idle"));
        setGroupManageState((current) => (current === "saving" ? current : "idle"));
      })
      .catch((apiError) => {
        if (controller.signal.aborted) return;
        const message = apiError instanceof ApiError ? apiError.message : t("chat.candidatesLoadFailed");
        setPageError(message);
        setGroupCreateState((current) => (current === "creating" ? current : "idle"));
        setGroupManageState((current) => (current === "saving" ? current : "idle"));
      });

    return () => controller.abort();
  }, [chatMemberPickerMode, chatMemberPickerOpen, currentUserId, currentUserVerified, groupCreateOpen]);

  useEffect(() => {
    if (!groupCreateOpen && !chatMemberPickerOpen) {
      setGroupCandidates([]);
      return;
    }

    const chatMemberRows =
      chatMemberPickerOpen && selectedChat
        ? selectedChat.detail.members
            .filter((member) => chatMemberPickerMode === "remove" || chatMemberPickerMode === "transfer" || !member.isSelf)
            .map(
              (member) =>
                ({
                  user_id: member.userId,
                  name: member.name,
                  avatar_uri: member.avatarUri,
                  avatar_type: member.avatarUri ? "preset" : null,
                  is_alive: false,
                  last_heartbeat: 0,
                  verified: true,
                  email_verified_at: null,
                  phone_verified_at: null,
                }) as UserDTO
            )
        : [];
    const submissionReviewerPicker = chatMemberPickerMode === "submission-reviewer";
    const submissionMemberPicker = chatMemberPickerMode === "submission-author" || submissionReviewerPicker;
    const baseCandidates = (chatMemberPickerMode === "remove" || chatMemberPickerMode === "transfer" ? chatMemberRows : [...chatMemberRows, ...groupFriendPool]).filter(
      (user, index, rows) => rows.findIndex((item) => item.user_id === user.user_id) === index
    ).filter((user) => !submissionMemberPicker || (user.user_id !== currentUserId && (!submissionReviewerPicker || user.official || user.operator)));

    setGroupCandidates(filterUsersByName(baseCandidates, groupQuery));
  }, [chatMemberPickerMode, chatMemberPickerOpen, currentUserId, groupCreateOpen, groupFriendPool, groupQuery, selectedChat]);

  useEffect(() => {
    const element = mentionEditorRef.current?.getElement();
    if (!element) return;

    const computedStyle = window.getComputedStyle(element);
    const lineHeight = Number.parseFloat(computedStyle.lineHeight) || 20;
    const paddingTop = Number.parseFloat(computedStyle.paddingTop) || 0;
    const paddingBottom = Number.parseFloat(computedStyle.paddingBottom) || 0;
    const borderTop = Number.parseFloat(computedStyle.borderTopWidth) || 0;
    const borderBottom = Number.parseFloat(computedStyle.borderBottomWidth) || 0;
    const minHeight = lineHeight + paddingTop + paddingBottom + borderTop + borderBottom;
    const maxHeight = lineHeight * 4 + paddingTop + paddingBottom + borderTop + borderBottom;

    element.style.height = "auto";
    element.style.height = `${Math.max(minHeight, Math.min(element.scrollHeight, maxHeight))}px`;
    element.style.overflowY = element.scrollHeight > maxHeight ? "auto" : "hidden";
  }, [draft]);

  useLayoutEffect(() => {
    const pane = chatMainPaneRef.current;
    const header = desktopChatHeaderRef.current;
    if (personalTheme !== "liquid-glass" || !pane || !header) return;

    const measure = () => pane.style.setProperty("--glass-desktop-header-height", `${header.offsetHeight}px`);
    const observer = new ResizeObserver(measure);
    measure();
    observer.observe(header, { box: "border-box" });
    return () => {
      observer.disconnect();
      pane.style.removeProperty("--glass-desktop-header-height");
    };
  }, [displayedChat?.id, personalTheme]);

  useEffect(() => {
    if (!selectedChat || typeof window === "undefined") {
      setVisualViewportHeight(0);
      return;
    }

    const viewport = window.visualViewport;
    const root = document.documentElement;
    const body = document.body;
    let frame = 0;
    let settleTimer = 0;
    let burstTimer = 0;
    let burstStopTimer = 0;
    let anomalyStartedAt = 0;
    let previousKeyboardOpen = false;

    const recordLayout = () => {
      if (!getChatLayoutDiagnostics().recording) return;
      const scroller = messageScrollRef.current;
      if (!scroller) return;
      const bounds = scroller.getBoundingClientRect();
      const inputBounds = mentionEditorRef.current?.getElement()?.getBoundingClientRect();
      const spacer = scroller.querySelector<HTMLElement>(":scope > .virtual-dynamic-list");
      const rows = spacer?.querySelectorAll<HTMLElement>(":scope > .virtual-dynamic-list-row") ?? [];
      const spacerBounds = spacer?.getBoundingClientRect();
      const rowBounds = Array.from(rows, (row) => ({
        index: Number(row.dataset.virtualIndex),
        bounds: row.getBoundingClientRect(),
      }));
      const visible = rowBounds.filter((row) => {
        return row.bounds.bottom > bounds.top && row.bounds.top < bounds.bottom;
      });
      const screenVisibleRows = rowBounds.filter((row) => {
        return row.bounds.bottom > 0 && row.bounds.top < (viewport?.height ?? window.innerHeight);
      }).length;
      const scrollerOnScreen = bounds.bottom > 0 && bounds.top < (viewport?.height ?? window.innerHeight);
      const anomaly = window.scrollY !== 0 || !scrollerOnScreen
        || (spacer && spacer.offsetHeight > 0 && visible.length === 0);
      if (anomaly && !anomalyStartedAt) {
        anomalyStartedAt = performance.now();
        recordChatLayout("anomaly", { kind: 1, windowScrollY: Math.round(window.scrollY) });
        window.clearInterval(burstTimer);
        window.clearTimeout(burstStopTimer);
        burstTimer = window.setInterval(recordLayout, 32);
        burstStopTimer = window.setTimeout(() => {
          window.clearInterval(burstTimer);
          burstTimer = 0;
        }, 500);
      } else if (!anomaly && anomalyStartedAt) {
        recordChatLayout("anomaly", { kind: 2, duration: Math.round(performance.now() - anomalyStartedAt) });
        anomalyStartedAt = 0;
      }
      const visibleRows = visible.length;
      const firstRow = rowBounds[0];
      const lastRow = rowBounds[rowBounds.length - 1];
      recordChatLayout("layout", {
        scrollerBottom: Math.round(bounds.bottom),
        scrollerOnScreen,
        screenVisibleRows,
        firstRenderedIndex: firstRow?.index ?? null,
        lastRenderedIndex: lastRow?.index ?? null,
        firstVisibleIndex: visible[0]?.index ?? null,
        lastVisibleIndex: visible[visible.length - 1]?.index ?? null,
        spacerHeight: spacer ? Math.round(spacer.offsetHeight) : null,
        spacerTop: spacerBounds ? Math.round(spacerBounds.top) : null,
        paddingBefore: spacerBounds && firstRow ? Math.round(firstRow.bounds.top - spacerBounds.top) : null,
        paddingAfter: spacerBounds && lastRow ? Math.round(spacerBounds.bottom - lastRow.bounds.bottom) : null,
        viewportHeight: Math.round(viewport?.height ?? window.innerHeight),
        viewportOffsetTop: Math.round(viewport?.offsetTop ?? 0),
        viewportPageTop: Math.round(viewport?.pageTop ?? window.scrollY),
        windowScrollY: Math.round(window.scrollY),
        bodyTop: Math.round(body.getBoundingClientRect().top),
        rootTop: Math.round(root.getBoundingClientRect().top),
        bodyHeight: Math.round(body.getBoundingClientRect().height),
        scrollerHeight: scroller.clientHeight,
        scrollerTop: Math.round(bounds.top),
        scrollTop: Math.round(scroller.scrollTop),
        scrollHeight: scroller.scrollHeight,
        renderedRows: rows.length,
        visibleRows,
        inputTop: inputBounds ? Math.round(inputBounds.top) : null,
        inputBottom: inputBounds ? Math.round(inputBounds.bottom) : null,
        composerHeight: Math.round(composerRef.current?.getBoundingClientRect().height ?? 0),
      });
    };

    const scheduleLayout = () => {
      if (!getChatLayoutDiagnostics().recording) return;
      window.cancelAnimationFrame(frame);
      window.clearTimeout(settleTimer);
      frame = window.requestAnimationFrame(recordLayout);
      settleTimer = window.setTimeout(recordLayout, 140);
    };
    const scrollerObserver = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(scheduleLayout);
    if (messageScrollRef.current) scrollerObserver?.observe(messageScrollRef.current);
    const scroller = messageScrollRef.current;
    const recordListScroll = () => {
      if (!scroller) return;
      recordChatLayout("listScroll", {
        scrollTop: Math.round(scroller.scrollTop),
        scrollHeight: scroller.scrollHeight,
        scrollerHeight: scroller.clientHeight,
      });
      scheduleLayout();
    };
    scroller?.addEventListener("scroll", recordListScroll, { passive: true });

    const correctWindowScroll = (trigger: number) => {
      if (window.scrollY === 0) return;
      recordChatLayout("scrollCorrection", {
        trigger,
        windowScrollY: Math.round(window.scrollY),
        offsetTop: Math.round(viewport?.offsetTop ?? 0),
        bodyTop: Math.round(body.getBoundingClientRect().top),
      });
      recordChatLayout("action", { kind: 3, trigger, windowScrollY: Math.round(window.scrollY) });
      window.scrollTo(0, 0);
    };

    const updateViewport = (trigger = 0) => {
      const nextHeight = Math.round(viewport?.height ?? window.innerHeight);
      const nextWidth = Math.round(viewport?.width ?? window.innerWidth);
      visualViewportBaselineRef.current = Math.max(
        visualViewportBaselineRef.current,
        Math.round(window.innerHeight),
        nextHeight,
      );
      const activeElement = document.activeElement;
      const isTextEntryFocused = activeElement instanceof HTMLInputElement
        || activeElement instanceof HTMLTextAreaElement
        || activeElement instanceof HTMLSelectElement
        || activeElement instanceof HTMLElement && activeElement.isContentEditable;
      const keyboardOpen = isTextEntryFocused
        && visualViewportBaselineRef.current - nextHeight > 120;

      root.style.setProperty("--app-visual-viewport-height", `${nextHeight}px`);
      root.style.setProperty("--app-visual-viewport-width", `${nextWidth}px`);
      if (keyboardOpen) body.dataset.chatKeyboard = "open";
      else delete body.dataset.chatKeyboard;
      recordChatLayout("viewport", {
        trigger,
        height: nextHeight,
        width: nextWidth,
        offsetTop: Math.round(viewport?.offsetTop ?? 0),
        pageTop: Math.round(viewport?.pageTop ?? window.scrollY),
        windowScrollY: Math.round(window.scrollY),
        bodyTop: Math.round(body.getBoundingClientRect().top),
        inputTop: Math.round(mentionEditorRef.current?.getElement()?.getBoundingClientRect().top ?? 0),
        keyboardOpen,
      });
      if (keyboardOpen !== previousKeyboardOpen) {
        recordChatLayout("keyboard", { open: keyboardOpen, viewportHeight: nextHeight });
        previousKeyboardOpen = keyboardOpen;
      }
      scheduleLayout();
      setVisualViewportHeight(nextHeight);
      correctWindowScroll(1);
    };

    const recordFocus = (event: FocusEvent) => {
      const target = event.target;
      const bounds = target instanceof HTMLElement ? target.getBoundingClientRect() : null;
      recordChatLayout(event.type === "focusin" ? "focusIn" : "focusOut", {
        focusKind: target instanceof HTMLTextAreaElement ? 3 : target instanceof HTMLInputElement ? 2
          : target instanceof HTMLSelectElement ? 4 : target instanceof HTMLElement && target.isContentEditable ? 1 : 0,
        inputTop: bounds ? Math.round(bounds.top) : null,
        inputBottom: bounds ? Math.round(bounds.bottom) : null,
        windowScrollY: Math.round(window.scrollY),
        viewportHeight: Math.round(viewport?.height ?? window.innerHeight),
        viewportOffsetTop: Math.round(viewport?.offsetTop ?? 0),
      });
      updateViewport(event.type === "focusin" ? 4 : 5);
    };

    const onViewportResize = () => updateViewport(1);
    const onViewportScroll = () => updateViewport(2);
    const onWindowResize = () => updateViewport(3);

    const recordWindowScroll = () => {
      const inputBounds = mentionEditorRef.current?.getElement()?.getBoundingClientRect();
      recordChatLayout("windowScroll", {
        windowScrollY: Math.round(window.scrollY),
        viewportOffsetTop: Math.round(viewport?.offsetTop ?? 0),
        viewportPageTop: Math.round(viewport?.pageTop ?? window.scrollY),
        bodyTop: Math.round(body.getBoundingClientRect().top),
        inputTop: inputBounds ? Math.round(inputBounds.top) : null,
        inputBottom: inputBounds ? Math.round(inputBounds.bottom) : null,
      });
      recordLayout();
      if (body.dataset.chatKeyboard === "open") correctWindowScroll(2);
      scheduleLayout();
    };

    updateViewport();
    viewport?.addEventListener("resize", onViewportResize);
    viewport?.addEventListener("scroll", onViewportScroll);
    window.addEventListener("resize", onWindowResize);
    window.addEventListener("scroll", recordWindowScroll, { passive: true });
    document.addEventListener("focusin", recordFocus);
    document.addEventListener("focusout", recordFocus);

    return () => {
      scrollerObserver?.disconnect();
      scroller?.removeEventListener("scroll", recordListScroll);
      window.cancelAnimationFrame(frame);
      window.clearTimeout(settleTimer);
      window.clearInterval(burstTimer);
      window.clearTimeout(burstStopTimer);
      viewport?.removeEventListener("resize", onViewportResize);
      viewport?.removeEventListener("scroll", onViewportScroll);
      window.removeEventListener("resize", onWindowResize);
      window.removeEventListener("scroll", recordWindowScroll);
      document.removeEventListener("focusin", recordFocus);
      document.removeEventListener("focusout", recordFocus);
      root.style.removeProperty("--app-visual-viewport-height");
      root.style.removeProperty("--app-visual-viewport-width");
      delete body.dataset.chatKeyboard;
      visualViewportBaselineRef.current = 0;
    };
  }, [selectedChat]);

  const sendText = async (explicitText?: string) => {
    if (!selectedChat || groupPersona.pending) return false;
    if (anonymousChat && explicitText !== undefined) return false;

    const message = (explicitText ?? draft).trim();
    if (!message) return false;
    if (scheduling) {
      const reply = explicitText === undefined ? replyingToRef.current : null;
      return configureSchedule([{
        type: MESSAGE_TYPE_TEXT, content: message,
        label: readableMentionText(message, selectedChat.detail.members.map(m => ({user_id: m.userId, name: m.name}))),
        reply_to_message_id: reply?.message_id,
        excerpt: reply?.excerpt ? { offset: reply.excerpt.offset, text: reply.content } : undefined,
      }], explicitText === undefined);
    }
    if (!await moveToLatestMessageWindow()) return false;
    if (selectedChat.id > 0 && selectedChatIdRef.current !== selectedChat.id) return false;

    const reply = explicitText === undefined ? consumeReplyTarget() : undefined;
    const mentionUserIds = mentionUserIdsForText(message);
    const optimisticMentions = selectedChat.detail.members
      .filter((member) => mentionUserIds.includes(member.userId))
      .map((member) => ({
        user_id: member.userId,
        name: member.name,
        avatar_type: member.avatarUri ? "custom" as const : "preset" as const,
        avatar_uri: member.avatarUri ?? "",
        official: false,
      }));
    const optimisticMessage = createPendingMessage(
      message,
      anonymousChat ? t("square.anonymousUser") : currentUserName,
      anonymousChat ? 0 : currentUserId,
      anonymousChat ? {} : pendingMessageAppearance,
      optimisticMentions,
      reply,
    );
    if (anonymousLease) {
      optimisticMessage.anonymous = true;
      optimisticMessage.anonymousPersona = anonymousLease.persona;
    }
    const readableMessage = readableMentionText(message, optimisticMentions);
    let queued = false;
    try {
      setSendState("sending");
      if (DEBUG_CHAT_SEND) {
        console.log("[chat] submit start", {
          chatId: selectedChat.id,
          optimisticId: optimisticMessage.id,
          optimisticClientId: optimisticMessage.clientId,
          text: optimisticMessage.text,
        });
      }
      flushSync(() => {
        setMessages((current) => ({
          ...current,
          [selectedChat.id]: sortMessages([...(current[selectedChat.id] ?? []), optimisticMessage]),
        }));
        setChats((currentChats) =>
          sortChats(
            currentChats.map((chat) =>
              chat.id === selectedChat.id ? updateChatSummary(chat, optimisticMessage) : chat
            )
          )
        );
        if (explicitText === undefined) updateDraft("");
      });
      if (DEBUG_CHAT_SEND) {
        console.log("[chat] optimistic inserted", {
          chatId: selectedChat.id,
          optimisticId: optimisticMessage.id,
        });
      }
      triggerMessageEntrance(optimisticMessage.clientId, referenceBubbleArtist(optimisticMessage) ? 620 : undefined);
      stickToBottomRef.current = true;
      recordOptimisticEmojiUsage(readableMessage);
      if (selectedChat.id < 0 && newSubmissionRecipient) {
        const result = await api.startSubmission({
          peer_user_id: newSubmissionRecipient.user.user_id,
          title: newSubmissionTitle.trim(),
          client_draft_id: newSubmissionDraftIdRef.current,
          content: message,
          client_message_id: optimisticMessage.clientId,
        });
        const createdChat = mapChat(result.chat, currentUserId);
        const deliveredMessage = mapChatMessage(result.message, currentUserId);
        updateSendTask(optimisticMessage.clientId, 0.9);
        setChats((currentChats) => sortChats([createdChat, ...currentChats.filter((chat) => chat.id !== createdChat.id)]));
        setMessages((current) => {
          const next = { ...current, [createdChat.id]: [deliveredMessage] };
          delete next[selectedChat.id];
          return next;
        });
        void syncEmojiUsage();
        navigate(`/app/submissions/${createdChat.id}?view=author`, { replace: true, state: null });
        return;
      }
      if (baseCacheScope && !submissionMode && selectedChat.purpose!=="submission" && !anonymousLease &&
        await queueDelivery({scope:baseCacheScope,chatId:selectedChat.id,id:optimisticMessage.clientId,
          type:MESSAGE_TYPE_TEXT,content:message,replyId:reply?.message_id,mentions:mentionUserIds,
          excerpt:reply?.excerpt ? {offset:reply.excerpt.offset,text:reply.content} : undefined})) {
        queued = true;
        void syncEmojiUsage();
        return true;
      }
      updateSendTask(optimisticMessage.clientId, 0.12);
      const created = await sendComposerMessage(selectedChat.id, MESSAGE_TYPE_TEXT, message, optimisticMessage.clientId, {
        identity: anonymousLease, replyTo: reply, mentions: mentionUserIds,
      });
      updateSendTask(optimisticMessage.clientId, 0.9);
      const deliveredMessage = mapChatMessage(created, currentUserId);
      if (DEBUG_CHAT_SEND) {
        console.log("[chat] send success", {
          chatId: selectedChat.id,
          optimisticId: optimisticMessage.id,
          serverId: deliveredMessage.id,
          serverClientId: deliveredMessage.clientId,
          text: deliveredMessage.text,
        });
      }
      setMessages((current) => ({
        ...current,
        [selectedChat.id]: confirmPendingMessage(current[selectedChat.id] ?? [], optimisticMessage.clientId, deliveredMessage),
      }));
      setChats((currentChats) =>
        sortChats(
          currentChats.map((chat) =>
            chat.id === selectedChat.id ? updateChatSummary(chat, deliveredMessage) : chat
          )
        )
      );
      void syncEmojiUsage();
    } catch (apiError) {
      if (DEBUG_CHAT_SEND) {
        console.log("[chat] send failed", {
          chatId: selectedChat.id,
          optimisticId: optimisticMessage.id,
          error: apiError instanceof Error ? apiError.message : String(apiError),
        });
      }
      if (selectedChat.id < 0) {
        setMessages((current) => ({
          ...current,
          [selectedChat.id]: (current[selectedChat.id] ?? []).filter((item) => item.clientId !== optimisticMessage.clientId),
        }));
        updateDraft(message);
        showToast(apiError instanceof ApiError ? apiError.message : t("submission.startFailed"), "error");
      } else {
        setMessages((current) => ({
          ...current,
          [selectedChat.id]: updateMessageStatus(current[selectedChat.id] ?? [], optimisticMessage.clientId, "failed"),
        }));
      }
      void syncEmojiUsage();
    } finally {
      if (!queued) finishSendTask(optimisticMessage.clientId);
      setSendState("idle");
    }
    // The chat owns this message now, including retries for failed deliveries.
    return true;
  };

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    return sendText();
  };

  const retryFailedMessage = async (message: ChatMessage) => {
    if (!selectedChat || groupPersona.pending || message.status !== "failed" || !["text", "image", "video", "audio", "file"].includes(message.kind)) return;
    if (Boolean(message.anonymous) !== anonymousChat || (message.anonymous && message.anonymousPersona?.id !== anonymousLease?.persona.id)) {
      showToast(t("composer.anonymousRetryIdentity"), "info");
      return;
    }
    if (message.kind === "text" && !message.anonymous && !anonymousChat && !pockloShareToken(message.text) && !stillfolioShareUrl(message.text) && !dropShareUrl(message.text)) {
      setMessages((current) => ({
        ...current,
        [selectedChat.id]: (current[selectedChat.id] ?? []).filter((item) => item.clientId !== message.clientId),
      }));
      if (message.replyTo?.excerpt && !replyingToRef.current) setReplyTarget(message.replyTo);
      updateDraft(draft ? `${draft}\n${message.text}` : message.text);
      window.requestAnimationFrame(() => mentionEditorRef.current?.focus());
      return;
    }
    if (!await moveToLatestMessageWindow()) return;

    const retryMessage: ChatMessage = {
      ...message,
      replyTo: message.anonymous || message.replyTo?.excerpt ? message.replyTo : null,
      status: "pending",
      createdAt: Math.floor(Date.now() / 1000),
      time: formatTime(Math.floor(Date.now() / 1000)),
    };

    setMessages((current) => ({
      ...current,
      [selectedChat.id]: (current[selectedChat.id] ?? []).map((item) => (item.id === message.id ? retryMessage : item)),
    }));
    stickToBottomRef.current = true;
    triggerMessageEntrance(retryMessage.clientId);
    updateSendTask(retryMessage.clientId, 0.12);

    try {
      let created: ChatMessageDTO;
      if (["image", "video", "audio", "file"].includes(retryMessage.kind)) {
        const sourceUri = retryMessage.localPreviewUri ?? retryMessage.payload?.uri;
        if (!sourceUri) throw new Error("media_source_missing");
        const response = await fetch(sourceUri);
        if (!response.ok) throw new Error("media_source_unavailable");
        const blob = await response.blob();
        const fallbackMimeType = retryMessage.kind === "image"
          ? "image/jpeg"
          : retryMessage.kind === "video"
            ? "video/mp4"
            : retryMessage.kind === "audio"
              ? "audio/webm"
              : "application/octet-stream";
        const mimeType = retryMessage.payload?.mime_type || blob.type || fallbackMimeType;
        const fallbackFileName = retryMessage.kind === "image"
          ? "image-message.jpg"
          : retryMessage.kind === "video"
            ? "video-message.mp4"
            : retryMessage.kind === "audio"
              ? "voice-message.webm"
              : "sermo-file";
        const file = new File([blob], retryMessage.payload?.file_name || fallbackFileName, { type: mimeType });
        const mediaKind = retryMessage.kind as MessageMediaKind;
        const upload = await uploadMessageMedia(file, mediaKind, (progress) => {
          updateSendTask(retryMessage.clientId, 0.12 + progress * 0.76);
        }, retryMessage.payload?.duration_seconds, baseCacheScope ?? undefined);
        created = await sendComposerMessage(
          selectedChat.id,
          messageTypeFromKind(mediaKind),
          "",
          retryMessage.clientId,
          { identity: anonymousLease, resource: upload.resource?.resource_id, receipt: pendingLiveReceipts.current.get(retryMessage.clientId) },
        );
      } else {
        recordOptimisticEmojiUsage(retryMessage.text);
        created = await sendComposerMessage(selectedChat.id, MESSAGE_TYPE_TEXT, retryMessage.text, retryMessage.clientId, {
          identity: anonymousLease, replyTo: retryMessage.replyTo, mentions: mentionUserIdsForText(retryMessage.text),
        });
      }
      const deliveredMessage = mapChatMessage(created, currentUserId);
      setMessages((current) => ({
        ...current,
        [selectedChat.id]: confirmPendingMessage(current[selectedChat.id] ?? [], retryMessage.clientId, deliveredMessage),
      }));
      setChats((currentChats) =>
        sortChats(
          currentChats.map((chat) =>
            chat.id === selectedChat.id
              ? updateChatSummary(chat, deliveredMessage)
              : chat
          )
        )
      );
      if (retryMessage.kind === "text") void syncEmojiUsage();
    } catch (error) {
      setMessages((current) => ({
        ...current,
        [selectedChat.id]: updateMessageStatus(current[selectedChat.id] ?? [], retryMessage.clientId, "failed"),
      }));
      if (retryMessage.kind === "text") void syncEmojiUsage();
    } finally {
      finishSendTask(retryMessage.clientId);
    }
  };

  const appendDeliveredMessage = (chatId: number, deliveredMessage: ChatMessage) => {
    setMessages((current) => ({
      ...current,
      [chatId]: sortMessages([...(current[chatId] ?? []), deliveredMessage]),
    }));
    setChats((currentChats) =>
      sortChats(
        currentChats.map((chat) => (chat.id === chatId ? updateChatSummary(chat, deliveredMessage) : chat))
      )
    );
    stickToBottomRef.current = true;
    triggerMessageEntrance(deliveredMessage.clientId);
  };

  const sendUploadedMediaMessage = async (
    kind: MessageMediaKind,
    file: File,
    extraPayload: Partial<ChatMessagePayloadDTO> = {},
    liveReceipt?:string,
    editorClientId?:string
  ) => {
    if (!selectedChat || groupPersona.pending) return false;
    if (scheduling) return configureSchedule([mediaDraft(file, kind, extraPayload.duration_seconds)]);
    if (anonymousChat && kind !== "image" && kind !== "file") {
      showToast(t("chat.anonymousSupportedMessages"), "info");
      return false;
    }
    if (!await moveToLatestMessageWindow()) return false;
    const createdAt = Math.floor(Date.now() / 1000);
    const objectUrl = URL.createObjectURL(file);
    localObjectUrlsRef.current.add(objectUrl);
    const clientId = editorClientId ?? `temp:${Date.now()}:${Math.random().toString(36).slice(2, 8)}`;
    const pendingMessage: ChatMessage = {
      id: clientId,
      clientId,
      ...composerAuthor(anonymousLease),
      from: "self",
      type: messageTypeFromKind(kind),
      kind,
      time: formatTime(createdAt),
      createdAt,
      text: previewFromKind(kind, ""),
      payload: {
        kind,
        uri: objectUrl,
        mime_type: file.type || extraPayload.mime_type,
        duration_seconds: extraPayload.duration_seconds,
        file_name: extraPayload.file_name,
        file_size: extraPayload.file_size,
      },
      localPreviewUri: objectUrl,
      status: "pending",
    };

    setMessages((current) => ({
      ...current,
      [selectedChat.id]: sortMessages([...(current[selectedChat.id] ?? []), pendingMessage]),
    }));
    setChats((currentChats) =>
      sortChats(
        currentChats.map((chat) => (chat.id === selectedChat.id ? updateChatSummary(chat, pendingMessage) : chat))
      )
    );
    stickToBottomRef.current = true;
    triggerMessageEntrance(pendingMessage.clientId, referenceBubbleArtist(pendingMessage) ? 620 : undefined);
    let queued = false;

    if (kind === "image" || kind === "video") void readLocalMediaSize(objectUrl, kind).then(size => {
      if (!size || !localObjectUrlsRef.current.has(objectUrl)) return;
      setMessages(current => ({ ...current, [selectedChat.id]: (current[selectedChat.id] ?? []).map(message => message.clientId === clientId && message.payload ? {
        ...message, payload: { ...message.payload, pixel_width: message.payload.pixel_width ?? size.width, pixel_height: message.payload.pixel_height ?? size.height },
      } : message) }));
    });

    if(liveReceipt)pendingLiveReceipts.current.set(pendingMessage.clientId,liveReceipt);
    try {
      if (baseCacheScope && !submissionMode && selectedChat.purpose!=="submission" && !anonymousLease && !liveReceipt &&
        await queueDelivery({scope:baseCacheScope,chatId:selectedChat.id,id:clientId,type:messageTypeFromKind(kind),
          media:kind,duration:extraPayload.duration_seconds,content:""},file)) {
        queued = true;
        return true;
      }
      updateSendTask(pendingMessage.clientId, 0.03);
      const upload = await uploadMessageMedia(file, kind, (progress) => {
        updateSendTask(pendingMessage.clientId, 0.05 + progress * 0.84);
      }, extraPayload.duration_seconds, baseCacheScope ?? undefined);
      if (cancelledSendIdsRef.current.has(pendingMessage.clientId)) return false;
      updateSendTask(pendingMessage.clientId, 0.92);
      const created = await sendComposerMessage(
        selectedChat.id,
        messageTypeFromKind(kind),
        "",
        pendingMessage.clientId,
        { identity: anonymousLease, resource: upload.resource?.resource_id, receipt: liveReceipt },
      );
      pendingLiveReceipts.current.delete(pendingMessage.clientId);
      const deliveredMessage = mapChatMessage(created, currentUserId);
      setMessages((current) => ({
        ...current,
        [selectedChat.id]: confirmPendingMessage(current[selectedChat.id] ?? [], pendingMessage.clientId, deliveredMessage),
      }));
      setChats((currentChats) =>
        sortChats(
          currentChats.map((chat) =>
            chat.id === selectedChat.id ? updateChatSummary(chat, deliveredMessage) : chat
          )
        )
      );
      return true;
    } catch (error) {
      setMessages((current) => ({
        ...current,
        [selectedChat.id]: updateMessageStatus(current[selectedChat.id] ?? [], pendingMessage.clientId, "failed"),
      }));
      const uploadError = toMessageUploadError(error);
      setPageError(uploadError.message);
      return false;
    } finally {
      if (cancelledSendIdsRef.current.delete(pendingMessage.clientId)) {
        setSendTasks((current) => {
          const next = { ...current };
          delete next[pendingMessage.clientId];
          return next;
        });
      } else if (!queued) {
        finishSendTask(pendingMessage.clientId);
      }
    }
  };

  const sendCloudFileMessage = async (asset: CloudResourceDTO) => {
    if (!selectedChat || groupPersona.pending) return;
    if (scheduling) {
      setCloudFilePickerOpen(false);
      configureSchedule([{type: MESSAGE_TYPE_FILE, resource_id: asset.resource_id, label: asset.file_name}]);
      return;
    }
    if (!await moveToLatestMessageWindow()) return;
    const createdAt = Math.floor(Date.now() / 1000);
    const clientId = `temp:cloud-file:${Date.now()}:${Math.random().toString(36).slice(2, 8)}`;
    const pendingMessage: ChatMessage = {
      id: clientId,
      clientId,
      ...composerAuthor(anonymousLease),
      from: "self",
      type: MESSAGE_TYPE_FILE,
      kind: "file",
      time: formatTime(createdAt),
      createdAt,
      text: previewFromKind("file", ""),
      payload: {
        kind: "file",
        uri: asset.uri,
        mime_type: asset.mime_type,
        file_name: asset.file_name,
        file_size: asset.file_size,
      },
      status: "pending",
    };

    setMessages((current) => ({
      ...current,
      [selectedChat.id]: sortMessages([...(current[selectedChat.id] ?? []), pendingMessage]),
    }));
    setChats((currentChats) => sortChats(currentChats.map((chat) => (
      chat.id === selectedChat.id ? updateChatSummary(chat, pendingMessage) : chat
    ))));
    stickToBottomRef.current = true;
    triggerMessageEntrance(clientId);
    updateSendTask(clientId, 0.4);

    try {
      if (baseCacheScope && !submissionMode && selectedChat.purpose!=="submission" && !anonymousLease &&
        await queueDelivery({scope:baseCacheScope,chatId:selectedChat.id,id:clientId,type:MESSAGE_TYPE_FILE,
          resource:asset.resource_id,filename:asset.file_name,content:""})) return;
      const created = await sendComposerMessage(
        selectedChat.id,
        MESSAGE_TYPE_FILE,
        "",
        clientId,
        { identity: anonymousLease, resource: asset.resource_id },
      );
      updateSendTask(clientId, 0.9);
      const deliveredMessage = mapChatMessage(created, currentUserId);
      setMessages((current) => ({
        ...current,
        [selectedChat.id]: confirmPendingMessage(current[selectedChat.id] ?? [], clientId, deliveredMessage),
      }));
      setChats((currentChats) => sortChats(currentChats.map((chat) => (
        chat.id === selectedChat.id ? updateChatSummary(chat, deliveredMessage) : chat
      ))));
    } catch {
      setMessages((current) => ({
        ...current,
        [selectedChat.id]: updateMessageStatus(current[selectedChat.id] ?? [], clientId, "failed"),
      }));
    } finally {
      finishSendTask(clientId);
    }
  };

  const openGalleryPicker = () => {
    if (composerBusy) return;
    if (!requireComposerCapability("chat.message.send.image", 2, t("message.sendImage"))) return;
    setComposerMoreOpen(false);
    galleryInputRef.current?.click();
  };

  const openLocationPicker = () => {
    if (composerBusy || !requireComposerCapability("chat.message.send.location", 3, t("message.sendLocation"))) return;
    setComposerMoreOpen(false);
    suspendMobileComposerInput();
    setComposerActionSheet(null);
    setDesktopComposerTool(null);
    setLocationPickerOpen(true);
  };

  const sendLocationMessage = async (location: SelectedLocation, fromCurrentPosition: boolean) => {
    if (!selectedChat || groupPersona.pending) return;
    const { latitude, longitude, address, geocoding_provider: geocodingProvider } = location;
    if (scheduling) {
      setLocationPickerOpen(false);
      configureSchedule([{type: MESSAGE_TYPE_LOCATION, label: address || t("media.location"),
        content: JSON.stringify({ latitude, longitude, address, geocoding_provider: geocodingProvider })}]);
      return;
    }
    if (!await moveToLatestMessageWindow()) return;
    const accuracy = 100;
    const createdAt = Math.floor(Date.now() / 1000);
    const clientId = `temp:${Date.now()}:${Math.random().toString(36).slice(2, 8)}`;
    const pendingMessage: ChatMessage = {
      id: clientId,
      clientId,
      ...composerAuthor(anonymousLease),
      from: "self",
      type: MESSAGE_TYPE_LOCATION,
      kind: "location",
      time: formatTime(createdAt),
      createdAt,
      text: t("message.locationPlaceholder"),
      payload: {
        kind: "location",
        latitude,
        longitude,
        address,
        geocoding_provider: geocodingProvider,
      },
      status: "pending",
    };

    setLocationSending(true);
    setMessages((current) => ({
      ...current,
      [selectedChat.id]: sortMessages([...(current[selectedChat.id] ?? []), pendingMessage]),
    }));
    setChats((current) => sortChats(current.map((chat) => (
      chat.id === selectedChat.id ? updateChatSummary(chat, pendingMessage) : chat
    ))));
    stickToBottomRef.current = true;
    triggerMessageEntrance(clientId);
    updateSendTask(clientId, 0.15);

    try {
      const created = await sendComposerMessage(
        selectedChat.id,
        MESSAGE_TYPE_LOCATION,
        JSON.stringify({ latitude, longitude, address, geocoding_provider: geocodingProvider }),
        clientId,
        { identity: anonymousLease },
      );
      const deliveredMessage = mapChatMessage(created, currentUserId);
      updateSendTask(clientId, 0.9);
      setMessages((current) => ({
        ...current,
        [selectedChat.id]: confirmPendingMessage(current[selectedChat.id] ?? [], clientId, deliveredMessage),
      }));
      setChats((current) => sortChats(current.map((chat) => (
        chat.id === selectedChat.id ? updateChatSummary(chat, deliveredMessage) : chat
      ))));
      if (anonymousLease || !fromCurrentPosition) return;
      try {
        const candidates = await resolveTravelMapCandidates({ latitude, longitude, accuracy }, getActiveLocale());
        const candidate = candidates[0];
        if (candidate) {
          await api.checkInTravelMap({
            latitude,
            longitude,
            accuracy_meters: accuracy,
            region_code: candidate.regionCode,
            region_name: candidate.regionName,
            country_code: candidate.countryCode,
            country_name: candidate.countryName,
          });
        }
      } catch (checkInError) {
        console.warn("[location] automatic footprint check-in failed", checkInError);
      }
    } catch (error) {
      setMessages((current) => ({
        ...current,
        [selectedChat.id]: updateMessageStatus(current[selectedChat.id] ?? [], clientId, "failed"),
      }));
      setPageError(error instanceof ApiError ? error.message : t("location.sendFailed"));
    } finally {
      setLocationSending(false);
      finishSendTask(clientId);
    }
  };

  const openComposerFootprintActions = async () => {
    if (!selectedChat || composerBusy || travelMapSaving) return;
    setComposerMoreOpen(false);
    setTravelMapSaving(true);
    const chatId=selectedChat.id;
    try {
      const access = await api.getChatTravelMapAccess(chatId);
      if(selectedChatIdRef.current!==chatId)return;
      setChatTravelMapAccess(access);
      setDesktopComposerTool(null);
      if(access.authorized_by_me)setChatTravelMapOpen(true);
      else setChatTravelMapGrantConfirmOpen(true);
    } catch (error) {
      showToast(error instanceof ApiError ? error.message : t("travelMap.accessFailed"), "error");
    } finally {
      setTravelMapSaving(false);
    }
  };

  const grantChatTravelMap = async () => {
    if (!selectedChat || travelMapSaving) return;
    const chatId=selectedChat.id;
    if (!await moveToLatestMessageWindow()) return;
    if(selectedChatIdRef.current!==chatId)return;
    setTravelMapSaving(true);
    try {
      const access = await api.grantChatTravelMapAccess(chatId);
      if(selectedChatIdRef.current!==chatId)return;
      setChatTravelMapAccess(access);
      if (access.invitation_message) {
        const delivered = mapChatMessage(access.invitation_message, currentUserId);
        setMessages((current) => {
          const existing = current[selectedChat.id] ?? [];
          if (existing.some((message) => message.id === delivered.id)) return current;
          return { ...current, [selectedChat.id]: sortMessages([...existing, delivered]) };
        });
        stickToBottomRef.current = true;
        triggerMessageEntrance(String(delivered.id));
      }
      setChatTravelMapGrantConfirmOpen(false);
      setDesktopComposerTool(null);
      setChatTravelMapOpen(true);
      showToast(t("travelMap.chatAccessGranted"));
    } catch (error) {
      showToast(error instanceof ApiError ? error.message : t("travelMap.accessFailed"), "error");
    } finally {
      setTravelMapSaving(false);
    }
  };

  const revokeChatTravelMap = async () => {
    if (!selectedChat || travelMapSaving) return;
    setTravelMapSaving(true);
    try {
      const access = await api.revokeChatTravelMapAccess(selectedChat.id);
      if(selectedChatIdRef.current!==selectedChat.id)return;
      setChatTravelMapAccess(access);
      setComposerActionSheet(null);
      setChatTravelMapOpen(false);
      showToast(t("travelMap.accessRemoved"));
    } catch (error) {
      showToast(error instanceof ApiError ? error.message : t("travelMap.accessFailed"), "error");
    } finally {
      setTravelMapSaving(false);
    }
  };

  const patchTravelMapAccess = (messageId: number | string, access: TravelMapAccessDTO) => {
    if (!selectedChat) return;
    setMessages((current) => ({
      ...current,
      [selectedChat.id]: (current[selectedChat.id] ?? []).map((message) => (
        message.id === messageId && message.payload
          ? { ...message, payload: { ...message.payload, access } }
          : message
      )),
    }));
  };

  useEffect(() => {
    const openLocationMessage = (event: Event) => {
      setLocationMessagePreview((event as CustomEvent<{
        location: { latitude: number; longitude: number; address?: string };
        owner: TinyUserDTO;
      }>).detail);
    };
    window.addEventListener("sermo:location-message", openLocationMessage);
    return () => window.removeEventListener("sermo:location-message", openLocationMessage);
  }, []);

  useEffect(() => {
    const openForwardBundle = (event: Event) => {
      setForwardBundlePreview((event as CustomEvent<ChatMessagePayloadDTO>).detail);
    };
    window.addEventListener("sermo:forward-bundle", openForwardBundle);
    return () => window.removeEventListener("sermo:forward-bundle", openForwardBundle);
  }, []);

  useEffect(() => {
    const handleMapMessage = (event: Event) => {
      const detail = (event as CustomEvent<{
        messageId: number | string;
        owner?: TinyUserDTO;
        access?: TravelMapAccessDTO;
        chatGrant?: boolean;
        chatAccess?: ChatTravelMapAccessDTO;
        from: "self" | "other";
      }>).detail;
      if(travelMapSaving)return;
      if (detail.chatGrant) {
        void openComposerFootprintActions();
        return;
      }
      const peer = detail.from === "self" ? selectedDirectPeer : (detail.owner ?? selectedDirectPeer);
      if (!peer || travelMapSaving) return;
      const access = detail.access ?? { can_view_theirs: false, they_can_view_mine: false };
      if (detail.from === "other" && !access.they_can_view_mine) {
        setTravelMapSaving(true);
        void api.reciprocateTravelMapAccess(peer.user_id)
          .then((updated) => {
            patchTravelMapAccess(detail.messageId, updated);
            showToast(t("travelMap.accessAccepted"));
          })
          .catch((error) => showToast(error instanceof ApiError ? error.message : t("travelMap.accessFailed"), "error"))
          .finally(() => setTravelMapSaving(false));
        return;
      }
      setTravelMapMenu({ user: peer, access });
    };
    window.addEventListener("sermo:travel-map-message", handleMapMessage);
    return () => window.removeEventListener("sermo:travel-map-message", handleMapMessage);
  }, [selectedChat?.id, selectedDirectPeer?.user_id, travelMapSaving, composerBusy]);

  const openSharedTravelMap = () => {
    if (!travelMapMenu?.access.can_view_theirs) return;
    setTravelMapOtherUser(travelMapMenu.user);
    setTravelMapMenu(null);
    setTravelMapOpen(true);
  };

  const revokeTravelMapAccess = async () => {
    if (!travelMapMenu) return;
    setTravelMapSaving(true);
    try {
      await api.revokeTravelMapAccess(travelMapMenu.user.user_id);
      if (selectedChat) {
        setMessages((current) => ({
          ...current,
          [selectedChat.id]: (current[selectedChat.id] ?? []).map((message) => (
            message.kind === "map_access" && message.payload?.access
              ? { ...message, payload: { ...message.payload, access: { ...message.payload.access, they_can_view_mine: false } } }
              : message
          )),
        }));
      }
      setTravelMapMenu((current) => current ? {
        ...current,
        access: { ...current.access, they_can_view_mine: false },
      } : current);
      setTravelMapRevokeConfirmOpen(false);
      showToast(t("travelMap.accessRemoved"));
    } catch (error) {
      showToast(error instanceof ApiError ? error.message : t("travelMap.accessFailed"), "error");
    } finally {
      setTravelMapSaving(false);
    }
  };

  function mediaDraft(file: File, kind = resolveMediaKind(file), duration?: number): ScheduleDraft {
    return { file, kind, type: messageTypeFromKind(kind), duration,
      label: kind === "audio" ? `${t("media.audio")} · ${Math.ceil(duration ?? 0)}″` : file.name || previewFromKind(kind, "") };
  }

  const handleMediaSelection = async (event: ChangeEvent<HTMLInputElement>, source: "gallery" | "file") => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (!files.length) return;
    setComposerMoreOpen(false);
    if (openPhotoEditor(files)) return;
    if (scheduling) {
      configureSchedule(files.map(file => mediaDraft(file, source === "file" ? "file" : resolveMediaKind(file))));
      return;
    }

    await Promise.all(
      files.map(async (file) => {
        try {
          const kind = source === "file" ? "file" : resolveMediaKind(file);
          if (kind === "image" && !requireComposerCapability("chat.message.send.image", 2, t("message.sendImage"))) return;
          if (kind === "video" && !requireComposerCapability("chat.message.send.video", 5, t("message.sendVideo"))) return;
          await sendUploadedMediaMessage(kind, file, source === "file" ? { file_name: file.name, file_size: file.size } : {});
        } catch (error) {
          const uploadError = toMessageUploadError(error);
          setPageError(uploadError.message);
        }
      })
    );
  };

  const closeClipboardUpload = () => {
    clipboardPreviewUrlsRef.current.forEach((uri) => URL.revokeObjectURL(uri));
    clipboardPreviewUrlsRef.current.clear();
    setClipboardUpload(null);
  };

  const openUploadCandidate = (files: File[], source: ClipboardUploadCandidate["source"]) => {
    closeClipboardUpload();
    if (files.every(file => resolveMediaKind(file) === "image") && openPhotoEditor(files)) return;
    const previewUris = files.map((file) => {
      if (!file.type.startsWith("image/")) return null;
      const uri = URL.createObjectURL(file);
      clipboardPreviewUrlsRef.current.add(uri);
      return uri;
    });
    setComposerMoreOpen(false);
    setClipboardUpload({ files, previewUris, source });
  };

  const openPhotoEditor = (files: File[]) => {
    const images = files.filter(file => resolveMediaKind(file) === "image");
    if (!images.length) return false;
    if (!session || !selectedChat || selectedChat.id <= 0 || photoEditor) return true;
    if (!requireComposerCapability("chat.message.send.image", 2, t("message.sendImage"))) return true;
    setFlashPermission(false);
    setComposerMoreOpen(false);
    setPhotoEditor({
      files: images,
      scheduled: scheduling ? new Map() : undefined,
      others: files.filter(file => resolveMediaKind(file) !== "image"),
      chatId: selectedChat.id,
      scope: `${session.user.space_id}:${session.user.user_id}`,
      identity: anonymousLease,
    });
    return true;
  };

  const sendEditedPhoto = async (file: File, flash: boolean, clientId: string) => {
    if (photoEditor?.scheduled) {
      photoEditor.scheduled.set(clientId, file);
      return;
    }
    if (!photoEditor || !selectedChat || selectedChat.id !== photoEditor.chatId || !await moveToLatestMessageWindow()) {
      throw new Error("Photo conversation is unavailable");
    }
    const {chatId, scope, identity} = photoEditor;
    if (!flash && !identity && !anonymousLease && scope===baseCacheScope && !submissionMode && selectedChat.purpose!=="submission") {
      if (!await sendUploadedMediaMessage("image",file,{},undefined,clientId)) throw new Error(t("upload.failed"));
      return;
    }
    let created: ChatMessageDTO;
    if (flash && !identity) {
      created = await api.sendFlashImage(chatId, file, clientId, scope);
    } else {
      const upload = await uploadMessageMedia(file, "image", undefined, undefined, scope);
      created = await sendComposerMessage(chatId, MESSAGE_TYPE_IMAGE, "", clientId, { identity, resource: upload.resource?.resource_id, scope });
    }
    const delivered = mapChatMessage(created, currentUserId);
    setMessages(current => ({
      ...current,
      [chatId]: confirmPendingMessage(current[chatId] ?? [], clientId, delivered),
    }));
    setChats(current => sortChats(current.map(chat => chat.id === chatId
      ? updateChatSummary(chat, delivered) : chat)));
    stickToBottomRef.current = true;
    triggerMessageEntrance(delivered.clientId);
  };

  const handleComposerPaste = (event: ReactClipboardEvent<HTMLDivElement>) => {
    const itemFiles = Array.from(event.clipboardData.items)
      .filter((item) => item.kind === "file")
      .map((item) => item.getAsFile())
      .filter((file): file is File => file !== null);
    const files = itemFiles.length ? itemFiles : Array.from(event.clipboardData.files);
    if (!files.length) return;

    event.preventDefault();
    openUploadCandidate(files, "clipboard");
  };

  const hasDraggedFiles = (event: ReactDragEvent<HTMLElement>) => Array.from(event.dataTransfer.types).includes("Files");

  const canAcceptDesktopFileDrop = () => (
    Boolean(displayedChat)
    && !composerBusy
    && typeof window !== "undefined"
    && window.matchMedia("(min-width: 720px)").matches
  );

  const handleFileDragEnter = (event: ReactDragEvent<HTMLElement>) => {
    if (!hasDraggedFiles(event) || !canAcceptDesktopFileDrop()) return;
    event.preventDefault();
    fileDropDepthRef.current += 1;
    setFileDropActive(true);
  };

  const handleFileDragOver = (event: ReactDragEvent<HTMLElement>) => {
    if (!hasDraggedFiles(event) || !canAcceptDesktopFileDrop()) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
  };

  const handleFileDragLeave = (event: ReactDragEvent<HTMLElement>) => {
    if (!fileDropActive) return;
    event.preventDefault();
    fileDropDepthRef.current = Math.max(0, fileDropDepthRef.current - 1);
    if (fileDropDepthRef.current === 0) setFileDropActive(false);
  };

  const handleFileDrop = (event: ReactDragEvent<HTMLElement>) => {
    if (!hasDraggedFiles(event) || !canAcceptDesktopFileDrop()) return;
    event.preventDefault();
    const files = Array.from(event.dataTransfer.files);
    fileDropDepthRef.current = 0;
    setFileDropActive(false);
    if (files.length) openUploadCandidate(files, "drop");
  };

  useEffect(() => {
    if (!fileDropActive) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      fileDropDepthRef.current = 0;
      setFileDropActive(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [fileDropActive]);

  const confirmClipboardUpload = async () => {
    if (!clipboardUpload) return;
    const files = clipboardUpload.files;
    closeClipboardUpload();
    if (openPhotoEditor(files)) return;
    if (scheduling) {
      configureSchedule(files.map(file => mediaDraft(file)));
      return;
    }
    await Promise.all(
      files.map(async (file) => {
        try {
          const kind = resolveMediaKind(file);
          if (kind === "image" && !requireComposerCapability("chat.message.send.image", 2, t("message.sendImage"))) return;
          if (kind === "video" && !requireComposerCapability("chat.message.send.video", 5, t("message.sendVideo"))) return;
          await sendUploadedMediaMessage(kind, file, kind === "file" ? { file_name: file.name, file_size: file.size } : {});
        } catch (error) {
          const uploadError = toMessageUploadError(error);
          setPageError(uploadError.message);
        }
      })
    );
  };

  const insertDesktopVoiceText=async(attempt:number,live:LiveTranscription|null)=>{
    if(desktopTextBusy.current)return;
    desktopTextBusy.current=true;
    voicePreviewAudioRef.current?.pause();
    setVoiceComposer(current=>({...current,phase:'transcribing'}));
    const result=await(live?.finish()??Promise.resolve({ok:false,text:''}));
    if(attempt!==recordingAttemptRef.current)return;
    desktopTextBusy.current=false;
    const text=result.text.trim();
    if(!text){showToast(t('voiceLive.noText'),'info');desktopTextRequested.current=false;setVoiceComposer(current=>({...current,phase:'recorded'}));return;}
    if(!result.ok)showToast(t('voiceLive.incomplete'),'info');
    const current=latestVoiceDraft.current;
    updateDraft(current?`${current}\n${text}`:text);
    resetVoiceComposer();setDesktopComposerTool(null);
    requestAnimationFrame(()=>mentionEditorRef.current?.focus());
  };

  const startVoiceRecording = async () => {
    if (composerBusy || voiceComposer.open) return;
    if (!requireComposerCapability("chat.message.send.audio", 3, t("message.sendAudio"))) return;
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setPageError(t("audio.unsupported"));
      return;
    }

    mentionEditorRef.current?.blur();
    setComposerMoreOpen(false);
    const attempt = recordingAttemptRef.current + 1;
    recordingAttemptRef.current = attempt;
    desktopLiveRef.current?.cancel();desktopTextRequested.current=false;
    setDesktopTranscript({status:'connecting',text:'',finalText:'',partialText:''});
    recordingCancelledRef.current = false;
    recordingStopRequestedRef.current = false;
    recordingChunksRef.current = [];
    setVoiceComposer({
      open: true,
      phase: "requesting",
      durationSeconds: 0,
      bars: Array.from({ length: 12 }, () => 0.16),
      blob: null,
      mimeType: "",
    });

    try {
      const capture = await createNoiseReducedAudioCapture(AUDIO_SPECTRUM_WINDOW_SIZE);
      if (attempt !== recordingAttemptRef.current) {
        capture.cleanup();
        return;
      }
      const mimeType = preferredAudioMimeType();
      audioCaptureRef.current = capture;
      const live=startChatLiveTranscription(value=>{if(attempt===recordingAttemptRef.current)setDesktopTranscript(value)});
      desktopLiveRef.current=live;
      await live.attach(capture.stream,capture.analyser?.context as AudioContext|null);
      if(attempt!==recordingAttemptRef.current){live.cancel();capture.cleanup();return;}
      const mediaRecorder = mimeType ? new MediaRecorder(capture.stream, { mimeType }) : new MediaRecorder(capture.stream);
      mediaRecorderRef.current = mediaRecorder;

      mediaRecorder.ondataavailable = (recordEvent) => {
        if(attempt!==recordingAttemptRef.current)return;
        if (recordEvent.data.size > 0) {
          recordingChunksRef.current.push(recordEvent.data);
        }
      };

      mediaRecorder.onstop = async () => {
        if(attempt!==recordingAttemptRef.current)return;
        await live.flush();
        if(attempt!==recordingAttemptRef.current)return;
        const nextMimeType = mediaRecorder.mimeType || mimeType || "audio/webm";
        const blob = new Blob(recordingChunksRef.current, { type: nextMimeType });
        const durationSeconds = Math.min(
          AUDIO_MAX_DURATION_SECONDS,
          Math.max(0, (Date.now() - recordingStartedAtRef.current) / 1000),
        );
        cleanupRecordingResources();
        if (recordingCancelledRef.current) {
          resetVoiceComposer();
          return;
        }
        if (blob.size < AUDIO_MIN_SIZE || durationSeconds < 0.4) {
          resetVoiceComposer();
          showToast(t("audio.tooShort"), "error");
          return;
        }
        const previewUri = URL.createObjectURL(blob);
        setVoicePreviewUri((current) => {
          if (current) URL.revokeObjectURL(current);
          return previewUri;
        });
        setVoiceComposer((current) => ({
          ...current,
          open: true,
          phase: "recorded",
          durationSeconds,
          blob,
          mimeType: nextMimeType,
          analyser: null,
        }));
        void live.finish();
        if(desktopTextRequested.current)void insertDesktopVoiceText(attempt,live);
      };

      mediaRecorder.start();
      recordingStartedAtRef.current = Date.now();
      setVoiceComposer({
        open: true,
        phase: "recording",
        durationSeconds: 0,
        bars: Array.from({ length: 12 }, () => 0.2),
        analyser: capture.analyser,
        blob: null,
        mimeType: mediaRecorder.mimeType || mimeType || "audio/webm",
      });
      if (recordingStopRequestedRef.current && mediaRecorder.state === "recording") {
        mediaRecorder.stop();
        return;
      }

      recordingTimerRef.current = window.setInterval(() => {
        const durationSeconds = Math.min(AUDIO_MAX_DURATION_SECONDS, (Date.now() - recordingStartedAtRef.current) / 1000);
        setVoiceComposer((current) => ({
          ...current,
          durationSeconds,
        }));
        if (durationSeconds >= AUDIO_MAX_DURATION_SECONDS && mediaRecorderRef.current?.state === "recording") {
          recordingStopRequestedRef.current = true;
          mediaRecorderRef.current.stop();
          window.clearInterval(recordingTimerRef.current ?? 0);
          recordingTimerRef.current = null;
        }
      }, 120);
    } catch (error) {
      if (attempt !== recordingAttemptRef.current) return;
      resetVoiceComposer();
      const errorName = error instanceof DOMException ? error.name : "";
      const message = errorName === "NotAllowedError"
        ? t("audio.permissionRequired")
        : errorName === "NotFoundError"
          ? t("audio.noMicrophone")
          : errorName === "NotReadableError"
            ? t("audio.inUse")
            : t("audio.startUnavailable");
      setPageError(message);
    }
  };

  const stopVoiceRecording = () => {
    if (mediaRecorderRef.current?.state !== "recording") return;
    setVoiceComposer((current) => ({ ...current, phase: "stopping" }));
    recordingStopRequestedRef.current = true;
    mediaRecorderRef.current.stop();
  };

  const cancelVoiceRecording = () => {
    recordingAttemptRef.current += 1;
    recordingCancelledRef.current = true;
    desktopLiveRef.current?.cancel();
    if (mediaRecorderRef.current?.state === "recording") {
      mediaRecorderRef.current.stop();
    }
    resetVoiceComposer();
  };

  const convertDesktopVoiceToText=()=>{
    if(!['recording','recorded'].includes(voiceComposer.phase)||desktopTextBusy.current)return;
    desktopTextRequested.current=true;
    if(voiceComposer.phase==='recording')stopVoiceRecording();
    else void insertDesktopVoiceText(recordingAttemptRef.current,desktopLiveRef.current);
  };

  useEffect(()=>{
    if((desktopComposerTool!=='voice'||mobileComposerLayout)&&(voiceComposer.open||desktopLiveRef.current))cancelVoiceRecording();
  },[desktopComposerTool,mobileComposerLayout]);

  const toggleVoicePreview = async () => {
    const audio = voicePreviewAudioRef.current;
    if (!audio || voiceComposer.phase !== "recorded") return;
    if (!audio.paused) {
      audio.pause();
      return;
    }
    threadVoicePlayer.stop();
    try {
      await audio.play();
    } catch {
      setVoicePreviewPlaying(false);
      setPageError(t("audio.previewFailed"));
    }
  };

  const sendRecordedVoiceMessage = async () => {
    if (!voiceComposer.blob || !selectedChat) return;

    voicePreviewAudioRef.current?.pause();
    setVoicePreviewPlaying(false);
    const extension = voiceComposer.mimeType.includes("mp4") ? "m4a" : voiceComposer.mimeType.includes("ogg") ? "ogg" : "webm";
    const file = new File([voiceComposer.blob], `voice-message.${extension}`, {
      type: voiceComposer.mimeType || "audio/webm",
    });

    setVoiceComposer((current) => ({ ...current, phase: "sending" }));
    const result = await desktopLiveRef.current?.finish();
    const sent = await sendUploadedMediaMessage("audio", file, {
      duration_seconds: voiceComposer.durationSeconds,
    }, result?.receipt);
    resetVoiceComposer();
    if (!sent) showToast(t("audio.sendRetry"), "error");
  };


  const refreshChats = async () => {
    const rows = await api.getChats(undefined, purpose, submissionMode ? submissionView : undefined);
    replaceChatsFromServer(rows);
  };

  const replaceSubmissionChat = (chat: ChatDTO) => {
    const mapped = mapChat(chat, currentUserId);
    setChats((current) => sortChats(current.map((item) => item.id === mapped.id ? mapped : item)));
  };

  const chooseSubmissionView = (role: "author" | "reviewer") => {
    setSubmissionStatusFilter("all");
    setSubmissionView(role);
    navigate(`/app/submissions?view=${role}`);
  };

  const submitCurrentSubmission = async () => {
    if (!selectedChat || !isSubmissionOriginator || submissionActionBusy) return;
    try {
      setSubmissionActionBusy(true);
      replaceSubmissionChat(await api.submitSubmission(selectedChat.id));
      showToast(t("submission.submitted"), "success");
    } catch (error) {
      showToast(error instanceof ApiError ? error.message : t("submission.actionFailed"), "error");
    } finally {
      setSubmissionActionBusy(false);
    }
  };

  const reviewCurrentSubmission = async (action: "revision" | "terminate" | "ready") => {
    if (!selectedChat || submissionActionBusy) return;
    try {
      setSubmissionActionBusy(true);
      replaceSubmissionChat(await api.reviewSubmission(selectedChat.id, action));
      setSubmissionReviewSheetOpen(false);
      showToast(t(`submission.reviewed.${action}` as TranslationKey), "success");
    } catch (error) {
      showToast(error instanceof ApiError ? error.message : t("submission.actionFailed"), "error");
    } finally {
      setSubmissionActionBusy(false);
    }
  };

  const withdrawCurrentSubmission = async () => {
    if (!selectedChat || !isSubmissionOriginator || submissionActionBusy) return;
    try {
      setSubmissionActionBusy(true);
      replaceSubmissionChat(await api.withdrawSubmission(selectedChat.id));
      setSubmissionWithdrawConfirmOpen(false);
      showToast(t("submission.withdrawn"), "success");
    } catch (error) {
      showToast(error instanceof ApiError ? error.message : t("submission.actionFailed"), "error");
    } finally {
      setSubmissionActionBusy(false);
    }
  };

  const beginSubmissionPublish = () => {
    setSubmissionPublishSelection(true);
    setMessageSelectionMode(true);
    setSelectedMessageClientIds([]);
    setSubmissionReviewSheetOpen(false);
  };

  const composeSubmissionForSquare = () => {
    if (!selectedChat) return;
    const messageIds = eligibleForwardMessages().map((message) => message.id as number);
    if (!messageIds.length) {
      showToast(t("submission.selectMessages"), "error");
      return;
    }
    setSubmissionPublishSelection(false);
    finishMessageSelection();
    navigate("/app/square", { state: { squareChatRecordDraft: { messageIds, text: selectedChat.title } } });
  };

  const copyMessageText = async (linkOnly = false) => {
    if (!messageMenu || messageMenu.message.kind !== "text") return;
    try {
      const text = messageMenu.message.payload?.text ?? messageMenu.message.text;
      const selected = !linkOnly && messageMenu.selection;
      const value = linkOnly ? extractFirstMessageUrl(text) || messageMenu.message.payload?.link_preview?.url : selected ? selected.text : text;
      if (!value) return;
      const copied = selected ? await copyExactText(value) : await copyText(value);
      if (!copied) throw new Error(t("common.copyFailed"));
      if (!linkOnly && selectedChat?.type === "group" && messageMenu.message.from !== "self" && typeof messageMenu.message.id === "number") {
        reportGroupCopies(selectedChat.id,currentUserId,[messageMenu.message.id]);
      }
      setMessageMenu(null);
      showToast(linkOnly ? t("common.linkCopied") : selected ? t("message.selectionCopied") : t("message.batchCopied", { count: 1 }));
    } catch (apiError) {
      const message = apiError instanceof Error ? apiError.message : t("common.copyFailed");
      setPageError(message);
    }
  };

  const downloadChatMessageAttachment = async (message: ChatMessage) => {
    if (!["image", "video", "audio", "file"].includes(message.kind)) return false;
    const rawUri = message.payload?.uri;
    if (!rawUri) return false;
    const uri = resolveStableResourceUri(rawUri) ?? rawUri;
    const safeId = String(message.id).replace(/[^a-zA-Z0-9_-]/g, "") || String(Date.now());
    const suppliedName = message.payload?.file_name?.trim();
    const fallbackName = message.kind === "audio"
      ? `sermo-audio-${safeId}`
      : message.kind === "video"
        ? `sermo-video-${safeId}`
        : message.kind === "file"
          ? `sermo-file-${safeId}`
          : `sermo-image-${safeId}`;

    try {
      const response = await fetch(uri);
      if (!response.ok) throw new Error("download_failed");
      const blob = await response.blob();
      const extension = blob.type.split("/")[1]?.replace("jpeg", "jpg").replace("mpeg", "mp3").replace(/[^a-zA-Z0-9]/g, "") || (message.kind === "audio" ? "webm" : "bin");
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = objectUrl;
      anchor.download = suppliedName || `${fallbackName}.${extension}`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
      return true;
    } catch {
      const anchor = document.createElement("a");
      anchor.href = uri;
      anchor.download = suppliedName || fallbackName;
      anchor.rel = "noreferrer";
      anchor.target = "_blank";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      return true;
    }
  };

  const downloadMessageAttachment = async () => {
    if (!messageMenu || !["image", "video", "audio", "file"].includes(messageMenu.message.kind)) return;
    if (messageMenu.message.kind === "audio" && !requireComposerCapability("chat.message.download.audio", 8, t("audio.download"))) return;
    await downloadChatMessageAttachment(messageMenu.message);
    setMessageMenu(null);
  };

  const selectedActionMessages = (clientIds = selectedMessageClientIds) => {
    const selectedIds = new Set(clientIds);
    return selectedMessages.filter((message) => selectedIds.has(message.clientId));
  };

  const eligibleSelectionMessages = (action: MessageSelectionAction) => selectedActionMessages().filter((message) => {
    if (action === "copy") return message.kind === "text" && Boolean(message.text.trim());
    if (action === "save") {
      if (!["image", "video", "audio", "file"].includes(message.kind) || !message.payload?.uri) return false;
      return message.kind !== "audio" || canDownloadAudio;
    }
    return canRecallMessage(message);
  });

  const canForwardMessage = (message: ChatMessage) => (
    typeof message.id === "number" && message.id > 0
    && (message.type !== MESSAGE_TYPE_FLASH_IMAGE || message.from === "self")
    && !["system", "official_notice", "submission_invite", "chronelle_invite", "weather_city_request", "map_access", "forward_bundle", "voice_call"].includes(message.kind)
  );

  const eligibleForwardMessages = () => selectedActionMessages().filter(canForwardMessage);

  const selectionActionAvailability = {
    forward: eligibleForwardMessages().length > 0,
    copy: eligibleSelectionMessages("copy").length > 0,
    save: eligibleSelectionMessages("save").length > 0,
    delete: selectedMessageClientIds.length > 0,
    recall: eligibleSelectionMessages("recall").length > 0,
  };

  const forwardPreviewMessage = (message: ChatMessage): ChatMessageDTO => {
    const member = selectedChat?.detail.members.find((item) => item.userId === message.userId);
    return {
      message_id: message.id as number,
      client_message_id: message.clientId,
      user: {
        user_id: message.userId ?? 0,
        name: message.name,
        official: member?.official,
        operator: member?.operator,
        anonymous: message.anonymous,
        avatar_uri: message.avatarUri,
        is_permanent_vip: message.isPermanentVip,
        chat_bubble_style: message.chatBubbleStyle,
        avatar_frame_style: message.avatarFrameStyle,
      },
      type: message.type,
      content: message.text,
      payload: message.payload,
      reply_to: message.replyTo,
      mentions: message.mentions,
      created_at: message.createdAt,
    };
  };

  const finishMessageSelection = () => {
    setMessageSelectionMode(false);
    setSelectedMessageClientIds([]);
    setMessageSelectionActionPrompt(null);
    setSubmissionPublishSelection(false);
  };

  const executeSelectionAction = async (action: MessageSelectionAction, clientIds: string[]) => {
    const targets = selectedActionMessages(clientIds);
    if (!targets.length) {
      setMessageSelectionActionPrompt(null);
      return;
    }
    setMessageSelectionAction(action);
    setMessageSelectionActionPrompt(null);
    try {
      if (action === "copy") {
        const copyValue = targets.length === 1
          ? targets[0].text.trim()
          : targets.map((message) => `${message.name}: ${message.text.trim()}`).join("\n");
        if (!await copyText(copyValue)) throw new Error(t("common.copyFailed"));
        if(selectedChat?.type === "group")reportGroupCopies(selectedChat.id,currentUserId,targets.filter(message=>message.kind==="text" && message.from!=="self" && typeof message.id==="number").map(message=>message.id as number));
        showToast(t("message.batchCopied", { count: targets.length }));
        finishMessageSelection();
        return;
      }

      if (action === "save") {
        for (const message of targets) {
          await downloadChatMessageAttachment(message);
          // Give mobile browsers a frame to register each user-initiated download.
          await new Promise((resolve) => window.setTimeout(resolve, 80));
        }
        showToast(t("message.batchSaved", { count: targets.length }));
        finishMessageSelection();
        return;
      }

      const recalledIds = targets
        .map((message) => message.id)
        .filter((messageId): messageId is number => typeof messageId === "number");
      for (const messageId of recalledIds) await api.deleteMessage(messageId, "everyone");
      if(selectedChat)window.dispatchEvent(new CustomEvent(GROUP_COPY_REMOVED,{detail:{chatId:selectedChat.id,ids:recalledIds}}));
      targets.forEach((message) => purgeCachedMedia([message.payload?.uri, message.payload?.thumbnail_uri]));
      const recalledClientIds = new Set(targets.map((message) => message.clientId));
      const nextThreadMessages = selectedMessages.filter((message) => !recalledClientIds.has(message.clientId));
      setPinnedMessages((current) => current.filter((pin) => !recalledIds.includes(pin.message.message_id)));
      setMessages((current) => ({ ...current, [selectedChat!.id]: nextThreadMessages }));
      if (cacheScope && selectedChat) {
        const nextSnapshot = {
          messages: nextThreadMessages,
          hasOlderMessages,
          hasNewerMessages,
          scrollTop: messageScrollRef.current?.scrollTop ?? 0,
          updatedAt: Date.now(),
        };
        chatCache.setThread(cacheScope, selectedChat.id, nextSnapshot);
        void chatCache.persistThread(cacheScope, selectedChat.id, nextSnapshot);
      }
      await refreshChats();
      showToast(t("message.batchRecalled", { count: targets.length }));
      finishMessageSelection();
    } catch (apiError) {
      showToast(apiError instanceof ApiError ? apiError.message : apiError instanceof Error ? apiError.message : t("common.operationFailed"), "error");
    } finally {
      setMessageSelectionAction(null);
    }
  };

  const requestSelectionAction = (action: MessageSelectionAction) => {
    if (!selectedMessageClientIds.length || messageSelectionAction) return;
    const eligible = eligibleSelectionMessages(action);
    if (!eligible.length) return;
    if (action === "recall" || eligible.length !== selectedMessageClientIds.length) {
      setMessageSelectionActionPrompt({
        action,
        eligibleClientIds: eligible.map((message) => message.clientId),
        total: selectedMessageClientIds.length,
      });
      return;
    }
    void executeSelectionAction(action, eligible.map((message) => message.clientId));
  };

  const openForwardPicker = () => {
    const eligibleMessages = eligibleForwardMessages();
    const eligibleIds = eligibleMessages.map((message) => message.id as number);
    if (!eligibleIds.length) {
      showToast(t("message.forwardUnavailable"), "error");
      return;
    }
    if (eligibleIds.length !== selectedMessageClientIds.length) {
      showToast(t("message.forwardPartial", { eligible: eligibleIds.length, total: selectedMessageClientIds.length }));
    }
    setForwardExcerpt(undefined);
    setForwardSourceMessageIds(eligibleIds);
    setForwardSourcePreviewMessages(eligibleMessages.map(forwardPreviewMessage));
    setForwardTargetChatIds([]);
    setForwardMode(eligibleIds.length > 1 || eligibleMessages.some((message) => message.kind === "audio" && message.from !== "self") ? "bundle" : "individual");
    setForwardRouteOpen(true);
  };

  const openSingleMessageForwardPicker = (message: ChatMessage, source?: ChatMessageDTO, excerpt?: MessageExcerpt) => {
    if (!canForwardMessage(message)) return false;
    const fromPinnedDrawer = messageMenu?.origin === "pinned";
    setMessageMenu(null);
    if (fromPinnedDrawer) setPinnedDrawerOpen(false);
    setForwardSourceMessageIds([message.id as number]);
    setForwardExcerpt(excerpt);
    setForwardSourcePreviewMessages(excerpt ? [] : [source ?? forwardPreviewMessage(message)]);
    setForwardTargetChatIds([]);
    setForwardMode(message.kind === "audio" && message.from !== "self" ? "bundle" : "individual");
    if (excerpt) setForwardPickerOpen(true);
    else setForwardRouteOpen(true);
    return true;
  };

  const forwardPreviewMedia = (message: ChatMessageDTO, close: () => void) => {
    if (!message.is_deleted && openSingleMessageForwardPicker(mapChatMessage(message, currentUserId), message)) close();
  };
  const replyToPreviewMedia = (message: ChatMessageDTO, chatId: number, origin: 'chat' | 'pinned' | 'search') => {
    if (selectedChatIdRef.current !== chatId || message.is_deleted) return;
    startReply(mapChatMessage(message, currentUserId), origin);
  };

  const submitForwardMessages = async () => {
    if (!forwardSourceMessageIds.length || !forwardTargetChatIds.length || forwardSending) return;
    if (forwardRequiresBundle && forwardMode === "individual") {
      showToast(t("message.forwardAudioBundleOnly"), "error");
      return;
    }
    if (selectedChat && forwardTargetChatIds.includes(selectedChat.id) && !await moveToLatestMessageWindow()) return;
    try {
      setForwardSending(true);
      const result = await api.forwardMessages(forwardSourceMessageIds, forwardTargetChatIds, forwardMode, forwardExcerpt);
      if (selectedChat && forwardTargetChatIds.includes(selectedChat.id)) {
        const additions = result.messages
          .filter((entry) => entry.chat_id === selectedChat.id)
          .map((entry) => mapChatMessage(entry.message, currentUserId));
        for (const message of additions) {
          if (referenceBubbleArtist(message)) triggerMessageEntrance(message.clientId, 620);
        }
        setMessages((current) => ({
          ...current,
          [selectedChat.id]: mergeMessages(current[selectedChat.id] ?? [], additions, { matchLegacyPending: false }),
        }));
      }
      setForwardPickerOpen(false);
      finishMessageSelection();
      await refreshChats();
      showToast(t("message.forwarded", { chats: forwardTargetChatIds.length }));
    } catch (error) {
      showToast(error instanceof ApiError ? error.message : t("message.forwardFailed"), "error");
    } finally {
      setForwardSending(false);
    }
  };

  const composeForwardBundleForSquare = () => {
    if (!forwardSourceMessageIds.length || forwardSending || forwardContainsFlash) return;
    const messageIds = [...forwardSourceMessageIds];
    setForwardRouteOpen(false);
    setForwardPickerOpen(false);
    finishMessageSelection();
    navigate("/app/square", {
      state: { squareChatRecordDraft: { messageIds, previewMessages: forwardSourcePreviewMessages, firstPersonUserId: currentUserId } },
    });
  };

  const deleteMessage = async (scope: "me" | "everyone") => {
    if (!selectedChat || !messageMenu) return;

    if (typeof messageMenu.message.id !== "number") {
      const removedMessage = messageMenu.message;
      if (removedMessage.status==="pending" && baseCacheScope && !await removeDelivery(baseCacheScope,removedMessage.clientId).catch(()=>true)) return;
      if (removedMessage.status === "pending") cancelledSendIdsRef.current.add(removedMessage.clientId);
      setMessages((current) => ({
        ...current,
        [selectedChat.id]: (current[selectedChat.id] ?? []).filter((message) => message.clientId !== removedMessage.clientId),
      }));
      setSendTasks((current) => {
        const next = { ...current };
        delete next[removedMessage.clientId];
        return next;
      });
      if (removedMessage.localPreviewUri) {
        releaseLocalMedia(removedMessage.localPreviewUri);
        localObjectUrlsRef.current.delete(removedMessage.localPreviewUri);
      }
      setMessageMenu(null);
      return;
    }

    try {
      setMessageDeleteState("deleting");
      const deletedMessage = messageMenu.message;
      await api.deleteMessage(deletedMessage.id as number, scope);
      window.dispatchEvent(new CustomEvent(GROUP_COPY_REMOVED,{detail:{chatId:selectedChat.id,ids:[deletedMessage.id]}}));
      purgeCachedMedia([
        deletedMessage.payload?.uri,
        deletedMessage.payload?.thumbnail_uri,
      ]);
      if (deletedMessage.localPreviewUri) {
        releaseLocalMedia(deletedMessage.localPreviewUri);
        localObjectUrlsRef.current.delete(deletedMessage.localPreviewUri);
      }
      const nextThreadMessages = (messagesByChatRef.current[selectedChat.id] ?? []).filter((message) => message.clientId !== deletedMessage.clientId);
      if (typeof deletedMessage.id === "number") {
        setPinnedMessages((current) => current.filter((pin) => pin.message.message_id !== deletedMessage.id));
      }
      setMessages((current) => ({
        ...current,
        [selectedChat.id]: nextThreadMessages,
      }));
      if (cacheScope) {
        const nextSnapshot = {
          messages: nextThreadMessages,
          hasOlderMessages,
          hasNewerMessages,
          scrollTop: messageScrollRef.current?.scrollTop ?? 0,
          updatedAt: Date.now(),
        };
        chatCache.setThread(cacheScope, selectedChat.id, nextSnapshot);
        void chatCache.persistThread(cacheScope, selectedChat.id, nextSnapshot);
      }
      setMessageMenu(null);
      if (isWeatherCityRequest(deletedMessage)) refreshChatWeather();
      await refreshChats();
      showToast(t("message.deleted"));
    } catch (apiError) {
      showToast(apiError instanceof ApiError ? apiError.message : t("message.deleteFailed"), "error");
    } finally {
      setMessageDeleteState("idle");
    }
  };

  const deleteSelectedMessages = async () => {
    if (!selectedChat || !selectedMessageClientIds.length) return;
    const selectedIdSet = new Set(selectedMessageClientIds);
    const targets = selectedMessages.filter((message) => selectedIdSet.has(message.clientId));
    if (!targets.length) {
      cancelMessageSelection();
      return;
    }
    const remoteIds = targets
      .map((message) => message.id)
      .filter((messageId): messageId is number => typeof messageId === "number");

    try {
      setMessageDeleteState("deleting");
      const deletedRemoteIds = remoteIds.length ? (await api.deleteMessages(remoteIds)).deleted_message_ids : [];
      const committing = new Set<string>();
      if (baseCacheScope) for (const message of targets) {
        if (message.status==="pending" && !await removeDelivery(baseCacheScope,message.clientId).catch(()=>true)) committing.add(message.clientId);
      }
      const deletedTargets = targets.filter(message => !committing.has(message.clientId) && (typeof message.id !== "number" || deletedRemoteIds.includes(message.id)));
      const deletedClientIds = new Set(deletedTargets.map(message => message.clientId));
      if(selectedChat)window.dispatchEvent(new CustomEvent(GROUP_COPY_REMOVED,{detail:{chatId:selectedChat.id,ids:deletedRemoteIds}}));

      deletedTargets.forEach((message) => {
        if (message.status === "pending") cancelledSendIdsRef.current.add(message.clientId);
        purgeCachedMedia([message.payload?.uri, message.payload?.thumbnail_uri]);
        if (message.localPreviewUri) {
          releaseLocalMedia(message.localPreviewUri);
          localObjectUrlsRef.current.delete(message.localPreviewUri);
        }
      });
      setSendTasks((current) => {
        const next = { ...current };
        deletedTargets.forEach((message) => delete next[message.clientId]);
        return next;
      });
      const nextThreadMessages = selectedMessages.filter((message) => !deletedClientIds.has(message.clientId));
      setPinnedMessages((current) => current.filter((pin) => !deletedRemoteIds.includes(pin.message.message_id)));
      setMessages((current) => ({
        ...current,
        [selectedChat.id]: nextThreadMessages,
      }));
      if (cacheScope) {
        const nextSnapshot = {
          messages: nextThreadMessages,
          hasOlderMessages,
          hasNewerMessages,
          scrollTop: messageScrollRef.current?.scrollTop ?? 0,
          updatedAt: Date.now(),
        };
        chatCache.setThread(cacheScope, selectedChat.id, nextSnapshot);
        void chatCache.persistThread(cacheScope, selectedChat.id, nextSnapshot);
      }
      setBatchDeleteConfirmOpen(false);
      setMessageSelectionMode(false);
      setSelectedMessageClientIds([]);
      await refreshChats();
      showToast(t("message.batchDeleted", { count: deletedTargets.length }));
    } catch (apiError) {
      showToast(apiError instanceof ApiError ? apiError.message : t("message.batchDeleteFailed"), "error");
    } finally {
      setMessageDeleteState("idle");
    }
  };

  const clearChatHistory = async () => {
    if (!selectedChat || selectedChat.purpose === "submission" || clearHistorySaving) return;
    const chatId = selectedChat.id;
    const clearingMessages = selectedMessages;
    try {
      setClearHistorySaving(true);
      const cleared = await api.clearChatMessages(chatId);
      clearingMessages.forEach((message) => {
        purgeCachedMedia([message.payload?.uri, message.payload?.thumbnail_uri]);
        if (message.localPreviewUri) {
          releaseLocalMedia(message.localPreviewUri);
          localObjectUrlsRef.current.delete(message.localPreviewUri);
        }
      });
      setMessages((current) => ({ ...current, [chatId]: [] }));
      setPinnedMessages([]);
      setHasOlderMessages(false);
      setReplyTarget(null);
      setClearHistoryConfirmOpen(false);
      setDetailsSheetOpen(false);
      if (cacheScope) await chatCache.clearThread(cacheScope, chatId);
      setHistoryReloadVersion(value => value + 1);
      await refreshChats();
      showToast(cleared.retained_count ? t("historyManager.clearedKept", { count: cleared.retained_count }) : t("chat.clearHistoryDone"));
    } catch (error) {
      showToast(error instanceof ApiError ? error.message : t("chat.clearHistoryFailed"), "error");
    } finally {
      setClearHistorySaving(false);
    }
  };

  const deleteCurrentSubmission = async () => {
    if (!selectedChat || !isSubmissionOriginator || deleteSubmissionSaving) return;
    const chatId = selectedChat.id;
    try {
      setDeleteSubmissionSaving(true);
      await api.deleteSubmission(chatId);
      setChats((current) => current.filter((chat) => chat.id !== chatId));
      setMessages((current) => {
        const next = { ...current };
        delete next[chatId];
        return next;
      });
      if (cacheScope) await chatCache.clearThread(cacheScope, chatId);
      setDeleteSubmissionConfirmOpen(false);
      setDetailsSheetOpen(false);
      navigate(`/app/submissions?view=${submissionView}`, { replace: true });
      showToast(t("submission.deleteDone"), "success");
    } catch (error) {
      showToast(error instanceof ApiError ? error.message : t("submission.deleteFailed"), "error");
    } finally {
      setDeleteSubmissionSaving(false);
    }
  };

  const restoreChatHistory = async () => {
    if (!selectedChat || restoreHistorySaving) return;
    if (!restoreHistoryPassword) {
      showToast(t("chat.restoreHistoryPasswordRequired"), "error");
      return;
    }
    const chatId = selectedChat.id;
    try {
      setRestoreHistorySaving(true);
      const result = await api.restoreChatHistory(chatId, restoreHistoryPassword);
      setHistoryRecoveryStatus(result);
      setMessages((current) => ({ ...current, [chatId]: [] }));
      setPinnedMessages([]);
      setHasOlderMessages(false);
      setReplyTarget(null);
      if (cacheScope) await chatCache.clearThread(cacheScope, chatId);
      setRestoreHistoryConfirmOpen(false);
      setRestoreHistoryPassword("");
      setDetailsSheetOpen(false);
      setHistoryReloadVersion((current) => current + 1);
      await refreshChats();
      showToast(t("chat.restoreHistoryDone", { count: result.restored_count ?? 0 }));
    } catch (error) {
      showToast(error instanceof ApiError ? error.message : t("chat.restoreHistoryFailed"), "error");
    } finally {
      setRestoreHistorySaving(false);
    }
  };

  const toggleGroupCandidate = (userId: number) => {
    if (chatMemberLockedIds.includes(userId)) return;
    setGroupSelectedIds((current) => {
      if (chatMemberPickerMode === "transfer") return current.includes(userId) ? [] : [userId];
      return current.includes(userId) ? current.filter((item) => item !== userId) : [...current, userId];
    });
  };

  const createGroup = async () => {
    if (!requireComposerCapability("chat.group.create", 4, t("chat.createGroup"))) return;
    if (!currentUserVerified) {
      setPageError(t("chat.verifyToCreateGroup"));
      return;
    }
    if (!groupSelectedIds.length) {
      setPageError(t("chat.selectOneMember"));
      return;
    }

    try {
      setGroupCreateState("creating");
      const created = await api.createGroupChat(groupSelectedIds, groupTitle.trim() || undefined);
      const nextChat = mapChat(created, currentUserId);
      setChats((currentChats) => sortChats([nextChat, ...currentChats.filter((chat) => chat.id !== nextChat.id)]));
      setGroupCreateOpen(false);
      setGroupTitle("");
      setGroupQuery("");
      setGroupSelectedIds([]);
      showToast(t("chat.groupCreated"));
      navigate(`/app/chats/${created.chat_id}`);
    } catch (apiError) {
      showToast(apiError instanceof ApiError ? apiError.message : t("chat.groupCreateFailed"), "error");
    } finally {
      setGroupCreateState("idle");
    }
  };

  const applyUpdatedGroupChat = (chatRow: ChatDTO) => {
    const nextChat = mapChat(chatRow, currentUserId);
    setChats((currentChats) => sortChats(currentChats.map((chat) => (chat.id === nextChat.id ? nextChat : chat))));
  };

  const renameGroup = async () => {
    if (!requireComposerCapability("chat.group.rename", 5, t("chat.renameGroup"))) return;
    if (!selectedChat) return;
    try {
      setGroupManageState("saving");
      const updated = await api.renameGroupChat(selectedChat.id, groupRenameValue.trim());
      applyUpdatedGroupChat(updated);
      setGroupRenameOpen(false);
      showToast(t("chat.groupNameUpdated"));
    } catch (apiError) {
      showToast(apiError instanceof ApiError ? apiError.message : t("chat.groupRenameFailed"), "error");
    } finally {
      setGroupManageState("idle");
    }
  };

  const submitChatMemberPicker = async () => {
    if (!selectedChat) return;
    if (!chatMemberActionIds.length) return;
    if (chatMemberPickerMode === "transfer") {
      setGroupOwnerTransferConfirmOpen(true);
      return;
    }
    const submissionInviteRole = chatMemberPickerMode === "submission-author"
      ? "author"
      : chatMemberPickerMode === "submission-reviewer"
        ? "reviewer"
        : null;
    if (!submissionInviteRole && chatMemberPickerMode !== "remove" && !requireComposerCapability(selectedChat.type === "group" ? "chat.group.invite" : "chat.group.create", 4, selectedChat.type === "group" ? t("chat.inviteGroupMembers") : t("chat.createGroup"))) return;

    try {
      setGroupManageState("saving");
      if (submissionInviteRole) {
        const results = await Promise.all(chatMemberActionIds.map((userId) => api.inviteSubmissionMember(selectedChat.id, userId, submissionInviteRole)));
        setSubmissionInvites((current) => [...current, ...results.map((result) => result.invitation)]);
        showToast(t("submission.invitesSent", { count: results.length }));
      } else if (selectedChat.type === "group" && chatMemberPickerMode === "remove") {
        const updated = await api.removeGroupMembers(selectedChat.id, chatMemberActionIds);
        applyUpdatedGroupChat(updated);
        showToast(chatMemberActionIds.length > 1 ? t("chat.membersRemoved") : t("chat.memberRemoved"));
      } else if (selectedChat.type === "group") {
        const updated = await api.addGroupMembers(selectedChat.id, chatMemberNewIds);
        applyUpdatedGroupChat(updated);
        showToast(t("chat.memberAdded"));
      } else {
        const created = await api.createGroupChat(groupSelectedIds);
        const nextChat = mapChat(created, currentUserId);
        setChats((currentChats) => sortChats([nextChat, ...currentChats.filter((chat) => chat.id !== nextChat.id)]));
        showToast(t("chat.groupCreated"));
        navigate(`/app/chats/${created.chat_id}`);
      }
      setChatMemberPickerOpen(false);
      setGroupQuery("");
      setGroupSelectedIds([]);
      setChatMemberLockedIds([]);
      setChatMemberPickerMode("add");
    } catch (apiError) {
      showToast(
        apiError instanceof ApiError ? apiError.message : chatMemberPickerMode === "remove" ? t("chat.removeMemberFailed") : t("chat.addMemberFailed"),
        "error"
      );
    } finally {
      setGroupManageState("idle");
    }
  };

  const transferGroupOwner = async () => {
    if (!selectedChat || chatMemberActionIds.length !== 1) return;
    try {
      setGroupManageState("saving");
      const updated = await api.transferGroupOwner(selectedChat.id, chatMemberActionIds[0]);
      applyUpdatedGroupChat(updated);
      setGroupOwnerTransferConfirmOpen(false);
      setChatMemberPickerOpen(false);
      setGroupQuery("");
      setGroupSelectedIds([]);
      setChatMemberLockedIds([]);
      setChatMemberPickerMode("add");
      showToast(t("chat.ownerTransferred"));
    } catch (apiError) {
      showToast(apiError instanceof ApiError ? apiError.message : t("chat.ownerTransferFailed"), "error");
    } finally {
      setGroupManageState("idle");
    }
  };

  const removeGroupMember = async (userId: number) => {
    if (!selectedChat) return;
    try {
      setGroupManageState("saving");
      const updated = await api.removeGroupMembers(selectedChat.id, [userId]);
      applyUpdatedGroupChat(updated);
      showToast(t("chat.memberRemoved"));
    } catch (apiError) {
      showToast(apiError instanceof ApiError ? apiError.message : t("chat.removeMemberFailed"), "error");
    } finally {
      setGroupManageState("idle");
    }
  };

  const canMuteGroupMember = (member: Chat["detail"]["members"][number]) => (
    canManageGroupMutes
    && !member.isSelf
    && !member.isOwner
    && !member.official
    && (!member.operator || Boolean(currentUserMe?.official || session?.user.official))
  );

  const setGroupMemberMute = async (duration: ChatMuteDuration) => {
    if (!selectedChat || !groupMuteTarget || groupMuteBusy) return;
    setGroupMuteBusy(true);
    try {
      const updated = await api.muteGroupMember(selectedChat.id, groupMuteTarget.userId, duration);
      applyUpdatedGroupChat(updated);
      const nextMute = updated.members.find((member) => member.user_id === groupMuteTarget.userId)?.group_chat_mute;
      setGroupMuteTarget((current) => current ? { ...current, groupChatMute: nextMute } : current);
      showToast(t("chat.muteUpdated"));
    } catch (apiError) {
      showToast(apiError instanceof ApiError ? apiError.message : t("chat.muteFailed"), "error");
    } finally {
      setGroupMuteBusy(false);
    }
  };

  const removeGroupMemberMute = async () => {
    if (!selectedChat || !groupMuteTarget || groupMuteBusy) return;
    setGroupMuteBusy(true);
    try {
      const updated = await api.unmuteGroupMember(selectedChat.id, groupMuteTarget.userId);
      applyUpdatedGroupChat(updated);
      setGroupMuteTarget((current) => current ? { ...current, groupChatMute: { active: false, permanent: false, muted_until: null } } : current);
      showToast(t("chat.muteRemoved"));
    } catch (apiError) {
      showToast(apiError instanceof ApiError ? apiError.message : t("chat.muteFailed"), "error");
    } finally {
      setGroupMuteBusy(false);
    }
  };

  const leaveOrDeleteGroup = async () => {
    if (!selectedChat || selectedChat.type !== "group") return;
    try {
      setGroupManageState("saving");
      if (selectedChat.isOwner) {
        await api.deleteGroupChat(selectedChat.id);
      } else {
        await api.leaveGroupChat(selectedChat.id);
      }
      setChats((currentChats) => currentChats.filter((chat) => chat.id !== selectedChat.id));
      setDetailsSheetOpen(false);
      setGroupDangerConfirmOpen(false);
      showToast(selectedChat.isOwner ? t("chat.groupDisbanded") : t("chat.groupLeft"));
      navigate(listPath);
    } catch (apiError) {
      showToast(apiError instanceof ApiError ? apiError.message : selectedChat.isOwner ? t("chat.disbandFailed") : t("chat.leaveFailed"), "error");
    } finally {
      setGroupManageState("idle");
    }
  };

  const loadOlderMessages = async () => {
    if (
      !selectedChat
      || !hasOlderMessages
      || !selectedMessages.length
      || olderState === "loading"
      || olderPageRequestRef.current
      || !cacheScope
    ) return;

    const chatId = selectedChat.id;
    const oldestId = Math.min(
      ...selectedMessages.flatMap((message) => typeof message.id === "number" ? [message.id] : [])
    );
    if (!Number.isFinite(oldestId)) return;
    const scroller = messageScrollRef.current;

    try {
      olderPageRequestRef.current = true;
      historyPagingIntentRef.current.reset();
      setOlderState("loading");
      const rows = await api.getMessages({
        chat_id: chatId,
        limit: MESSAGE_PAGE_SIZE + 1,
        before: oldestId,
      });
      if (selectedChatIdRef.current !== chatId) return;
      const normalized = sortMessages(rows.slice(0, MESSAGE_PAGE_SIZE).map((row) => mapChatMessage(row, currentUserId)));

      virtualMessageListRef.current?.preserveVisibleAnchor();
      setMessages((current) => ({
        ...current,
        [chatId]: mergeMessages(normalized, current[chatId] ?? []),
      }));
      const mergedMessages = mergeMessages(normalized, selectedMessages);
      setHasOlderMessages(rows.length > MESSAGE_PAGE_SIZE);
      if (!hasNewerMessagesRef.current) {
        chatCache.setThread(cacheScope, chatId, {
          messages: mergedMessages,
          hasOlderMessages: rows.length > MESSAGE_PAGE_SIZE,
          hasNewerMessages: false,
          scrollTop: scroller?.scrollTop ?? 0,
          updatedAt: Date.now(),
        });
        void chatCache.persistThread(cacheScope, chatId, {
          messages: mergedMessages,
          hasOlderMessages: rows.length > MESSAGE_PAGE_SIZE,
          hasNewerMessages: false,
          scrollTop: scroller?.scrollTop ?? 0,
          updatedAt: Date.now(),
        });
      }

    } catch (apiError) {
      if (isChatAccessBoundaryError(apiError)) {
        redirectToChatListWithNotice(chatAccessBoundaryMessage(apiError), selectedChat.id);
        return;
      }
      const message = apiError instanceof ApiError ? apiError.message : t("message.historyLoadFailed");
      setPageError(message);
    } finally {
      olderPageRequestRef.current = false;
      historyPagingIntentRef.current.reset();
      if (selectedChatIdRef.current === chatId) setOlderState("idle");
    }
  };

  const loadNewerMessages = async () => {
    if (
      !selectedChat
      || !selectedMessages.length
      || newerState === "loading"
      || newerPageRequestRef.current
      || !hasNewerMessagesRef.current
    ) return;
    const chatId = selectedChat.id;
    const newestId = Math.max(
      ...selectedMessages.flatMap((message) => typeof message.id === "number" ? [message.id] : [])
    );
    if (!Number.isFinite(newestId)) return;

    try {
      newerPageRequestRef.current = true;
      setNewerState("loading");
      const pageSize = MESSAGE_PAGE_SIZE;
      const rows = await api.getMessages({ chat_id: chatId, limit: pageSize + 1, after: newestId });
      if (selectedChatIdRef.current !== chatId || !hasNewerMessagesRef.current) return;
      const normalized = sortMessages(rows.slice(0, pageSize).map((row) => mapChatMessage(row, currentUserId)));
      // This extends a historical window, so keep the reader anchored at the
      // previous end instead of treating the appended page as live messages.
      stickToBottomRef.current = false;
      virtualMessageListRef.current?.preserveVisibleAnchor();
      setMessages((current) => ({
        ...current,
        [chatId]: mergeMessages(current[chatId] ?? [], normalized),
      }));
      const hasMore = rows.length > pageSize;
      hasNewerMessagesRef.current = hasMore;
      setHasNewerMessages(hasMore);
    } catch (apiError) {
      if (isChatAccessBoundaryError(apiError)) {
        redirectToChatListWithNotice(chatAccessBoundaryMessage(apiError), selectedChat.id);
        return;
      }
      setPageError(apiError instanceof ApiError ? apiError.message : t("message.historyLoadFailed"));
    } finally {
      newerPageRequestRef.current = false;
      if (selectedChatIdRef.current === chatId) setNewerState("idle");
    }
  };

  const renderChatListTime = (chat: Chat) => {
    const magicDate = magicChatDateLabel(chatDateMagic, chat.lastActivity, getActiveLocale());
    return magicDate ? <ChatDateMagicMark label={magicDate} /> : formatChatListTime(chat.lastActivity);
  };
  const renderChatItem = (chat: Chat, active: boolean) => {
    const counterparts = chat.submissionCounterparts ?? [];
    const counterpartNames = counterparts.map((member) => member.name).join(t("common.nameSeparator"));
    const pendingDraft=active?null:listDrafts.get(chat.id);
    const badge = pendingDraft?null:chat.previewBadge;
    const previewText = pendingDraft||[chat.submission && counterpartNames, !badge && chat.preview].filter(Boolean).join(" · ");
    const avatarGroupMembers = chat.submission && counterparts.length > 1
      ? counterparts.map((member) => ({ name: member.name, uri: member.avatar_uri, cacheKey: member.avatar_cache_key }))
      : chat.type === "group" && chat.purpose !== "submission"
        ? chat.detail.members.map((member) => ({ name: member.name, uri: member.avatarUri, cacheKey: member.avatarCacheKey }))
        : undefined;
    const peerId = chat.type === "direct" && !chat.submission ? chat.detail.members.find(member => !member.isSelf)?.userId : undefined;
    return <div
      key={chat.id}
      data-organizing={organizer.selected?.includes(chat.id)}
      {...organizer.swipeProps(chat)}
      className={`chat-item${chat.submission ? " submission-thread-row" : ""}${chat.pinned ? " is-pinned" : ""}${active ? " active" : ""}`}
    >
      <button type="button" className="chat-row-open" onClick={() => organizer.selected?organizer.toggle(chat.id):navigate(chatPath(chat.id))}
        aria-pressed={organizer.selected?.includes(chat.id)}
        onContextMenu={event=>{if(organizer.edit){event.preventDefault();organizer.edit(chat.id);}}}
        aria-labelledby={`chat-title-${chat.id} chat-preview-${chat.id} chat-meta-${chat.id}`} />
      <div className="avatar-wrap">
        <UserAvatar
          className={`avatar${!chat.submission ? avatarPresenceClass(chat.presence, chat.online) : ""}`}
          userId={peerId}
          groupMembers={avatarGroupMembers}
          name={chat.submission ? counterparts[0]?.name ?? chat.title : chat.title}
          uri={chat.submission ? counterparts[0]?.avatar_uri ?? chat.avatarUri : chat.avatarUri}
          cacheKey={chat.submission ? counterparts[0]?.avatar_cache_key ?? chat.avatarCacheKey : chat.avatarCacheKey}
          frame={chat.submission ? "none" : undefined}
        />
        {chat.unread ? <span className={`small-badge chat-list-unread${chat.submission ? " is-submission-dot" : ""}${chat.unreadBadgeMuted ? " is-muted" : ""}`}>{chat.submission || chat.unreadBadgeMuted ? "" : chat.unread > 99 ? "99+" : chat.unread}</span> : null}
      </div>
      <div className="chat-copy">
        <p className="chat-name">
          {organizer.selected&&<span className="organizer-mark material-symbols-outlined">{organizer.selected.includes(chat.id)?"check_circle":"radio_button_unchecked"}</span>}
          {chat.organizer?.priority&&<span className="organizer-mark material-symbols-outlined">star</span>}
          {(chat.organizer?.snoozed_until??0)>Date.now()/1000&&<span className="organizer-mark material-symbols-outlined">notifications_paused</span>}
          <span id={`chat-title-${chat.id}`}><BirthdayNameMark userId={peerId}/>{chat.title}</span>
          {!chat.submission && chat.official ? <AccountRoleBadge kind="official" /> : null}
          {!chat.submission && chat.operator ? <AccountRoleBadge kind="operator" /> : null}
          {peerId && <FriendActivityStatus userId={peerId} compact/>}
        </p>
        <div className="chat-preview" id={`chat-preview-${chat.id}`}>
          {pendingDraft&&<span className="chat-mention-label">{t("organizer.drafts")}</span>}
          {chat.hasUnreadMention && <span className="chat-mention-label">{t("chat.mentioned")}</span>}
          {badge && <ChatListPreviewLabel badge={badge} />}
          {previewText && <span className="chat-preview-text">{previewText}</span>}
        </div>
      </div>
      <div className="chat-meta" id={`chat-meta-${chat.id}`}>
        <div className="chat-time">{renderChatListTime(chat)}</div>
        {chat.submission ? <span className={`submission-thread-status is-${chat.submission.status}`}>{submissionStatusLabel(chat.submission.status)}</span> : null}
        {chat.pinned ? <span className="chat-pin-label">{t("chat.pinned")}</span> : null}
      </div>
      {organizer.archiveAction(chat)}
    </div>;
  };

  const chatListNotices = !submissionMode ? <div className="chat-list-notices"><VerificationBanner hasPassword={Boolean(session?.user?.has_password)} verified={Boolean(session?.user?.verified)} /><BirthdayReminder /></div> : null;
  const renderChatList = (hideHeader = false) => (
    <>
      {!hideHeader ? <TabPageHeader
        title={submissionMode ? t("submission.title") : <ChatLockTitle />}
        syncing={viewState === "loading"}
        secondary={submissionMode ? <PageTabs label={t("submission.switchView")} value={submissionView} onChange={chooseSubmissionView} items={[{ value: "author", label: t("submission.viewMine") }, ...(canReviewSubmissionInvites ? [{ value: "reviewer" as const, label: t("submission.viewReview") }] : [])]} trailing={<SelectControl compact label={t("submission.filterLabel")} value={submissionStatusFilter} onChange={setSubmissionStatusFilter} options={[{ value: "all", label: t("submission.filterAll") }, ...visibleSubmissionFilterStatuses.map((status) => ({ value: status, label: `${submissionStatusLabel(status)} · ${submissionStatusCounts[status] ?? 0}` }))]} />} /> : undefined}
        actions={submissionMode && submissionView === "author" ? <div className="submission-create-menu" ref={submissionCreateMenuRef}>
          <button aria-expanded={submissionCreateMenuOpen} aria-label={t("submission.new")} className="tab-header-action" onClick={() => void toggleSubmissionCreateMenu()} type="button"><span className="material-symbols-outlined">edit_square</span></button>
          {submissionCreateMenuOpen ? <div className="submission-recipient-dropdown">
            {submissionRecipientsLoading ? <div className="submission-recipient-dropdown-loading"><HeaderSyncIndicator syncing /></div> : submissionRecipients.map((recipient) => <button key={recipient.user.user_id} onClick={() => void beginSubmissionWith(recipient)} type="button"><UserAvatar className="mini-avatar" frame={recipient.user.avatar_frame_style} name={recipient.user.name} uri={recipient.user.avatar_uri} /><span><strong>{recipient.user.name}</strong><small>{recipient.role === "official" ? t("profile.official") : t("profile.operator")}</small></span><span className="material-symbols-outlined">chevron_right</span></button>)}
            {!submissionRecipientsLoading && !submissionRecipients.length ? <div className="submission-recipient-dropdown-empty">{t("submission.noRecipients")}</div> : null}
          </div> : null}
        </div> : !submissionMode ? <button aria-label={t("friendSearch.title")} className="tab-header-action" onClick={() => setAddFriendOpen(true)} type="button"><span className="material-symbols-outlined">person_add</span></button> : undefined}
        status={!submissionMode && baseCacheScope ? <ChatPresencePicker key={baseCacheScope} health={chatHealth} /> : undefined}
      /> : null}
      {!submissionMode ? <AddFriendDrawer onRouteOpen={() => setAddFriendOpen(true)} onClose={() => setAddFriendOpen(false)} open={addFriendOpen} /> : null}
      {personalTheme!=='liquid-glass' ? chatListNotices : null}

      <div className="chat-list-screen-body">
        {organizer.toolbar}
        {!submissionMode && baseCacheScope && <ChatOutboxStatus key={baseCacheScope} scope={baseCacheScope} chats={chats}/>}
        {personalTheme==='liquid-glass' ? chatListNotices : null}
        <div className="chat-list">
          {filteredChats.map((chat) => renderChatItem(chat, chat.id === selectedChat?.id))}
        </div>
        {!filteredChats.length && viewState === "ready" && (organizer.filtered||(!submissionMode&&chats.length>0)) ? (
          <QuietState icon="forum" title={t("organizer.empty")} />
        ) : !filteredChats.length && viewState === "ready" ? (
          <QuietState
            icon={submissionMode ? "outbox" : "chat_bubble"}
            title={submissionMode && submissionStatusFilter !== "all" ? t("submission.filterEmpty") : submissionMode ? t("submission.empty") : t("chat.empty")}
            description={submissionMode && submissionStatusFilter !== "all" ? t("submission.filterEmptyHint") : submissionMode ? t("submission.emptyHint") : groupSquareEnabled ? t("chat.emptyHint") : t("chat.emptyHintNoSquare")}
            action={
              !submissionMode && groupSquareEnabled ? (
                <Link className="button" to="/app/square">
                  {t("chat.goSquare")}
                </Link>
              ) : undefined
            }
          />
        ) : null}
      </div>
    </>
  );

  const chatBackgroundTheme = showChatWallpaper && !christmasOverridesBackground
    ? preferredChatBackgroundTheme : "default";
  const hasDecorativeChatBackground = chatBackgroundTheme !== "default";
  const chatWallpaperToneClass = hasDecorativeChatBackground
    ? DARK_CHAT_BACKGROUND_THEMES.has(chatBackgroundTheme) || (isWeatherBackgroundStyle(chatBackgroundTheme) && chatWeather?.daylight === false)
      ? " is-dark-wallpaper" : " is-light-wallpaper"
    : "";
  const usesPersonalCustomBackground = chatBackgroundTheme === "custom";
  const newMessageCountLabel = newMessageCount ? t("chat.newMessageCount", { count: newMessageCount }) : "";
  const newMessagesButton = newMessageCount ? (
    <button
      aria-label={`${newMessageCountLabel} · ${t("chat.jumpToLatest")}`}
      className="chat-new-messages"
      data-liquid-glass="control"
      disabled={newerState === "loading" && Boolean(latestWindowRequestRef.current)}
      onClick={() => void jumpToNewMessages()}
      type="button"
    >
      <span className="material-symbols-outlined" aria-hidden="true">keyboard_double_arrow_down</span>
      <span aria-live="polite">{newMessageCountLabel}</span>
    </button>
  ) : null;
  const chatLayoutStyle = selectedChat
    ? ({
        "--glass-transparency": glassTransparency.current,
        "--chat-composer-tag-space": `${composerTagSpace}px`,
        "--chat-composer-height": `${composerHeight + composerTagSpace}px`,
        "--chat-background-image": usesPersonalCustomBackground && paintedChatBackgroundUri
          ? `url("${paintedChatBackgroundUri.replace(/"/g, "%22")}")`
          : "none",
      } as CSSProperties)
    : undefined;
  const otherChatsUnreadCount = displayedChat
    ? chats.reduce((total, chat) => (
        chat.id === displayedChat.id || chat.unreadBadgeMuted ? total : total + Math.max(0, chat.unread)
      ), 0)
    : 0;
  const submissionHeaderActions = !messageSelectionMode && displayedChat?.purpose === "submission" ? (
    <div className="submission-header-actions">
      {displayedChat.id > 0 && displayedChat.submissionRole === "author" && isSubmissionOriginator && ["draft", "revision"].includes(displayedChat.submission?.status ?? "") ? <>
        <button aria-label={t("submission.withdraw")} className="is-withdraw" disabled={submissionActionBusy} onClick={() => setSubmissionWithdrawConfirmOpen(true)} type="button"><span>{t("submission.withdraw")}</span><span className="material-symbols-outlined">undo</span></button>
        <button disabled={submissionActionBusy} onClick={() => void submitCurrentSubmission()} type="button"><span>{t("submission.submit")}</span><span className="material-symbols-outlined">send</span></button>
      </> : displayedChat.submissionRole === "author" && isSubmissionOriginator && ["review", "ready"].includes(displayedChat.submission?.status ?? "") ?
        <button className="is-withdraw" disabled={submissionActionBusy} onClick={() => setSubmissionWithdrawConfirmOpen(true)} type="button"><span>{t("submission.withdraw")}</span><span className="material-symbols-outlined">undo</span></button>
        : displayedChat.submissionRole === "reviewer" && displayedChat.submission?.status === "review" ?
          <button className="is-review" onClick={() => setSubmissionReviewSheetOpen(true)} type="button"><span>{t("submission.reviewAction")}</span><span className="material-symbols-outlined">arrow_forward</span></button>
          : displayedChat.submissionRole === "reviewer" && displayedChat.submission?.status === "ready" ?
            <button onClick={beginSubmissionPublish} type="button"><span>{t("submission.publish")}</span><span className="material-symbols-outlined">arrow_forward</span></button>
            : null}
    </div>
  ) : null;
  const submissionWorkflowCopy = !messageSelectionMode && displayedChat?.purpose === "submission" && submissionHeaderActions
    ? displayedChat.submissionRole === "reviewer" && displayedChat.submission?.status === "review"
      ? { title: t("submission.reviewerActionTitle"), hint: t("submission.reviewerActionHint") }
      : displayedChat.submissionRole === "reviewer" && displayedChat.submission?.status === "ready"
        ? { title: t("submission.publishActionTitle"), hint: t("submission.publishActionHint") }
        : displayedChat.submissionRole === "author" && ["review", "ready"].includes(displayedChat.submission?.status ?? "")
          ? { title: t("submission.withdrawAvailableTitle"), hint: t("submission.withdrawAvailableHint") }
          : { title: t("submission.authorActionTitle"), hint: t("submission.authorActionHint") }
    : null;
  const submissionWorkflowBar = submissionWorkflowCopy ? (
    <div className="submission-header-workflow">
      <div className="submission-header-workflow-copy"><strong>{submissionWorkflowCopy.title}</strong><small>{submissionWorkflowCopy.hint}</small></div>
      {submissionHeaderActions}
    </div>
  ) : null;

  const beginScheduling = () => {
    setScheduling(true);
    setComposerMoreOpen(false);
    setEmojiPickerOpen(false);
    setDesktopComposerTool(null);
    setMobileVoiceReady(false);
    mentionEditorRef.current?.focus();
  };
  const scheduleIndicator = scheduling ? (
    <div className="chat-schedule-mode">
      <span><ComposerSvgIcon kind="schedule" />{t("schedule.submit")}</span>
      <button type="button" aria-haspopup="dialog" onClick={() => {
        suspendMobileComposerInput();
        scheduleRef.current?.open();
      }}>{t("schedule.queue")}<span className="material-symbols-outlined" aria-hidden="true">chevron_right</span></button>
      <button type="button" disabled={composerBusy} aria-label={t("schedule.exit")} title={t("schedule.exit")}
        onClick={() => setScheduling(false)}><span className="material-symbols-outlined" aria-hidden="true">close</span></button>
    </div>
  ) : null;
  const composerReplyPreview = replyingTo ? (
    <div className="composer-reply-preview">
      <div>
        <strong>{t("message.replyTo", { name: quotedAuthor(replyingTo.user) })}</strong>
        <QuoteText reply={replyingTo} />
      </div>
      <button aria-label={t("message.cancelReply")} onClick={() => setReplyTarget(null)} type="button">
        <span className="material-symbols-outlined" aria-hidden="true">close</span>
      </button>
    </div>
  ) : undefined;

  const showCollections = !anonymousChat && !submissionMode && !embeddedChat && Boolean(selectedChatId);
  const openCollection = (entry: "share" | "games") => {
    discovery.visit(entry);
    setComposerMoreOpen(false);
    setComposerActionSheet(entry);
  };
  const composerMoreButton = <button ref={composerMoreAnchor} type="button" className={`composer-more-trigger${composerMoreOpen ? " is-active" : ""}`} aria-label={t("composer.moreActions")} title={composerMoreOpen ? undefined : t("composer.moreActions")} aria-expanded={composerMoreOpen} aria-controls="chat-composer-more" disabled={composerBusy || groupPersona.pending} onClick={() => {
    if (showCollections && !composerMoreOpen) discovery.visit("more");
    if (mobileComposerLayout) suspendMobileComposerInput();
    setEmojiPickerOpen(false); setDesktopComposerTool(null); setMobileVoiceReady(false); setComposerActionSheet(null);
    setComposerMoreOpen((open) => !open);
  }}><ComposerSvgIcon kind="plus" />{showCollections && discovery.more && <i className="composer-entry-dot" aria-hidden="true" />}</button>;
  const canVoiceCall = voiceCallsEnabled && Boolean(displayedChat)
    && (!displayedChat?.purpose || displayedChat.purpose === 'normal');
  const startVoiceCall=()=>{if(!canVoiceCall||!displayedChat)return;setComposerMoreOpen(false);setDesktopComposerTool(null);setQuickActionsExpanded(false);openVoiceCall(displayedChat.id)};
  const loadAnonymousIdentity = async (rotate = false) => {
    setAnonymousIdentityError("");
    try {
      return await groupPersona.create(rotate);
    } catch (error) {
      setAnonymousIdentityError(error instanceof ApiError ? error.message : t("composer.anonymousUnavailable"));
      return null;
    }
  };
  const openAnonymousIdentity = () => {
    if (!anonymousChatId || composerBusy || groupPersona.pending || voiceComposer.open) return;
    setComposerMoreOpen(false);
    if (mobileComposerLayout) suspendMobileComposerInput();
    setAnonymousIdentityOpen(true);
    if (!groupPersona.lease) void loadAnonymousIdentity();
  };
  const enterAnonymousIdentity = async () => {
    if (!await loadAnonymousIdentity()) return;
    setAnonymousIdentityActive(true);
    setAnonymousIdentityOpen(false);
    setMobileVoiceReady(false);
    setDesktopComposerTool(null);
  };
  const exitAnonymousIdentity = () => {
    groupPersona.discard();
    setAnonymousIdentityActive(false);
    setAnonymousIdentityOpen(false);
  };
  const composerMoreActions = <ComposerMoreActions open={composerMoreOpen} disabled={composerBusy || groupPersona.pending}
    footprintEnabled={!submissionMode && !anonymousChat && !scheduling} footprintBusy={travelMapSaving}
    onFile={() => { setComposerMoreOpen(false); setComposerActionSheet("file"); }}
    onShare={showCollections ? () => openCollection("share") : undefined} freshShare={discovery.share}
    onGames={showCollections && !scheduling ? () => openCollection("games") : undefined} freshGames={discovery.games}
    onCall={!anonymousChat && !scheduling && canVoiceCall ? startVoiceCall : undefined}
    onFootprint={() => void openComposerFootprintActions()} compact={mobileComposerLayout}
    onWeatherCity={weatherSettingsEnabled && selectedChatId && !scheduling ? () => { setComposerMoreOpen(false); openWeatherPanel(); } : undefined}
    onSchedule={!anonymousChat && selectedChatId && selectedChat?.purpose === "normal" ? () => {
      setComposerMoreOpen(false);
      if (currentUserIsPermanentVip && !scheduling) beginScheduling();
      else scheduleRef.current?.open();
    } : undefined}
    onInvite={!anonymousChat && !scheduling && selectedChatId && selectedChat?.purpose === "normal" ? () => {
      setComposerMoreOpen(false);
      setOpenInviteChatId(selectedChatId);
    } : undefined}
    anonymous={anonymousChat} onAnonymous={canSendAnonymously && !scheduling ? openAnonymousIdentity : undefined}
    onToggleLayout={narrowComposerLayout ? undefined : () => { setCompactComposerOverride(!mobileComposerLayout); setComposerMoreOpen(false); setDesktopComposerTool(null); setMobileVoiceReady(false); setEmojiPickerOpen(false); }} />;

  const detailIcon = (name: string) => <span className="material-symbols-outlined" aria-hidden="true">{name}</span>;

  const openMessageSearch = () => {
    setMessageSearchKeyword("");
    setMessageSearchType(null);
    setMessageSearchResults([]);
    setMessageSearchState("idle");
    setQuickActionsExpanded(false);
    // Keep an open details drawer as the parent in the drawer history stack.
    // Closing it here races its history.back() against the search drawer push.
    setMessageSearchOpen(true);
  };
  const videoPreviewMessage = videoPreview?.messageId ? selectedMessages.find(message => message.id === videoPreview.messageId) : undefined;
  const pinnedVideoSource = videoPreview?.fromPinned ? pinnedMessages.find(pin => pin.message.message_id === videoPreview.messageId)?.message : undefined;
  const videoReplySource = videoPreview?.fromPinned ? pinnedVideoSource
    : videoPreviewMessage?.status === 'sent' ? forwardPreviewMessage(videoPreviewMessage) : undefined;
  const effectiveQuickActions = displayedChat?.purpose !== "submission" ? availableChatActions(preferredQuickActions, { locked: orderedPinnedMessages.length > 0, calendar: Boolean(chatCalendar && (chatCalendar.canInvite || !chatCalendar.error || chatCalendar.events !== null)), copy: copySuggestions.items.length > 0, status: displayedChat?.type === "group", search: Boolean(displayedChat), call: canVoiceCall }) : [];
  const quickActionsLoading = Boolean(displayedChat && displayedChat.purpose !== "submission" && (
    preferredQuickActions.includes("locked") && pinnedLoadedScope !== `${currentUserId}:${displayedChat.id}` ||
    preferredQuickActions.includes("calendar") && calendarLoading ||
    preferredQuickActions.includes("copy") && copySuggestions.loading
  ));
  const hasQuickActions = effectiveQuickActions.length > 0 || quickActionsLoading;
  const showQuickActions = !messageSelectionMode && hasQuickActions && (!shortComposerLayout || quickActionsExpanded);
  const quickActionsHeaderButton = shortComposerLayout && hasQuickActions ? <button className={`chat-details-button quick-actions-toggle${quickActionsExpanded ? " is-expanded" : ""}`} type="button" aria-label={t("quickActions.title")} aria-expanded={quickActionsExpanded} onClick={() => setQuickActionsExpanded(value => !value)}><span className="material-symbols-outlined">dashboard_customize</span></button> : null;
  const messageSelectionHeader = messageSelectionMode ? (
    <div className="message-selection-topbar">
      <button aria-label={t("common.cancel")} className="chat-back-button" onClick={cancelMessageSelection} type="button">
        <span aria-hidden="true" className="material-symbols-outlined">close</span>
      </button>
      <strong className="message-selection-title" role="status">{t("message.selectedCount", { count: selectedMessageClientIds.length })}</strong>
      {submissionPublishSelection ? (
        <button aria-label={t("common.next")} className="chat-back-button message-selection-next" disabled={!selectedMessageClientIds.length} onClick={composeSubmissionForSquare} type="button">
          <span aria-hidden="true" className="material-symbols-outlined">arrow_forward</span>
        </button>
      ) : null}
    </div>
  ) : null;

  return (
    <ThreadVoicePlaybackContext.Provider value={threadVoicePlayer}>
    <AppChrome
      embedded={!!embeddedChat}
      workspaceSelected={Boolean(displayedChat)}
      title={t(submissionMode ? "submission.title" : "chat.title")}
      hideTopbar={!displayedChat}
      hideMobileNav={Boolean(displayedChat)}
      hidePageTitle={Boolean(displayedChat)}
      topbarClassName={displayedChat ? `conversation-topbar chat-background-${chatBackgroundTheme}${hasDecorativeChatBackground ? ` has-chat-wallpaper${chatWallpaperToneClass}` : ""}${isClosingChatView ? " is-closing" : ""}` : undefined}
      topbarStyle={displayedChat ? chatLayoutStyle : undefined}
      topbarProgress={displayedChat ? sendProgress : null}
      topbarLeading={
        displayedChat ? (
          messageSelectionHeader ?? <div className="chat-conversation-topbar">
            <button
              aria-label={otherChatsUnreadCount ? t("chat.backWithUnread", { count: otherChatsUnreadCount }) : t("common.back")}
              className="chat-back-button"
              onClick={closeChatView}
              type="button"
            >
              <span className="material-symbols-outlined">arrow_back</span>
              {otherChatsUnreadCount ? (
                <span className="chat-back-unread" aria-hidden="true">{otherChatsUnreadCount > 99 ? "99+" : otherChatsUnreadCount}</span>
              ) : null}
            </button>
            <ChatConversationIdentity chat={displayedChat} submissionStatus={submissionStatusLabel(displayedChat.submission?.status)} inlineAvatar={personalTheme === "liquid-glass"} onOpenProfile={setProfileDrawerUserId}/>
          </div>
        ) : undefined
      }
      topbarAction={
        displayedChat && !messageSelectionMode ? (
          <div className="button-row message-actions">
            {quickActionsHeaderButton}
            <ChatDetailsButton label={displayedChat.purpose === "submission" ? t("submission.detailsTitle") : t("chat.details")} onClick={() => setDetailsSheetOpen(true)} />
          </div>
        ) : undefined
      }
    >
      {!mobileComposerLayout ? <ComposerActionsPopover open={composerMoreOpen} anchor={composerMoreAnchor} onClose={() => setComposerMoreOpen(false)} label={t("composer.moreActions")} className="chat-composer-actions-popover" centered>
        {composerMoreActions}
      </ComposerActionsPopover> : null}
      <AnonymousChatIdentityDialog open={anonymousIdentityOpen && Boolean(anonymousChatId)} persona={groupPersona.lease?.persona}
        active={anonymousChat} busy={groupPersona.pending} error={anonymousIdentityError}
        onClose={() => { if (!groupPersona.pending) setAnonymousIdentityOpen(false); }}
        onRotate={() => void loadAnonymousIdentity(Boolean(groupPersona.lease))}
        onEnter={() => void enterAnonymousIdentity()} onExit={exitAnonymousIdentity} />
      {showCollections && baseCacheScope && composerActionSheet === "games" &&
        <ComposerGames scope={baseCacheScope} onClose={() => setComposerActionSheet(null)} onOpen={openActivity} />}
      <ActionSheet compactHeader open={showCollections && composerActionSheet === "share"} onClose={() => setComposerActionSheet(null)} title={t("square.share")} actions={[
        { key: "drop", label: t("drop.shortName"), description: t("drop.choose"), icon: <img src={DROP_ICON} alt="" width={28} height={28} />, disabled: composerBusy, onSelect: () => setDropPicker(pockloPickerKey) },
        { key: "stillfolio", label: t("stillfolio.shortName"), description: t("apps.pickStillfolio"), icon: <img src={stillfolioMark} alt="" width={26} height={26} />, disabled: composerBusy, onSelect: () => setStillfolioPicker(pockloPickerKey) },
        { key: "pocklo", label: t("pocklo.shortName"), description: t("pocklo.pickerSummary"), icon: <img src={pockloMark} alt="" width={26} height={26} />, disabled: composerBusy, onSelect: () => setPockloPicker(pockloPickerKey) },
      ]} />
      <ActionSheet open={composerActionSheet === "file"} onClose={() => setComposerActionSheet(null)} title={t("cloudResources.fileSourceTitle")} actions={[
        { key: "cloud", label: t("cloudResources.chooseCloud"), description: t("composer.cloudFileHint"), icon: <span className="material-symbols-outlined">cloud</span>, disabled: composerBusy, onSelect: () => { setComposerMoreOpen(false); setCloudFilePickerOpen(true); } },
        { key: "local", label: t("cloudResources.chooseLocal"), description: t("composer.localFileHint"), icon: <span className="material-symbols-outlined">upload_file</span>, disabled: composerBusy, onSelect: () => { setComposerMoreOpen(false); fileInputRef.current?.click(); } },
      ]} />
      {selectedChatId && !submissionMode && !embeddedChat ? (
        <DropDrawer key={`drop:${pockloScope}:${selectedChatId}`} open={dropPicker===pockloPickerKey} scope={pockloScope} returnError={dropReturnError} onClose={()=>setDropPicker(null)} onShare={url=>selectedChatIdRef.current===selectedChatId?sendText(url):Promise.resolve(false)}/>
      ):null}
      {selectedChatId && !submissionMode && !embeddedChat ? (
        <PockloDrawer key={`${pockloScope}:${selectedChatId}`} open={pockloPicker === pockloPickerKey} scope={pockloScope} returnError={pockloReturnError} chatName={selectedChat?.title}
          onClose={() => setPockloPicker(null)}
          onShare={(url) => selectedChatIdRef.current === selectedChatId ? sendText(url) : Promise.resolve(false)} />
      ) : null}
      {selectedChatId && !submissionMode && !embeddedChat && (
        <StillfolioDrawer key={`${pockloScope}:${selectedChatId}`} open={stillfolioPicker === pockloPickerKey}
          scope={pockloScope} returnError={stillfolioReturnError} onClose={() => setStillfolioPicker(null)}
          onShare={(url) => selectedChatIdRef.current === selectedChatId ? sendText(url) : Promise.resolve(false)}
          onLegacyPick={() => {
            stopStillfolioPicker.current?.();
            stopStillfolioPicker.current = openStillfolioPicker((url) => {
              if (selectedChatIdRef.current !== selectedChatId) return;
              void sendText(url).then((accepted) => {
                if (accepted && selectedChatIdRef.current === selectedChatId) setStillfolioPicker(null);
                else if (!accepted) showToast(t("stillfolio.sendFailed"), "error");
              });
            });
            if (!stopStillfolioPicker.current) showToast(t("apps.allowPopup"), "error");
          }} />
      )}
      <section ref={chatLayoutRef} className={`app-layout chat-mobile-layout chat-background-${chatBackgroundTheme}${hasDecorativeChatBackground ? ` has-chat-wallpaper${chatWallpaperToneClass}` : ""} ${displayedChat ? "chat-detail-active" : "chat-list-active"}`} style={chatLayoutStyle}>
        <section className={`list-screen mobile-chat-list-screen${submissionMode ? " is-submission-list" : !session?.user?.verified ? " has-verification-banner" : ""} ${displayedChat ? "is-background" : "is-active"}`}>{renderChatList()}</section>

        <section
          ref={chatMainPaneRef}
          className={`message-pane chat-main-pane ${displayedChat ? "is-open" : "desktop-pane is-closed"}`}
          onDragEnter={handleFileDragEnter}
          onDragLeave={handleFileDragLeave}
          onDragOver={handleFileDragOver}
          onDrop={handleFileDrop}
        >
          {displayedChat ? (
            <>
              <header ref={desktopChatHeaderRef} className={`desktop-conversation-header chat-background-${chatBackgroundTheme}${submissionWorkflowBar ? " has-submission-workflow" : ""}`}>
                <div className="conversation-header-primary">
                {messageSelectionHeader ?? <div className="chat-conversation-topbar desktop-chat-conversation-topbar">
                  <button aria-label={t("common.back")} className="chat-back-button native-panel-back" onClick={closeChatView} type="button"><span className="material-symbols-outlined">arrow_back</span></button>
                  <ChatConversationIdentity chat={displayedChat} submissionStatus={submissionStatusLabel(displayedChat.submission?.status)} inlineAvatar={personalTheme === "liquid-glass"} onOpenProfile={setProfileDrawerUserId}/>
                </div>}
                {!messageSelectionMode ? <div className="conversation-header-actions">
                    {quickActionsHeaderButton}
                    <ChatDetailsButton label={displayedChat.purpose === "submission" ? t("submission.detailsTitle") : t("chat.details")} onClick={() => setDetailsSheetOpen(true)} /><button aria-label={t("common.close")} className="chat-back-button native-panel-close" onClick={closeChatView} type="button"><span className="material-symbols-outlined">close</span></button></div> : null}
                </div>
                {submissionWorkflowBar}
                {sendProgress !== null ? (
                  <div className="topbar-progress" aria-label={t("message.sendProgress", { progress: Math.round(sendProgress * 100) })} role="progressbar">
                    <span style={{ transform: `scaleX(${Math.max(0.02, Math.min(1, sendProgress))})` }} />
                  </div>
                ) : null}
              </header>
              <div
                className={`chat-detail-scene chat-background-${chatBackgroundTheme}${showChatWallpaper ? "" : " is-chat-wallpaper-disabled"}${showQuickActions ? " has-quick-actions" : ""} ${isClosingChatView ? "is-closing" : ""}`}
                onAnimationEnd={(event) => {
                if (!isClosingChatView) return;
                if (!(event.target instanceof HTMLElement) || !event.target.classList.contains("chat-detail-scene")) return;
                if (DEBUG_CHAT_SEND) {
                  console.log("[chat-close] animation end, navigate", {
                    animationName: event.animationName,
                  });
                }
                navigate(listPath);
                setIsClosingChatView(false);
                setClosingChatSnapshot(null);
                }}
                onContextMenu={(event) => {
                  event.preventDefault();
                }}
              >
              {hasDecorativeChatBackground
                ? <FriendenLivingWallpaper theme={chatBackgroundTheme} weather={chatWeather} weatherCity={weatherCityLabel} preloadWeather /> : null}
              <div className="christmas-composer-fir" aria-hidden="true" />
              {displayedChat ? <ChatQuickActions key={`${currentUserId}:${displayedChat.id}`} open={showQuickActions} loading={quickActionsLoading} actions={effectiveQuickActions} calendar={chatCalendar && displayedDirectPeer ? <ChatCalendarAvailability data={chatCalendar} friendName={displayedDirectPeer.name} quick /> : undefined} lockedCount={orderedPinnedMessages.length} lockedBy={orderedPinnedMessages[0] ? pinnedByLabel(orderedPinnedMessages[0]) : ""} lockedPreview={orderedPinnedMessages[0] ? pinnedMessagePreview(orderedPinnedMessages[0]) : ""} copyCount={copySuggestions.items.length} copyPreview={copySuggestions.items[0] ? `${copySuggestions.items[0].author} · ${copySuggestions.items[0].content}` : ""} members={displayedChat.detail.members} onSearch={openMessageSearch} onCall={startVoiceCall} onLocked={() => { setPinnedDrawerOpen(true); setQuickActionsExpanded(false); }} onCopy={() => { setGroupCopyOpen(true); setQuickActionsExpanded(false); }} onStatus={() => { setDetailsSheetOpen(true); setQuickActionsExpanded(false); }} /> : null}
              <div
                ref={messageScrollRef}
                className="message-scroll"
                tabIndex={0}
                onWheelCapture={(event) => {
                  if (event.deltaY < 0) {
                    initialBottomAnchorRef.current = null;
                    historyPagingIntentRef.current.arm();
                  }
                  else if (event.deltaY > 0) historyPagingIntentRef.current.reset();
                  if (event.deltaY < 0 && hasOlderMessages && olderState === "idle" && historyPagingIntentRef.current.consume(event.currentTarget.scrollTop)) void loadOlderMessages();
                }}
                onTouchStart={(event) => { historyTouchYRef.current = event.touches[0]?.clientY ?? null; }}
                onTouchMove={(event) => {
                  const y = event.touches[0]?.clientY;
                  const previous = historyTouchYRef.current;
                  if (y !== undefined && previous !== null) {
                    if (y > previous) {
                      initialBottomAnchorRef.current = null;
                      historyPagingIntentRef.current.arm();
                    }
                    else if (y < previous) historyPagingIntentRef.current.reset();
                    if (y > previous && hasOlderMessages && olderState === "idle" && historyPagingIntentRef.current.consume(event.currentTarget.scrollTop)) void loadOlderMessages();
                  }
                  historyTouchYRef.current = y ?? null;
                }}
                onKeyDownCapture={(event) => {
                  if (event.target !== event.currentTarget) return;
                  if (["ArrowUp", "PageUp", "Home"].includes(event.key)) {
                    initialBottomAnchorRef.current = null;
                    historyPagingIntentRef.current.arm();
                  }
                  else historyPagingIntentRef.current.reset();
                }}
                onPointerDown={(event) => {
                  const element = event.currentTarget;
                  const scrollbarWidth = element.offsetWidth - element.clientWidth;
                  if (scrollbarWidth > 0 && event.clientX >= element.getBoundingClientRect().right - scrollbarWidth) {
                    initialBottomAnchorRef.current = null;
                    historyPagingIntentRef.current.arm();
                  }
                  if (emojiPickerOpen) setEmojiPickerOpen(false);
                  setComposerMoreOpen(false);
                  if (composerActionSheet) setComposerActionSheet(null);
                  if (mobileVoiceReady && !mobileHoldBusy) setMobileVoiceReady(false);
                }}
                onScroll={() => {
                  const element = messageScrollRef.current;
                  if (selectedChat && initialBottomAnchorRef.current === selectedChat.id) {
                    stickToBottomRef.current = true;
                    return;
                  }
                  stickToBottomRef.current = shouldFollowLatestWindow(
                    hasNewerMessagesRef.current,
                    isNearThreadBottom(element),
                  );
                  if (stickToBottomRef.current) clearNewMessageNotice();
                  if (element && hasOlderMessages && olderState === "idle" && historyPagingIntentRef.current.consume(element.scrollTop)) {
                    void loadOlderMessages();
                  }
                  if (
                    element
                    && element.scrollHeight - element.scrollTop - element.clientHeight <= 24
                    && hasNewerMessages
                    && newerState === "idle"
                  ) {
                    void loadNewerMessages();
                  }
                  if (!cacheScope || !selectedChat || hasNewerMessagesRef.current) return;
                  chatCache.updateThreadScroll(cacheScope, selectedChat.id, element?.scrollTop ?? 0);
                }}
              >
                {hasOlderMessages ? (
                  <div className="message-history-actions">
                    <button className="ghost-button" disabled={olderState === "loading"} onClick={() => void loadOlderMessages()} type="button">
                      {olderState === "loading" ? <HeaderSyncIndicator syncing /> : t("message.viewMore")}
                    </button>
                  </div>
                ) : null}
                <VirtualDynamicList
                  estimateSize={estimateMessageGroupHeight}
                  followEnd={() => shouldFollowLatestWindow(hasNewerMessagesRef.current, stickToBottomRef.current)}
                  itemClassName={(group) => group.submissionCurrent
                    ? `is-submission-round${group.submissionCurrentStart ? " is-start" : ""}${group.submissionCurrentEnd ? " is-end" : ""}`
                    : undefined}
                  itemKey={(group) => group.key}
                  items={messageGroups}
                  overscan={840}
                  ref={virtualMessageListRef}
                  rowGap={18}
                  scrollRef={messageScrollRef}
                  renderItem={(group) => (
                    <MessageGroupBlock
                      systemContext={{viewerId:currentUserId,peer:selectedDirectPeer,groupTitle:selectedChat?.type==='group'?selectedChat.title||t('chat.group'):undefined}}
                      enteringMessageIds={enteringMessageIds}
                      group={group}
                      onOpenImage={(uris, index, metadata = [], messageIds = []) => openConversationMedia(uris, index, metadata, messageIds)}
                      onOpenVideo={(uri, metadata, messageId) => {
                        if (messageId && selectedMessages.some(message => message.id === messageId && message.payload?.uri)) {
                          openConversationMedia([uri], 0, [], [messageId]);
                        } else setVideoPreview({uri, metadata, messageId, chatId: selectedChatId ?? undefined});
                      }}
                      onOpenActions={openMessageMenu}
                      onReplyMedia={canReplyToMedia ? quoteSharedMedia : undefined}
                      onOpenOfficialNotice={(message) => {
                        const targetChatId = Number(message.payload?.submission_chat_id);
                        if (Number.isInteger(targetChatId) && targetChatId > 0) navigate(`/app/submissions/${targetChatId}?view=author`);
                      }}
                      onMentionAuthor={selectedChat?.type === "group" ? mentionGroupMember : undefined}
                      onOpenAuthorProfile={setProfileDrawerUserId}
                      onOpenSelfProfile={() => setMyCardOpen(true)}
                      onRevealSystemMessage={revealSystemMessage}
                      onOpenWeatherRequest={messageSelectionMode ? undefined : openWeatherPanel}
                      onDeclineWeatherRequest={messageSelectionMode ? undefined : declineWeatherRequest}
                      onRetry={retryFailedMessage}
                      onToggleGroupSelection={toggleMessageGroupSelection}
                      onToggleSelection={toggleMessageSelection}
                      selectedClientIds={selectedMessageClientIds}
                      selectionMode={messageSelectionMode}
                      showAuthor={Boolean(selectedChat?.type === "group")}
                      showSelfAvatar={currentUserMe?.show_self_avatar ?? true}
                      liveAvatarFrame
                      selfAvatarName={currentUserName}
                      selfAvatarUri={currentUserMe?.avatar_uri ?? session?.user.avatar_uri}
                      selfIsPermanentVip={currentUserIsPermanentVip}
                    />
                  )}
                />
                {hasNewerMessages ? (
                  <div className="message-history-actions is-newer">
                    <button className="ghost-button" disabled={newerState === "loading"} onClick={() => void loadNewerMessages()} type="button">
                      {newerState === "loading" ? <HeaderSyncIndicator syncing /> : t("message.viewNewer")}
                    </button>
                  </div>
                ) : null}
                {selectedChatId && selectedChat?.purpose === "normal" && baseCacheScope && (
                  <ChatSchedule key={`${baseCacheScope}:${selectedChatId}`} ref={scheduleRef}
                    chatId={selectedChatId} scope={baseCacheScope} active={pageActive}
                    onCompose={beginScheduling}
                    onScheduled={consumeText => {
                      if (consumeText) {
                        updateDraft("");
                        setReplyTarget(null);
                      }
                      if (consumeText || !draft.trim()) setScheduling(false);
                      void moveToLatestMessageWindow().then(ok => {
                        if (ok && selectedChatIdRef.current === selectedChatId) {
                          stickToBottomRef.current = true;
                          scrollThreadToBottom(messageScrollRef.current, virtualMessageListRef, true);
                        }
                      });
                    }}
                    showInThread={!hasNewerMessages && !messageSelectionMode}
                    onResize={() => {
                      if (stickToBottomRef.current && !hasNewerMessagesRef.current && !revealAnimatingRef.current)
                        scrollThreadToBottom(messageScrollRef.current, virtualMessageListRef, true);
                    }}
                    renderBubble={message => (
                      <MessageGroupBlock
                        group={{ ...message, key: message.clientId, messages: [message] }}
                        showAuthor={selectedChat.type === "group"} showSelfAvatar={currentUserMe?.show_self_avatar ?? true}
                        selfAvatarName={currentUserName} selfAvatarUri={currentUserMe?.avatar_uri ?? session?.user.avatar_uri}
                        selfIsPermanentVip={currentUserIsPermanentVip} liveAvatarFrame
                        enteringMessageIds={[]} selectedClientIds={[]} selectionMode={false}
                        onOpenActions={() => {}} onRetry={() => {}}
                        onOpenImage={(uris, index, metadata = [], messageIds = []) => setImagePreview({ uris, index, metadata, messageIds })}
                        onOpenVideo={(uri, metadata) => setVideoPreview({ uri, metadata, messageId: null })}
                        onToggleGroupSelection={() => {}} onToggleSelection={() => {}}
                      />
                    )}
                  />
                )}
              </div>

              {selectedChat?.purpose === "normal" && !messageSelectionMode ? <BgmChatEntrance active={pageActive} chatId={Number(selectedChat.id)} key={`${session?.user.space_id}:${currentUserId}:${selectedChat.id}`} messages={selectedMessages} /> : null}
              {messageSelectionMode && submissionPublishSelection ? null : messageSelectionMode ? (
                <div className="composer message-selection-toolbar">
                  <button disabled={!selectionActionAvailability.forward || Boolean(messageSelectionAction)} onClick={openForwardPicker} type="button">
                    <span className="material-symbols-outlined">forward</span>
                    <span>{t("message.forward")}</span>
                  </button>
                  <button disabled={!selectionActionAvailability.copy || Boolean(messageSelectionAction)} onClick={() => requestSelectionAction("copy")} type="button">
                    <span className="material-symbols-outlined">content_copy</span>
                    <span>{t("common.copy")}</span>
                  </button>
                  <button disabled={!selectionActionAvailability.save || Boolean(messageSelectionAction)} onClick={() => requestSelectionAction("save")} type="button">
                    <span className="material-symbols-outlined">download</span>
                    <span>{t("common.save")}</span>
                  </button>
                  {selectedChat?.purpose !== "submission" ? <button
                    className="message-selection-delete"
                    disabled={!selectionActionAvailability.delete || messageDeleteState === "deleting" || Boolean(messageSelectionAction)}
                    onClick={() => setBatchDeleteConfirmOpen(true)}
                    type="button"
                  >
                    <ComposerSvgIcon kind="delete" />
                    <span>{t("common.delete")}</span>
                  </button> : null}
                  <button
                    className="message-selection-recall"
                    disabled={!selectionActionAvailability.recall || Boolean(messageSelectionAction)}
                    onClick={() => requestSelectionAction("recall")}
                    type="button"
                  >
                    <span className="material-symbols-outlined">undo</span>
                    <span>{t("message.recallForEveryone")}</span>
                  </button>
                </div>
              ) : submissionMode && !submissionCanSend ? (
                <div className={`composer submission-composer-lock is-${submissionStatus ?? "unknown"}`}>
                  {newMessagesButton}
                  <span className="material-symbols-outlined" aria-hidden="true">{submissionStatus === "ready" ? "campaign" : submissionStatus === "published" ? "task_alt" : "lock"}</span>
                  <div><strong>{submissionStatusLabel(submissionStatus)}</strong><small>{t(`submission.locked.${submissionStatus ?? "review"}` as TranslationKey)}</small></div>
                </div>
              ) : (
              <form
                ref={attachComposer}
                className={`composer${mobileComposerLayout ? " is-mobile-quiet" : " is-desktop-writing-desk"}${composerTagSpace ? " has-chat-composer-tag" : ""}`}
                onSubmit={submit}
                style={{ "--mention-selection-accent": mentionSelectionAccent(pendingMessageAppearance.chatBubbleStyle) } as CSSProperties}
              >
                {newMessagesButton}
                {!submissionMode && !newMessageCount && baseCacheScope && selectedChat && <ChatOutboxStatus key={baseCacheScope+":"+selectedChat.id} scope={baseCacheScope} chats={chats} chatId={selectedChat.id}/>}
                {anonymousLease ? (
                  <button className="chat-composer-identity" type="button" aria-haspopup="dialog" disabled={composerBusy || groupPersona.pending}
                    aria-label={`${t("composer.anonymousAccount")} · ${anonymousPersonaName(anonymousLease.persona, i18n.language)}`}
                    onClick={openAnonymousIdentity}>
                    <AnonymousPersonaBadge persona={anonymousLease.persona} />
                  </button>
                ) : null}
                {scheduleIndicator}
                {mobileComposerLayout && !voiceComposer.open ? composerReplyPreview : null}
                {mobileComposerLayout ? (
                  <MobileChatComposer
                    toolCount={selectedChat?.type === "group" ? 6 : 5}
                    more={composerMoreActions}
                    input={mobileVoiceReady ? (
                        <HoldToTalkInput key={selectedChat?.id} disabled={sendState === "sending"} onBusyChange={setMobileHoldBusy} onText={text=>{if(text)updateDraft(draft?`${draft}\n${text}`:text);setMobileVoiceReady(false);}} onSend={(file,duration,receipt)=>sendUploadedMediaMessage("audio",file,{duration_seconds:duration},receipt)}/>
                      ) : (
                        <div className="mobile-quiet-input-wrap" ref={mobileMentionAnchorRef}>
                          <MentionComposerInput
                            ref={mentionEditorRef}
                            className="textarea composer-input composer-rich-input"
                            members={selectedChat?.type === "group" ? selectedChat.detail.members.filter((member) => !member.isSelf) : []}
                            onChange={updateDraft}
                            onFocus={() => {
                              setEmojiPickerOpen(false);
                              setComposerActionSheet(null);
                              setMobileVoiceReady(false);
                            }}
                            onMentionQueryChange={(query) => setMentionSearch(selectedChat?.type === "group" ? query : null)}
                            onPaste={handleComposerPaste}
                            onSelectFirstMention={() => {
                              if (mentionSearch === null || !mentionCandidates.length) return false;
                              selectMention(mentionCandidates[0]);
                              return true;
                            }}
                            onSubmit={() => composerRef.current?.requestSubmit()}
                            placeholder={t(scheduling ? "schedule.composeHint" : "chat.inputPlaceholder")}
                            value={draft}
                          />
                          {mentionSearch !== null && mentionCandidates.length && mobileMentionPosition.width ? createPortal(
                            <div className="composer-mention-picker" role="listbox" aria-label={t("chat.mentionMembers")} style={{ position: "fixed", zIndex: 2000, top: mobileMentionPosition.top, bottom: "auto", left: mobileMentionPosition.left, right: "auto", width: mobileMentionPosition.width, maxHeight: mobileMentionPosition.maxHeight, transform: "translateY(-100%)" }}>
                              {mentionCandidates.map((member) => (
                                <button key={member.userId} onMouseDown={(event) => event.preventDefault()} onPointerDown={handleMentionPointerDown} onPointerMove={handleMentionPointerMove} onPointerUp={(event) => handleMentionPointerUp(event, member)} onPointerCancel={() => { mentionTouchRef.current = null; suppressMentionClickUntilRef.current = performance.now() + 500; }} onClick={() => { if (performance.now() >= suppressMentionClickUntilRef.current) selectMention(member); }} role="option" type="button">
                                  <PlainAvatar className="composer-mention-avatar" name={member.name} uri={member.avatarUri} />
                                  <span>{member.name}</span>
                                </button>
                              ))}
                            </div>, document.body
                          ) : null}
                        </div>
                      )}
                    tools={<>
                      {anonymousChat ? <button aria-label={t("common.send")} disabled={composerBusy || groupPersona.pending || !draft.trim()} type="submit"><span className="material-symbols-outlined" aria-hidden="true">arrow_upward</span></button> :
                        <button aria-pressed={mobileVoiceReady} className={mobileVoiceReady ? "is-active" : ""} disabled={composerBusy || mobileMicrophoneBusy} onClick={() => void prepareMobileVoice()} title={t("audio.record")} type="button"><ComposerSvgIcon kind="mic" /></button>}
                      {selectedChat?.type === "group" ? <button aria-label={t("chat.mentionMembers")} aria-pressed={mentionSearch !== null} className={mentionSearch !== null ? "is-active" : ""} disabled={composerBusy} onMouseDown={(event) => event.preventDefault()} onClick={() => { setMobileVoiceReady(false); mentionEditorRef.current?.openMentionPicker(); }} title={t("chat.mentionMembers")} type="button"><span className="material-symbols-outlined" aria-hidden="true">alternate_email</span></button> : null}
                      <button aria-pressed={emojiPickerOpen} className={emojiPickerOpen ? "is-active" : ""} disabled={composerBusy} onClick={toggleMobileEmojiPanel} title={t("emoji.choose")} type="button"><ComposerSvgIcon kind="emoji" /></button>
                      <button disabled={composerBusy} onClick={() => { suspendMobileComposerInput(); setEmojiPickerOpen(false); setComposerActionSheet(null); setMobileVoiceReady(false); openGalleryPicker(); }} title={t("media.gallery")} type="button"><ComposerSvgIcon kind="album" /></button>

                      <button disabled={composerBusy} onClick={openLocationPicker} title={t("media.location")} type="button"><ComposerSvgIcon kind="location" /></button>
                      {composerMoreButton}
                    </>}
                  />
                ) : (
                  <DesktopChatComposerDesk
                    reply={composerReplyPreview}
                    tools={<>
                      {!anonymousChat ? <span className="desktop-tool-anchor">
                        <button aria-expanded={desktopComposerTool === "voice"} className={`desktop-tool-trigger${desktopComposerTool === "voice" || voiceComposer.open ? " is-active" : ""}`} disabled={composerBusy || voiceComposer.phase === "sending"} onClick={() => { if (requireComposerCapability("chat.message.send.audio", 3, t("message.sendAudio"))) toggleDesktopComposerTool("voice"); }} title={t("audio.record")} type="button"><ComposerSvgIcon kind="mic" /></button>
                        {desktopComposerTool === "voice" ? <DesktopVoiceStudio key={selectedChat?.id} transcript={desktopTranscript} onText={convertDesktopVoiceToText} onClose={()=>{cancelVoiceRecording();setDesktopComposerTool(null)}} phase={voiceComposer.phase} open={voiceComposer.open} bars={voiceComposer.bars} analyser={voiceComposer.analyser ?? null} duration={voiceComposer.durationSeconds} previewPlaying={voicePreviewPlaying} onStart={()=>void startVoiceRecording()} onStop={stopVoiceRecording} onCancel={cancelVoiceRecording} onPreview={()=>void toggleVoicePreview()} onSend={()=>void sendRecordedVoiceMessage()}>
                            <audio ref={voicePreviewAudioRef} hidden onEnded={() => setVoicePreviewPlaying(false)} onPause={() => setVoicePreviewPlaying(false)} onPlay={() => setVoicePreviewPlaying(true)} preload="metadata" src={voicePreviewUri} />
                        </DesktopVoiceStudio> : null}
                      </span> : null}
                      {selectedChat?.type === "group" ? <button aria-label={t("chat.mentionMembers")} aria-pressed={mentionSearch !== null} className={mentionSearch !== null ? "is-active" : ""} disabled={composerBusy} onMouseDown={(event) => event.preventDefault()} onClick={() => { setDesktopComposerTool(null); setEmojiPickerOpen(false); mentionEditorRef.current?.openMentionPicker(); }} title={t("chat.mentionMembers")} type="button"><span className="material-symbols-outlined" aria-hidden="true">alternate_email</span></button> : null}
                      <button aria-expanded={emojiPickerOpen} aria-pressed={emojiPickerOpen} className={`desktop-emoji-trigger${emojiPickerOpen ? " is-active" : ""}`} disabled={composerBusy} onClick={() => { setDesktopComposerTool(null); setComposerMoreOpen(false); setEmojiPickerOpen((current) => !current); }} title={t("emoji.choose")} type="button"><ComposerSvgIcon kind="emoji" /></button>
                      <button disabled={composerBusy} onClick={openGalleryPicker} title={t("media.gallery")} type="button"><ComposerSvgIcon kind="album" /></button>
                      <span className="desktop-tool-anchor">
                        <button disabled={composerBusy} onClick={openLocationPicker} title={t("media.location")} type="button"><ComposerSvgIcon kind="location" /></button>
                      </span>
                      {composerMoreButton}
                    </>}
                    input={<>
                      <button className="composer-insert-newline" type="button" aria-label={t("composer.insertNewline")} title={t("composer.insertNewline")} disabled={composerBusy} onMouseDown={(event) => event.preventDefault()} onClick={() => mentionEditorRef.current?.insertLineBreak()}><ComposerSvgIcon kind="return" /></button>
                      <MentionComposerInput
                        ref={mentionEditorRef}
                        className="textarea composer-input composer-rich-input"
                        members={selectedChat?.type === "group" ? selectedChat.detail.members.filter((member) => !member.isSelf) : []}
                        onChange={updateDraft}
                        onFocus={() => setEmojiPickerOpen(false)}
                        onMentionQueryChange={(query) => setMentionSearch(selectedChat?.type === "group" ? query : null)}
                        onPaste={handleComposerPaste}
                        onSelectFirstMention={() => {
                          if (mentionSearch === null || !mentionCandidates.length) return false;
                          selectMention(mentionCandidates[0]);
                          return true;
                        }}
                        onSubmit={() => composerRef.current?.requestSubmit()}
                        placeholder={t(scheduling ? "schedule.composeHint" : "chat.inputPlaceholder")}
                        value={draft}
                      />
                      {mentionSearch !== null && mentionCandidates.length ? (
                        <div className="composer-mention-picker" role="listbox" aria-label={t("chat.mentionMembers")}>
                          {mentionCandidates.map((member) => (
                            <button key={member.userId} onMouseDown={(event) => event.preventDefault()} onClick={() => selectMention(member)} role="option" type="button">
                              <PlainAvatar className="composer-mention-avatar" name={member.name} uri={member.avatarUri} />
                              <span>{member.name}</span>
                            </button>
                          ))}
                        </div>
                      ) : null}
                    </>}
                  />
                )}
                {!voiceComposer.open && (emojiPickerOpen || (mobileComposerLayout && mobileEmojiPanelMounted)) ? (
                  <div className={mobileComposerLayout ? `mobile-composer-reveal mobile-emoji-reveal${emojiPickerOpen ? " is-open" : ""}` : "desktop-emoji-reveal"}>
                    <div className={mobileComposerLayout ? "mobile-composer-reveal-inner" : undefined}>
                  <ChatEmojiPickerPanel emojiPage={emojiPage} setEmojiPage={setEmojiPage} visibleEmojis={visibleEmojis} stickers={stickers} exploreStickers={exploreStickers} frequentExploreStickerIds={frequentExploreStickerIds} stickerSaving={stickerSaving} mineStickersLoading={mineStickersLoading} exploreStickersLoading={exploreStickersLoading} sendSticker={sendSticker} collectExploredSticker={collectExploredSticker} openStickerManager={openStickerManager} onStickerLibraryChanged={()=>{void api.getStickers(0,STICKER_PAGE_SIZE).then(page=>{setStickers(page.items);setMineStickersHasMore(page.has_more);mineStickerOffsetRef.current=page.next_offset;persistMineStickerCache(page.items)}).catch(()=>undefined)}} handleStickerGridScroll={handleStickerGridScroll} insertEmoji={insertEmoji}/>
                    </div>
                  </div>
                ) : null}
              </form>
              )}
              </div>
            </>
          ) : (
            <div className="desktop-chat-empty" aria-label={t("chat.noneSelected")}>
              <div className="desktop-chat-empty-mark" aria-hidden="true">
                <span className="desktop-chat-empty-bubble desktop-chat-empty-bubble-back" />
                <span className="desktop-chat-empty-bubble desktop-chat-empty-bubble-front">
                  <span />
                  <span />
                  <span />
                </span>
              </div>
              <strong>{t("chat.selectConversation")}</strong>
            </div>
          )}
          {fileDropActive ? <FileDropGuide/> : null}
          {clipboardUpload ? (
            <ClipboardUploadDialog candidate={clipboardUpload} onCancel={closeClipboardUpload} onConfirm={() => void confirmClipboardUpload()} />
          ) : null}
        </section>

        <aside className="panel desktop-pane">
          {selectedChat ? (
            <>
              <div className="panel-header" style={{ padding: 0, borderBottom: "1px solid rgba(232,235,242,.9)" }}>
                <h3 className="panel-title">{selectedChat.purpose === "submission" ? t("submission.detailsTitle") : selectedChat.type === "direct" ? t("chat.conversationInfo") : t("chat.groupInfo")}</h3>
                <p className="card-subtitle">{selectedChat.detail.summary}</p>
              </div>

              <div className="panel-scroll" style={{ paddingTop: 18 }}>
                <div className="detail-list">
                  <div className="detail-card">
                    {selectedChat.type === "direct" ? (
                      <div className="request-profile" style={{ marginBottom: 14 }}>
                        <UserAvatar
                          className={`mini-avatar ${selectedChat.online ? "status-online" : ""}`}
                          name={selectedChat.title}
                          uri={selectedChat.avatarUri}
                        />
                        <div>
                          <strong>{selectedChat.title}</strong>
                          <div className="meta-row">
                            {selectedChat.verified ? <span className="verified-badge">{t("admin.verified")}</span> : null}
                            <span className={selectedChat.online ? "presence-badge" : "count-badge"}>{t(selectedChat.online ? "presence.online" : "presence.offline")}</span>
                          </div>
                        </div>
                      </div>
                    ) : null}
                    <div className="detail-row">
                      <div>
                        <strong>{selectedChat.type === "direct" ? t("chat.currentStatus") : t("chat.yourRole")}</strong>
                        <div className="detail-text">{selectedChat.detail.relation}</div>
                      </div>
                      {selectedChat.type === "direct" ? (
                        <span className={selectedChat.online ? "presence-badge" : "count-badge"}>{t(selectedChat.online ? "presence.online" : "presence.offline")}</span>
                      ) : (
                        <span className="count-badge">{t("chat.memberCount", { count: selectedChat.members })}</span>
                      )}
                    </div>
                  </div>

                  <div className="detail-card">
                    <strong>{selectedChat.type === "direct" ? t("chat.conversationMembers") : t("chat.groupMembers")}</strong>
                    <div className="member-list">
                      {selectedChat.detail.members.map((member) => (
                        <div key={member.userId} className="member-line">
                          <div className="member-line-main">
                            <UserAvatar className="mini-avatar" name={member.name} uri={member.avatarUri} />
                            <span>{member.name}</span>
                          </div>
                          {member.isSelf ? <span className="count-badge">{t("common.you")}</span> : null}
                          {selectedChat.type === "group" && !member.isSelf ? <div className="member-line-actions">
                            {canMuteGroupMember(member) ? (
                              <button className={`ghost-button member-line-action${member.groupChatMute?.active ? " is-muted" : ""}`} onClick={() => setGroupMuteTarget(member)} type="button">
                                {member.groupChatMute?.active ? t("chat.memberMuted") : t("chat.muteMember")}
                              </button>
                            ) : null}
                            {selectedChat.isOwner ? (
                              <button className="ghost-button member-line-action" onClick={() => void removeGroupMember(member.userId)} type="button">
                                {t("admin.remove")}
                              </button>
                            ) : null}
                          </div> : null}
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="detail-card">
                    <strong>{t("common.quickActions")}</strong>
                    <div className="settings-actions" style={{ marginTop: 12 }}>
                      {selectedChat.purpose === "submission" ? (
                        <button className="ghost-button" onClick={() => setDetailsSheetOpen(true)} type="button">{t("submission.openDetails")}</button>
                      ) : selectedChat.purpose === "research" ? (
                        <ResearchChatProjectLink chatId={selectedChat.id} navigate={navigate} onProjectDetails={embeddedChat?.onProjectDetails} />
                      ) : selectedChat.type === "group" ? (
                        <>
                          {selectedChat.isOwner ? (
                            <>
                              <button
                                className="ghost-button"
                                disabled={!canRenameGroup}
                                onClick={() => {
                                  setGroupRenameValue(selectedChat.title);
                                  setGroupRenameOpen(true);
                                }}
                                type="button"
                              >
                                {canRenameGroup ? t("chat.renameGroup") : t("chat.renameUnlockAtLevel", { level: 5 })}
                              </button>
                              <button className="ghost-button" disabled={!canInviteGroupMember} onClick={() => void openChatMemberAdder()} type="button">
                                {canInviteGroupMember ? t("chat.inviteMembers") : t("chat.inviteUnlockAtLevel", { level: 4 })}
                              </button>
                              <button className="ghost-button" onClick={openGroupOwnerTransfer} type="button">
                                {t("chat.transferOwner")}
                              </button>
                            </>
                          ) : null}
                          <button className="danger-button" onClick={() => setGroupDangerConfirmOpen(true)} type="button">
                            {selectedChat.isOwner ? t("chat.disband") : t("chat.leave")}
                          </button>
                        </>
                      ) : (
                        selectedChat.detail.actions.map((action) => (
                          <button key={action} className="ghost-button" type="button">
                            {action}
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </>
          ) : (
            <FeedbackState tone="empty" icon="forum" title={t("chat.conversationInfo")} description={t("chat.selectToView")} />
          )}
        </aside>
      </section>

      <BottomSheet
        bodyClassName="mobile-microphone-permission-body"
        className="mobile-microphone-permission-sheet"
        header={(
          <div className={`mobile-microphone-permission-heading${mobileMicrophoneSheet === "blocked" ? " is-blocked" : ""}`}>
            <span className="mobile-microphone-permission-mark material-symbols-outlined" aria-hidden="true">
              {mobileMicrophoneSheet === "blocked" ? "mic_off" : "mic"}
            </span>
            <span>
              <h3>{t(mobileMicrophoneSheet === "blocked" ? "audio.permissionBlockedTitle" : "audio.permissionIntroTitle")}</h3>
              <p>{t(mobileMicrophoneSheet === "blocked" ? "audio.permissionBlockedHint" : "audio.permissionIntroHint")}</p>
            </span>
          </div>
        )}
        onClose={() => {
          if (!mobileMicrophoneBusy) setMobileMicrophoneSheet(null);
        }}
        open={mobileMicrophoneSheet !== null}
        showCloseButton={false}
        title={t(mobileMicrophoneSheet === "blocked" ? "audio.permissionBlockedTitle" : "audio.permissionIntroTitle")}
      >
        <div className="mobile-microphone-permission">
          <div className="mobile-microphone-privacy">
            <span className="material-symbols-outlined" aria-hidden="true">lock</span>
            <p>{t("audio.permissionPrivacy")}</p>
          </div>
          <div className="mobile-microphone-actions">
            <button className="button" disabled={mobileMicrophoneBusy} onClick={() => void authorizeMobileMicrophone()} type="button">
              {mobileMicrophoneBusy
                ? t("audio.preparingMicrophone")
                : t(mobileMicrophoneSheet === "blocked" ? "audio.permissionRetry" : "audio.permissionAllow")}
            </button>
            <button className="mobile-microphone-later" disabled={mobileMicrophoneBusy} onClick={() => setMobileMicrophoneSheet(null)} type="button">{t("audio.permissionLater")}</button>
          </div>
        </div>
      </BottomSheet>

      <ChatInvitationSheet currentUserId={currentUserId} />

      <BottomSheet open={submissionReviewSheetOpen} title={t("submission.reviewNext")} onClose={() => !submissionActionBusy && setSubmissionReviewSheetOpen(false)}>
        <div className="submission-review-actions">
          <button disabled={submissionActionBusy} onClick={() => void reviewCurrentSubmission("revision")} type="button"><span className="material-symbols-outlined">rate_review</span><span><strong>{t("submission.requestRevision")}</strong><small>{t("submission.requestRevisionHint")}</small></span><span className="material-symbols-outlined">chevron_right</span></button>
          <button className="is-danger" disabled={submissionActionBusy} onClick={() => void reviewCurrentSubmission("terminate")} type="button"><span className="material-symbols-outlined">block</span><span><strong>{t("submission.terminate")}</strong><small>{t("submission.terminateHint")}</small></span><span className="material-symbols-outlined">chevron_right</span></button>
          <button className="is-primary" disabled={submissionActionBusy} onClick={() => void reviewCurrentSubmission("ready")} type="button"><span className="material-symbols-outlined">task_alt</span><span><strong>{t("submission.markReady")}</strong><small>{t("submission.markReadyHint")}</small></span><span className="material-symbols-outlined">arrow_forward</span></button>
        </div>
      </BottomSheet>

      <BottomSheet
        open={groupCreateOpen}
        title={t("chat.createGroup")}
        onClose={() => {
          if (groupCreateState === "creating") return;
          setGroupCreateOpen(false);
        }}
      >
        <div className="simple-form">
          <label className="field-label">{t("chat.groupName")}</label>
          <input className="input" placeholder={t("chat.groupNameExample")} value={groupTitle} onChange={(event) => setGroupTitle(event.target.value)} />
          <label className="field-label">{t("chat.selectMembers")}</label>
          <div className="row-subtle">{t("chat.groupVerificationHint")}</div>
          {currentUserVerified === false ? (
            <FeedbackState icon="verified_user" title={t("chat.verifyBeforeCreate")} description={t("chat.creatorVerificationRequired")} />
          ) : (
            <>
              <input className="input" placeholder={t("friends.search")} value={groupQuery} onChange={(event) => setGroupQuery(event.target.value)} />
              <div className="row-subtle">{t("chat.selectedCount", { count: groupSelectedIds.length })}</div>
              <div className="simple-list">
                {groupCandidates.map((user) => {
                  const selected = groupSelectedIds.includes(user.user_id);
                  return (
                    <button key={`group-user-${user.user_id}`} className="simple-row person-row" onClick={() => toggleGroupCandidate(user.user_id)} type="button">
                      <UserAvatar className={`mini-avatar ${user.is_alive ? "status-online" : ""}`} name={user.name} uri={user.avatar_uri} />
                      <div className="row-main">
                        <strong>{user.name}</strong>
                        <div className="row-subtle">{user.is_alive ? t("presence.online") : t("presence.offline")}</div>
                      </div>
                      {selected ? <span className="small-badge">{t("common.selected")}</span> : <span className="count-badge">{t("common.select")}</span>}
                    </button>
                  );
                })}
              </div>
            </>
          )}
          <div className="button-row">
            <button className="ghost-button" onClick={() => setGroupCreateOpen(false)} type="button">
              {t("common.cancel")}
            </button>
            <button className="button" disabled={groupCreateState === "creating" || currentUserVerified === false} onClick={() => void createGroup()} type="button">
              {groupCreateState === "creating" ? t("common.creating") : t("chat.createGroup")}
            </button>
          </div>
        </div>
      </BottomSheet>

      <BottomSheet
        bodyClassName="forward-destination-sheet"
        onClose={() => setForwardRouteOpen(false)}
        open={forwardRouteOpen}
        title={t("message.forwardTitle")}
        description={t("message.forwardSourceCount", { count: forwardSourceMessageIds.length })}
      >
        <div className="forward-route-switch" role="group" aria-label={t("message.forwardMode")}>
          {!forwardContainsFlash && Boolean(currentUserMe?.official || currentUserMe?.operator || session?.user.official || session?.user.operator) ? <button onClick={composeForwardBundleForSquare} type="button">
            <span className="forward-route-icon material-symbols-outlined" aria-hidden="true">dynamic_feed</span>
            <span><strong>{t("message.forwardToSquare")}</strong><small>{t("message.forwardToSquareHint")}</small></span>
            <span className="forward-route-enter material-symbols-outlined" aria-hidden="true">arrow_forward</span>
          </button> : null}
          <button onClick={() => { setForwardRouteOpen(false); setForwardPickerOpen(true); }} type="button">
            <span className="forward-route-icon material-symbols-outlined" aria-hidden="true">forum</span>
            <span><strong>{t("message.chooseForwardChats")}</strong><small>{t("message.forwardMode")}</small></span>
            <span className="forward-route-enter material-symbols-outlined" aria-hidden="true">arrow_forward</span>
          </button>
        </div>
      </BottomSheet>

      <ChatTargetPicker
        open={forwardPickerOpen}
        presentation="drawer"
        title={t("message.forwardTitle")}
        description={t("message.forwardSourceCount", { count: forwardSourceMessageIds.length })}
        targets={chats.map((chat) => ({
          id: chat.id,
          title: chat.title,
          preview: chat.preview || chat.subtitle,
          time: renderChatListTime(chat),
          pinned: chat.pinned,
          avatarUri: chat.avatarUri,
          avatarCacheKey: chat.avatarCacheKey,
          avatarFrameStyle: chat.avatarFrameStyle,
          groupMembers: chat.type === "group" ? chat.detail.members.map((member) => ({ name: member.name, uri: member.avatarUri, cacheKey: member.avatarCacheKey })) : undefined,
        }))}
        selectedIds={forwardTargetChatIds}
        multiple
        maxSelections={10}
        busy={forwardSending}
        emptyTitle={t("square.noChatsToShare")}
        submitLabel={t("message.forwardToChats", { count: forwardTargetChatIds.length })}
        onSelectionChange={setForwardTargetChatIds}
        onLimitReached={() => showToast(t("message.forwardTargetLimit", { count: 10 }), "error")}
        onSubmit={() => submitForwardMessages()}
        onClose={() => {
          if (!forwardSending) setForwardPickerOpen(false);
        }}
        beforeList={forwardExcerpt ? <blockquote className="forward-excerpt-preview">{forwardExcerpt.text}</blockquote> : (
          <div className="forward-route-switch" role="group" aria-label={t("message.forwardMode")}>
            <button
              className={forwardMode === "individual" ? "is-active" : ""}
              onClick={() => setForwardMode("individual")}
              aria-pressed={forwardMode === "individual"}
              disabled={forwardRequiresBundle}
              type="button"
            >
              <span className="forward-route-icon material-symbols-outlined" aria-hidden="true">view_agenda</span>
              <span><strong>{t("message.forwardIndividual")}</strong><small>{t(forwardRequiresBundle ? "message.forwardAudioBundleOnly" : "message.forwardIndividualHint")}</small></span>
              <span className="forward-route-check material-symbols-outlined" aria-hidden="true">check_circle</span>
            </button>
            <button
              className={forwardMode === "bundle" ? "is-active" : ""}
              onClick={() => setForwardMode("bundle")}
              aria-pressed={forwardMode === "bundle"}
              type="button"
            >
              <span className="forward-route-icon material-symbols-outlined" aria-hidden="true">stacks</span>
              <span><strong>{t("message.forwardBundle")}</strong><small>{t("message.forwardBundleHint")}</small></span>
              <span className="forward-route-check material-symbols-outlined" aria-hidden="true">check_circle</span>
            </button>
          </div>
        )}
      />

      <SideDrawer
        className={`forward-bundle-drawer chat-background-${currentUserMe?.chat_background_theme ?? "default"}`}
        open={Boolean(forwardBundlePreview)}
        title={t("message.forwardBundleSnapshot")}
        titleLeading={(() => {
          const authors = Array.from(new Map(
            (forwardBundlePreview?.items ?? []).map((item) => [item.author.user_id, item.author]),
          ).values());
          const firstAuthor = authors[0];
          return (
            <UserAvatar
              cacheKey={firstAuthor?.avatar_cache_key}
              className="avatar forward-bundle-header-avatar"
              frame={authors.length === 1 ? firstAuthor?.avatar_frame_style : "none"}
              groupMembers={authors.length > 1 ? authors.map((author) => ({
                name: author.name,
                uri: author.avatar_uri,
                cacheKey: author.avatar_cache_key,
              })) : undefined}
              name={firstAuthor?.name || t("message.forwardBundleSnapshot")}
              uri={firstAuthor?.avatar_uri}
            />
          );
        })()}
        historyKey={`forward-bundle-${forwardBundlePreview?.bundle_id ?? "message"}${forwardBundlePreview?.delivery_message_id ? `-${forwardBundlePreview.delivery_message_id}` : ""}`}
        onClose={() => setForwardBundlePreview(null)}
      >
          <ChatPreview
            backgroundTheme={currentUserMe?.chat_background_theme ?? "default"}
            backgroundUri={paintedChatBackgroundUri}
            weather={chatWeather}
            className="forward-bundle-chat-preview"
            dateMagic={chatDateMagic}
            firstPersonUserId={currentUserId || null}
            messages={forwardBundleItemsAsMessages(forwardBundlePreview?.items ?? [])}
            onOpenImage={(uris, index, metadata = [], messageIds = []) => setImagePreview({ uris, index, metadata, messageIds })}
            onOpenVideo={(uri, metadata, messageId) => setVideoPreview({ uri, metadata, messageId })}
            showSelfAuthors
          />
      </SideDrawer>

      {selectedChat?.type === "group" ? <GroupCopySheet key={`${currentUserId}:${selectedChat.id}`} chatId={selectedChat.id} userId={currentUserId} open={groupCopyOpen} onClose={() => setGroupCopyOpen(false)} {...copySuggestions} /> : null}
      <SideDrawer
        className={`pinned-message-drawer chat-background-${currentUserMe?.chat_background_theme ?? "default"}`}
        headerless
        historyKey="pinned-messages"
        onRouteOpen={() => setPinnedDrawerOpen(true)}
        open={pinnedDrawerOpen}
        title={t("pin.messages")}
        onClose={() => setPinnedDrawerOpen(false)}
      >
        <ChatPreview
          backgroundTheme={currentUserMe?.chat_background_theme ?? "default"}
          backgroundUri={paintedChatBackgroundUri}
          dateMagic={chatDateMagic}
          weather={chatWeather}
          className="pinned-message-chat-preview"
          firstPersonUserId={currentUserId}
          initialScrollToEnd={pinnedDrawerOpen}
          messages={orderedPinnedMessages.map((pin) => pin.message)}
          onMessageAction={openPinnedMessageMenu}
          onReplyMedia={canReplyToMedia ? quotePinnedMedia : undefined}
          onOpenImage={(uris, index, metadata = [], messageIds = []) => setImagePreview({ uris, index, metadata, messageIds, chatId: selectedChatId ?? undefined, fromPinned: true })}
          onOpenVideo={(uri, metadata, messageId) => setVideoPreview({ uri, metadata, messageId, chatId: selectedChatId ?? undefined, fromPinned: true })}
          messageTitle={(message) => {
            const pin = pinnedMessages.find((item) => item.message.message_id === message.message_id);
            return pin?.pinned_by_users.length ? t("pin.by", { names: pin.pinned_by_users.map(user => user.name).join('、') }) : undefined;
          }}
          separateMessages
          showSelfAuthors
        />
      </SideDrawer>

      <BottomSheet
        open={groupBackgroundOpen}
        title={t("chat.groupBackground")}
        onClose={() => {
          if (!groupBackgroundSaving) setGroupBackgroundOpen(false);
        }}
      >
        <div className="chat-group-background-picker">
          <p>{t("chat.groupBackgroundPickerHint")}</p>
          <div className="chat-group-background-grid">
            <button
              aria-pressed={!selectedChat?.groupBackgroundTheme}
              className={`chat-group-background-none${!selectedChat?.groupBackgroundTheme ? " is-selected" : ""}`}
              disabled={groupBackgroundSaving}
              onClick={() => void saveGroupBackground("")}
              type="button"
            >
              <span className="material-symbols-outlined" aria-hidden="true">wallpaper</span>
              <strong>{t("chat.groupBackgroundUnset")}</strong>
              <small>{t("chat.groupBackgroundUnsetHint")}</small>
            </button>
            {availableGroupBackgrounds.map(([theme, label]) => (
              <button
                aria-pressed={selectedChat?.groupBackgroundTheme === theme}
                className={`chat-background-choice theme-${theme}${selectedChat?.groupBackgroundTheme === theme ? " is-selected" : ""}`}
                disabled={groupBackgroundSaving}
                key={theme}
                onClick={() => void saveGroupBackground(theme)}
                type="button"
              >
                <span />
                <strong>{t(label)}</strong>
              </button>
            ))}
          </div>
        </div>
      </BottomSheet>

      {selectedChat && openInviteChatId === selectedChatId && baseCacheScope && session ? (
        <ChronelleOpenInviteComposer key={selectedChat.id} chat={selectedChat} accountScope={baseCacheScope} userId={currentUserId}
          onClose={() => setOpenInviteChatId(null)} onSent={messageId => {
            setOpenInviteChatId(null);
            showToast(t("chronelle.friendInvite.sent"));
            window.dispatchEvent(new CustomEvent("sermo:reveal-message", { detail: { chatId: selectedChat.id, messageId } }));
          }} />
      ) : null}
      {returnedOpenInvite?.chatId === selectedChatId ? <ChronelleOpenInviteDialog key={returnedOpenInvite.messageId}
        messageId={returnedOpenInvite.messageId} onClose={() => setReturnedOpenInvite(null)} /> : null}

      {activeWeatherPanel ? activeWeatherPanel.messageId === undefined ? (
        <ChatWeatherCityDialog key={`${activeWeatherPanel.scope}:${activeWeatherPanel.chatId}`} report={weatherReport}
          failed={weatherCityState?.failed} home={myWeatherCity}
          canRequest={selectedChat?.type === "direct" && selectedChat.purpose === "normal"}
          save={(source, cityId) => saveWeatherCity(activeWeatherPanel, source, cityId)}
          request={() => requestWeatherCity(activeWeatherPanel)} retry={refreshChatWeather} onClose={() => setWeatherPanel(null)} />
      ) : (
        <ChatWeatherResponseDialog key={`${activeWeatherPanel.scope}:${activeWeatherPanel.messageId}`} home={myWeatherCity}
          onReply={reply => respondWeatherCity(activeWeatherPanel, activeWeatherPanel.messageId!, reply)} onClose={() => setWeatherPanel(null)} />
      ) : null}

      <SideDrawer
        historyKey="chat-details"
        onRouteOpen={() => setDetailsSheetOpen(true)}
        showTitle={selectedChat?.purpose !== "submission"}
        open={detailsSheetOpen}
        title={selectedChat?.purpose === "submission" ? t("submission.detailsTitle") : t("chat.details")}
        onClose={() => setDetailsSheetOpen(false)}
      >
        {selectedChat ? (
          <div className={`chat-detail-panel${selectedChat.purpose === "submission" ? "" : " conversation-detail-panel"}`}>
            {selectedChat.submission ? <>
              <section className="submission-detail-summary">
                <span className={`submission-status-badge is-${selectedChat.submission.status}`}>{submissionStatusLabel(selectedChat.submission.status)}</span>
                <div><strong>{selectedChat.title}</strong><small>{t("submission.memberHistoryHint")}</small></div>
              </section>
              <section className="submission-detail-role-section">
                <header>
                  <div><strong>{t("submission.authors")}</strong><small>{t("submission.coAuthoring", { count: submissionAuthorMembers.length })}</small></div>
                  {canInviteSubmissionAuthors ? <button onClick={() => openSubmissionMemberAdder("author")} type="button"><span className="material-symbols-outlined">person_add</span>{t("submission.inviteAuthor")}</button> : null}
                </header>
                <div className="submission-detail-member-list">
                  {submissionAuthorMembers.map((member) => <button disabled={member.isSelf} key={`submission-author-${member.userId}`} onClick={() => setProfileDrawerUserId(member.userId)} type="button">
                    <UserAvatar className="mini-avatar" name={member.name} uri={member.avatarUri} cacheKey={member.avatarCacheKey} />
                    <span><strong>{member.name}</strong><small>{member.isSelf ? t("common.you") : t("submission.role.author")}</small></span>
                    <span className="material-symbols-outlined">chevron_right</span>
                  </button>)}
                </div>
              </section>
              <section className="submission-detail-role-section is-reviewers">
                <header>
                  <div><strong>{t("submission.reviewers")}</strong><small>{t("submission.coReviewing", { count: submissionReviewerMembers.length })}</small></div>
                  {canInviteSubmissionReviewers ? <button onClick={() => openSubmissionMemberAdder("reviewer")} type="button"><span className="material-symbols-outlined">person_add</span>{t("submission.inviteReviewer")}</button> : null}
                </header>
                <div className="submission-detail-member-list">
                  {submissionReviewerMembers.map((member) => <button disabled={member.isSelf} key={`submission-reviewer-${member.userId}`} onClick={() => setProfileDrawerUserId(member.userId)} type="button">
                    <UserAvatar className="mini-avatar" name={member.name} uri={member.avatarUri} cacheKey={member.avatarCacheKey} />
                    <span><strong>{member.name}</strong><small>{member.isSelf ? t("common.you") : member.official ? t("profile.official") : member.operator ? t("profile.operator") : t("submission.role.reviewer")}</small></span>
                    <span className="material-symbols-outlined">chevron_right</span>
                  </button>)}
                </div>
              </section>
              {submissionInvites.length ? <section className="submission-invite-review">
                <header><strong>{t("submission.pendingInvites")}</strong><small>{t("submission.pendingConsentHint")}</small></header>
                {submissionInvites.map((invite) => <div key={invite.invite_id}>
                  <UserAvatar className="mini-avatar" name={invite.invitee.name} uri={invite.invitee.avatar_uri} cacheKey={invite.invitee.avatar_cache_key} />
                  <span><strong>{invite.invitee.name}</strong><small>{t(invite.role === "reviewer" ? "submission.pendingReviewer" : "submission.pendingAuthor")}</small></span>
                  <span className="submission-invite-pending">{t("submission.awaitingConsent")}</span>
                </div>)}
              </section> : null}
            </> : <section className="chat-detail-people-section">
              <div className="chat-detail-member-grid">
                {visibleDetailMembers.map((member) => (
                  <button
                    key={`sheet-member-${member.userId}`}
                    className={`chat-detail-member-item ${member.isOwner ? "is-owner" : ""} ${member.isSelf ? "is-self" : ""}${member.groupChatMute?.active ? " is-chat-muted" : ""}`}
                    onClick={() => {
                      if (canMuteGroupMember(member)) setGroupMuteTarget(member);
                      else if (!member.isSelf) setProfileDrawerUserId(member.userId);
                    }}
                    disabled={member.isSelf}
                    title={member.name}
                    type="button"
                  >
                    <UserAvatar className="chat-detail-member-avatar" name={member.name} uri={member.avatarUri} />
                    <span className="chat-detail-member-name">
                      <span className="chat-detail-member-label">{member.name}</span>
                    </span>
                    {member.groupChatMute?.active ? <span className="chat-detail-member-muted material-symbols-outlined" aria-label={t("chat.memberMuted")}>voice_over_off</span> : null}
                  </button>
                ))}
                {(selectedChat.type === "group" ? canInviteGroupMember : canCreateGroup) ? (
                  <FeatureDiscoveryTarget
                    className="is-member-action"
                    rewardId="capability.group"
                    guide={{ title: t("featureDiscovery.group.title"), description: t("featureDiscovery.group.description"), actionLabel: t("featureDiscovery.group.action"), onAction: openChatMemberAdder }}
                  >
                    <button className="chat-detail-member-item chat-detail-member-add" onClick={openChatMemberAdder} type="button">
                      <span className="chat-detail-member-avatar chat-detail-member-avatar-add"><span className="material-symbols-outlined">add</span></span>
                      <span className="chat-detail-member-name">{t("common.add")}</span>
                    </button>
                  </FeatureDiscoveryTarget>
                ) : null}
                {selectedChat.type === "group" && selectedChat.isOwner && selectedChat.purpose !== "research" ? (
                  <button className="chat-detail-member-item chat-detail-member-add" onClick={openChatMemberRemover} type="button">
                    <span className="chat-detail-member-avatar chat-detail-member-avatar-add chat-detail-member-avatar-remove">
                      <svg aria-hidden="true" className="chat-detail-member-remove-icon" fill="none" viewBox="0 0 24 24">
                        <path d="M6.5 12h11" stroke="currentColor" strokeLinecap="round" strokeWidth="2.2" />
                      </svg>
                    </span>
                    <span className="chat-detail-member-name">{t("admin.remove")}</span>
                  </button>
                ) : null}
              </div>
              {hasMoreDetailMembers ? (
                <button className="ghost-button chat-detail-more-button" onClick={() => setDetailMemberLimit((current) => current + CHAT_DETAIL_MEMBER_PAGE_SIZE)} type="button">
                  {t("chat.moreMembers")}
                </button>
              ) : null}
            </section>}

            <div className="conversation-detail-actions">
              {selectedChat.purpose !== "submission" ? <>
                <SettingGroup>
                  <SettingRow title={t("messageSearch.action")} icon={detailIcon("search")} onClick={openMessageSearch} />
                  {orderedPinnedMessages.length ? <SettingRow title={t("pin.viewAll", { count: orderedPinnedMessages.length })}
                    icon={detailIcon("lock")} onClick={() => setPinnedDrawerOpen(true)} /> : null}
                  {selectedChat.type === "group" ? <SettingRow title={t("copyShelf.title")} icon={detailIcon("content_copy")}
                    onClick={() => setGroupCopyOpen(true)} /> : null}
                </SettingGroup>

                <SettingGroup>
                  <SettingRow title={t("chat.pinConversation")} icon={detailIcon("keep")}
                    trailing={<SettingSwitch checked={selectedChat.pinned} disabled={preferenceSaving !== null}
                      label={t("chat.togglePin")} onChange={next => void updateSelectedChatPreference("pin", next)} />} />
                  {selectedChat.type === "direct" && canUseOnlineReminder ? (
                    <FeatureDiscoveryTarget className="is-setting-row" rewardId="capability.online"
                      guide={{ title: t("featureDiscovery.online.title"), description: t("featureDiscovery.online.description"), actionLabel: t("featureDiscovery.online.action"), onAction: () => updateSelectedChatPreference("online", true) }}>
                      <SettingRow title={t("chat.onlineReminder")} icon={detailIcon("notifications")}
                        trailing={<SettingSwitch checked={selectedChat.onlineReminderEnabled} disabled={preferenceSaving !== null}
                          label={t("chat.toggleOnlineReminder")} onChange={next => void updateSelectedChatPreference("online", next)} />} />
                    </FeatureDiscoveryTarget>
                  ) : null}
                  {detailsSheetOpen && chronelleDetailsPeerId !== undefined ? (
                    <ChronelleChatFriendSharing key={chronelleDetailsPeerId} friendId={chronelleDetailsPeerId}
                      onConnect={() => navigate("/app/menu?panel=more-apps/chronelle")} />
                  ) : null}
                  {selectedChat.type === "group" ? <>
                    <SettingRow title={t("chat.muteNotifications")} icon={detailIcon("notifications_off")}
                      trailing={<SettingSwitch checked={selectedChat.notificationsMuted} disabled={preferenceSaving !== null}
                        label={t("chat.toggleMuteNotifications")} onChange={next => void updateSelectedChatPreference("mute", next)} />} />
                    {selectedChat.notificationsMuted ? <SettingRow className="conversation-dependent-setting"
                      title={t("chat.muteUnreadBadge")} description={t("chat.muteUnreadBadgeHint")} icon={detailIcon("subdirectory_arrow_right")}
                      trailing={<SettingSwitch checked={selectedChat.unreadBadgeMuted} disabled={preferenceSaving !== null}
                        label={t("chat.toggleMuteUnreadBadge")} onChange={next => void updateSelectedChatPreference("badge", next)} />} /> : null}
                  </> : null}
                </SettingGroup>

                {selectedChat.type === "group" && (canEditDetailGroupName || selectedChat.isOwner || selectedChat.groupBackgroundTheme) ? (
                  <SettingGroup>
                    {canEditDetailGroupName ? (
                      <FeatureDiscoveryTarget className="is-setting-row" rewardId="capability.group_name">
                        <SettingRow title={t("chat.groupName")} icon={detailIcon("edit")} value={selectedChat.title}
                          onClick={() => { setGroupRenameValue(selectedChat.title); setGroupRenameOpen(true); }} />
                      </FeatureDiscoveryTarget>
                    ) : null}
                    {selectedChat.isOwner ? (
                      <SettingRow title={t("chat.groupBackground")} icon={detailIcon("wallpaper")}
                        value={selectedChat.groupBackgroundTheme
                          ? <span className={`chat-group-background-swatch chat-background-choice theme-${selectedChat.groupBackgroundTheme}`} aria-hidden="true"><span /></span>
                          : t("chat.groupBackgroundUnset")} onClick={() => setGroupBackgroundOpen(true)} />
                    ) : null}
                    {selectedChat.groupBackgroundTheme ? (
                      <SettingRow title={t("chat.usePersonalBackground")} icon={detailIcon("image")}
                        trailing={<SettingSwitch checked={selectedChat.usePersonalBackground} disabled={preferenceSaving !== null}
                          label={t("chat.togglePersonalBackground")} onChange={next => void updateSelectedChatPreference("background", next)} />} />
                    ) : null}
                  </SettingGroup>
                ) : null}
                {selectedChat.purpose === "research" ? <ResearchChatProjectLink chatId={selectedChat.id} navigate={navigate} onProjectDetails={embeddedChat?.onProjectDetails} settings /> : null}
              </> : null}

              {selectedChat.purpose !== "submission" || isSubmissionOriginator || (historyRecoveryStatus?.hidden_count ?? 0) > 0 ? (
                <SettingGroup className="conversation-detail-maintenance">
                  {historyRecoveryStatus && historyRecoveryStatus.hidden_count > 0 ? (
                    <SettingRow disabled={!historyRecoveryStatus.can_restore} icon={detailIcon("history")}
                      onClick={() => setRestoreHistoryConfirmOpen(true)} title={t("chat.restoreHistory")}
                      description={!historyRecoveryStatus.eligible ? t("chat.restoreHistoryVerify")
                        : !historyRecoveryStatus.has_password ? t("chat.restoreHistorySetPassword")
                        : historyRecoveryStatus.remaining <= 0 ? t("chat.restoreHistoryExhausted")
                        : t("chat.restoreHistorySummary", { count: historyRecoveryStatus.hidden_count, remaining: historyRecoveryStatus.remaining })} />
                  ) : null}
                  {selectedChat.type === "group" && selectedChat.isOwner && !selectedChat.isSpaceGroup && selectedChat.purpose === "normal" ? (
                    <SettingRow title={t("chat.transferOwner")} icon={detailIcon("manage_accounts")} onClick={openGroupOwnerTransfer} />
                  ) : null}
                  {selectedChat.purpose !== "submission" ? <SettingRow title={t("chat.clearHistory")} tone="danger"
                    icon={detailIcon("delete_sweep")} onClick={() => setClearHistoryConfirmOpen(true)} /> : null}
                  {isSubmissionOriginator ? <SettingRow title={t("submission.delete")} tone="danger"
                    icon={detailIcon("delete_forever")} onClick={() => setDeleteSubmissionConfirmOpen(true)} /> : null}
                  {selectedChat.purpose === "normal" && !(selectedChat.type === "group" && selectedChat.isOwner && selectedChat.isSpaceGroup) ? (
                    <SettingRow title={t(selectedChat.type === "group" ? selectedChat.isOwner ? "chat.disband" : "chat.leave" : "friends.delete")}
                      tone="danger" icon={detailIcon(selectedChat.type === "group" ? "logout" : "person_remove")}
                      onClick={() => selectedChat.type === "group" ? setGroupDangerConfirmOpen(true) : setFriendDangerConfirmOpen(true)} />
                  ) : null}
                </SettingGroup>
              ) : null}
            </div>
          </div>
        ) : null}
      </SideDrawer>
      <SideDrawer
        className="message-search-drawer"
        historyKey="message-search"
        showTitle
        onRouteOpen={() => setMessageSearchOpen(true)}
        open={messageSearchOpen}
        title={t("messageSearch.title")}
        headerAction={selectedChat ? <OverlayIconButton icon="tune" onClick={() => setHistoryManagerOpen(true)} aria-haspopup="dialog"
          aria-expanded={historyManagerOpen} aria-label={t("historyManager.title")} title={t("historyManager.title")} /> : null}
        onClose={() => setMessageSearchOpen(false)}
      >
        <div className="message-search-panel" ref={messageSearchPanelRef}>
          <div className="message-search-controls">
            <label className="message-search-input-wrap">
              <span className="material-symbols-outlined" aria-hidden="true">search</span>
              <input
                autoComplete="off"
                autoFocus
                onChange={(event) => setMessageSearchKeyword(event.target.value)}
                placeholder={t("messageSearch.placeholder")}
                type="search"
                value={messageSearchKeyword}
              />
              {messageSearchKeyword ? (
                <button aria-label={t("common.clear")} onClick={() => setMessageSearchKeyword("")} type="button">
                  <span className="material-symbols-outlined" aria-hidden="true">close</span>
                </button>
              ) : null}
            </label>
            <button className="message-search-date-trigger" aria-haspopup="dialog" aria-expanded={messageSearchCalendarOpen} onClick={() => {
              const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai", year: "numeric", month: "2-digit" }).formatToParts(new Date());
              const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
              messageSearchCalendarInitialLoadRef.current = true;
              setMessageSearchCalendarMonth({ year: Number(values.year), month: Number(values.month) });
              setMessageSearchCalendar(null);
              setMessageSearchCalendarOpen(true);
            }} type="button">
              <span className="material-symbols-outlined" aria-hidden="true">calendar_month</span>
              <span>{t("messageSearch.byDate")}</span>
              <span className="material-symbols-outlined" aria-hidden="true">chevron_right</span>
            </button>
            <div className="message-search-filters" role="tablist" aria-label={t("messageSearch.filter") }>
              <SlidingGlassSelection activeKey={String(messageSearchType ?? "all")} />
              {MESSAGE_SEARCH_TYPES.map((filter) => (
                <button
                  aria-selected={messageSearchType === filter.value}
                  className={messageSearchType === filter.value ? "active" : ""}
                  key={filter.label}
                  onClick={() => setMessageSearchType(filter.value)}
                  role="tab"
                  type="button"
                >
                  {t(filter.label as TranslationKey)}
                </button>
              ))}
            </div>
          </div>

          <div className={`message-search-results${[MESSAGE_TYPE_IMAGE, MESSAGE_TYPE_VIDEO].includes(messageSearchType ?? -1) ? " is-media-grid" : ""}`} aria-busy={messageSearchState === "loading"}>
            {messageSearchState === "loading" ? (
              <div className="message-search-loading"><HeaderSyncIndicator syncing /></div>
            ) : null}
            {messageSearchState !== "loading" && !messageSearchResults.length ? (
              <div className={`message-search-empty${messageSearchState === "error" ? " is-error" : ""}`} role="status">
                <div className="message-search-empty-mark" aria-hidden="true">
                  <span className="message-search-empty-bubble is-back" />
                  <span className="message-search-empty-bubble is-front"><i /><i /><i /></span>
                </div>
                <strong>{messageSearchState === "error" ? t("messageSearch.failed") : t("messageSearch.empty")}</strong>
                <p>{messageSearchState === "error" ? t("messageSearch.failedHint") : t("messageSearch.emptyHint")}</p>
              </div>
            ) : null}
            {[MESSAGE_TYPE_IMAGE, MESSAGE_TYPE_VIDEO].includes(messageSearchType ?? -1) ? <MediaResourceGrid
              dateMagic={chatDateMagic}
              highlightedId={messageSearchHighlightId}
              items={messageSearchMediaItems}
              onSelect={(item) => openMessageSearchMedia(Number(item.id))}
            /> : messageSearchType === MESSAGE_TYPE_AUDIO ? <RelativeDateSections dateMagic={chatDateMagic} identity={(message) => message.message_id} items={messageSearchResults} timestamp={(message) => message.created_at}>
              {(group) => <div className="message-search-audio-grid">{group.map((message) => message.payload?.uri ? <SearchAudioTile avatarUri={message.user.avatar_uri} durationSeconds={message.payload.duration_seconds} key={message.message_id} name={message.user.name} onJump={() => revealMessageFromSearch(message.message_id)} src={message.payload.uri} /> : null)}</div>}
            </RelativeDateSections> : <RelativeDateSections dateMagic={chatDateMagic} identity={(message) => message.message_id} items={messageSearchResults} timestamp={(message) => message.created_at}>
              {(group) => <div className="message-search-date-group">{group.map((message) => {
              const typeIcon = {
                [MESSAGE_TYPE_TEXT]: "chat_bubble",
                [MESSAGE_TYPE_IMAGE]: "image",
                [MESSAGE_TYPE_VIDEO]: "movie",
                [MESSAGE_TYPE_AUDIO]: "mic",
                [MESSAGE_TYPE_FILE]: "draft",
                [MESSAGE_TYPE_LOCATION]: "location_on",
                [MESSAGE_TYPE_STATEMENT]: "campaign",
                [MESSAGE_TYPE_ACTIVITY]: "celebration",
                [MESSAGE_TYPE_FORWARD_BUNDLE]: "layers",
                15: 'person',
                16: 'assignment',
                17: 'forum',
                18: 'reply',
              }[message.type] ?? "chat_bubble";
              const jumpButton = <button aria-label={t("messageSearch.jumpToMessage")} className="message-search-result-jump" onClick={(event) => { event.stopPropagation(); revealMessageFromSearch(message.message_id); }} type="button"><svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="12" cy="12" r="5" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3" /></svg></button>;
              const openResult = () => {
                if (message.type === MESSAGE_TYPE_IMAGE || message.type === MESSAGE_TYPE_VIDEO) {
                  openMessageSearchMedia(message.message_id);
                } else if (message.type === MESSAGE_TYPE_LOCATION && message.payload?.latitude !== undefined && message.payload.longitude !== undefined) {
                  setLocationMessagePreview({ location: { latitude: message.payload.latitude, longitude: message.payload.longitude, address: message.payload.address }, owner: message.user });
                } else if (message.type === MESSAGE_TYPE_STATEMENT && message.payload?.statement_id) {
                  navigate(`/app/square/statements/${message.payload.statement_id}`);
                } else if (message.type === MESSAGE_TYPE_ACTIVITY && message.payload?.activity_key) {
                  if(message.payload.room_code)navigate(`/app/number-duel/${message.payload.room_code}`,{state:gameRoomReturnState(location)});else openActivity(message.payload.activity_key,message.payload.table_room_code??message.payload.landlord_room_code);
                } else {
                  revealMessageFromSearch(message.message_id);
                }
              };
              const displayName = message.user.name;
              const richFile = messageSearchType === MESSAGE_TYPE_FILE && message.type === MESSAGE_TYPE_FILE && Boolean(message.payload?.uri);
              return (
                <article
                  className={`message-search-result is-compact${richFile ? " is-file" : ""}`}
                  key={message.message_id}
                >
                  {!richFile ? (
                    <span className="message-search-result-icon material-symbols-outlined" aria-hidden="true">{typeIcon}</span>
                  ) : null}
                  <span className="message-search-result-main">
                    {richFile ? <><strong className="message-search-file-author">{displayName}</strong><ResourceFileRow detail={message.payload?.file_size ? formatImageFileSize(message.payload.file_size) : undefined} download={message.payload?.file_name} href={message.payload?.uri} title={message.payload?.file_name || i18n.t("media.file")} /></> : <button className="message-search-compact-copy" onClick={openResult} type="button"><CompactMessageContent name={displayName} preview={compactSearchMessagePreview(message)} /></button>}
                  </span>
                  {jumpButton}
                </article>
              );
            })}</div>}
            </RelativeDateSections>}
            <div aria-hidden="true" className={`message-search-load-sentinel${messageSearchState === "loading-more" ? " is-loading" : ""}`} ref={messageSearchLoadMoreRef}>{messageSearchState === "loading-more" ? <HeaderSyncIndicator syncing /> : null}</div>
          </div>
          <ScrollToTopButton
            ariaLabel={t("messageSearch.backToTop")}
            className="message-search-scroll-top"
            onClick={() => messageSearchPanelRef.current?.closest(".drawer-body")?.scrollTo({ top: 0, behavior: "smooth" })}
            visible={messageSearchShowScrollTop}
          />
        </div>
      </SideDrawer>
      <SideDrawer open={historyManagerOpen} title={t("historyManager.title")} historyKey="history-manager" onRouteOpen={() => setHistoryManagerOpen(true)} onClose={() => setHistoryManagerOpen(false)} className="history-manager-drawer" fullscreen fullViewport headerless floatingBack={false} trapFocus>
        {historyManagerOpen && selectedChat ? <Suspense fallback={<ContentLoader label={t("common.loading")} />}><HistoryManagerPage chatId={selectedChat.id} onClose={() => setHistoryManagerOpen(false)} onChanged={() => setHistoryReloadVersion(value => value + 1)} /></Suspense> : null}
      </SideDrawer>
      {searchPreviewSource ? <MediaLightbox
        chatPreview
        dateMagic={chatDateMagic}
        index={messageSearchPreviewIndex}
        items={messageSearchMediaResults.map((message) => ({
          id: message.message_id,
          chatVideoMessageId: message.type === MESSAGE_TYPE_VIDEO ? message.message_id : undefined,
          uri: message.payload?.uri || "",
          kind: message.type === MESSAGE_TYPE_VIDEO ? "video" : "image",
          posterUri: message.payload?.thumbnail_uri,
          width: message.payload?.pixel_width,
          height: message.payload?.pixel_height,
          imageMetadata: message.type === MESSAGE_TYPE_VIDEO ? undefined : message.payload?.image_metadata,
          owner: message.user,
          createdAt: message.created_at,
          detail: message.type === MESSAGE_TYPE_VIDEO ? <MediaMetadataPanel kind="video" metadata={message.payload?.video_metadata} owner={message.user} /> : undefined,
          downloadLabel: formatImageFileSize((message.type === MESSAGE_TYPE_VIDEO ? message.payload?.video_metadata : message.payload?.image_metadata)?.file_size),
        }))}
        onApproachingEnd={() => { if (messageSearchHasMore && messageSearchState !== "loading-more") void loadMoreMessageSearchResults(); }}
        onClose={closeMessageSearchPreview}
        onIndexChange={(position) => {
          const message = messageSearchMediaResults[position];
          if (message) openMessageSearchMedia(message.message_id);
        }}
        onForward={!searchPreviewSource.is_deleted
          ? () => forwardPreviewMedia(searchPreviewSource, () => setMessageSearchPreview(null)) : undefined}
        onReply={canReplyToMedia && selectedChatId && !searchPreviewSource.is_deleted
          ? () => replyToPreviewMedia(searchPreviewSource, selectedChatId, 'search') : undefined}
        onJumpToMessage={() => revealMessageFromSearch(searchPreviewSource.message_id)}
        totalCount={messageSearchType === MESSAGE_TYPE_IMAGE || messageSearchType === MESSAGE_TYPE_VIDEO ? messageSearchTotal : messageSearchMediaResults.length}
      /> : null}
      <BottomSheet className="message-search-calendar-sheet" onClose={() => { messageSearchCalendarInitialLoadRef.current = false; setMessageSearchCalendarOpen(false); }} open={messageSearchCalendarOpen} title={t("messageSearch.byDate")}>
        <ContentDatePicker
          entries={messageSearchCalendar?.days ?? []}
          loading={messageSearchCalendarLoading}
          month={messageSearchCalendarMonth}
          onMonthChange={(month) => { messageSearchCalendarInitialLoadRef.current = false; setMessageSearchCalendarMonth(month); }}
          onSelect={(_date, entry) => entry && revealMessageFromSearch(entry.first_message_id)}
          range={messageSearchCalendar?.range}
        />
      </BottomSheet>
      <BottomSheet
        className="chat-member-mute-sheet"
        onClose={() => !groupMuteBusy && setGroupMuteTarget(null)}
        open={Boolean(groupMuteTarget)}
        title={t("chat.groupMuteTitle")}
      >
        {groupMuteTarget ? <div className="chat-member-mute-panel">
          <div className="chat-member-mute-person">
            <UserAvatar className="mini-avatar" name={groupMuteTarget.name} uri={groupMuteTarget.avatarUri} cacheKey={groupMuteTarget.avatarCacheKey} />
            <span><strong>{groupMuteTarget.name}</strong><small>{t("chat.groupMuteHint")}</small></span>
            <button aria-label={t("profile.details")} className="icon-button" onClick={() => { setGroupMuteTarget(null); setProfileDrawerUserId(groupMuteTarget.userId); }} type="button"><span className="material-symbols-outlined">person</span></button>
          </div>
          <ChatMuteControls busy={groupMuteBusy} mute={groupMuteTarget.groupChatMute} onMute={(duration) => void setGroupMemberMute(duration)} onUnmute={() => void removeGroupMemberMute()} />
        </div> : null}
      </BottomSheet>
      {session ? <MyProfileCardDrawer open={myCardOpen} onRouteOpen={() => setMyCardOpen(true)} onClose={() => setMyCardOpen(false)}
        directPeer={displayedChat?.purpose !== "submission" ? displayedDirectPeer : undefined}
        user={{ ...session.user, ...currentUserMe, user_id: session.user.user_id, name: currentUserName }} /> : null}
      <SideDrawer
        headerless
        historyKey={`user-profile-${profileDrawerUserId ?? "user"}`}
        open={profileDrawerUserId !== null}
        title={profileDrawerUserId === session?.user.user_id ? t("profile.myCard") : t("profile.details")}
        onClose={() => setProfileDrawerUserId(null)}
      >
        {profileDrawerUserId !== null ? (
          <UserProfilePanel
            key={profileDrawerUserId}
            userId={profileDrawerUserId}
            initialUser={profileDrawerSeed}
            onSyncingChange={setProfileSyncing}
            onOpenChat={(nextChatId) => {
              window.history.replaceState({ ...window.history.state, sermoDrawerStack: [] }, "");
              setProfileDrawerUserId(null);
              setDetailsSheetOpen(false);
              navigate(`/app/chats/${nextChatId}`);
            }}
          />
        ) : null}
      </SideDrawer>
      <SideDrawer open={stickerManagerOpen} title={t("sticker.manageTitle")} onClose={closeStickerManager} historyKey="stickers" fullscreen fullViewport className="sticker-series-drawer">
        <StickerSeriesManager onClose={closeStickerManager} initialSeriesId={stickerManagerInitialSeries} revision={stickers} onAdd={()=>{if(requireComposerCapability("menu.sticker.create",6,t("sticker.create")))stickerInputRef.current?.click()}} onChanged={()=>{void api.getStickers(0,STICKER_PAGE_SIZE).then(page=>{setStickers(page.items);setMineStickersHasMore(page.has_more);mineStickerOffsetRef.current=page.next_offset;persistMineStickerCache(page.items)}).catch(()=>undefined)}}/>
      </SideDrawer>
      <InputDialog
        open={newSubmissionTitleOpen}
        title={t("submission.titleStep")}
        description={newSubmissionRecipient ? t("submission.to", { name: newSubmissionRecipient.user.name }) : undefined}
        value={newSubmissionTitle}
        placeholder={t("submission.titlePlaceholder")}
        confirmLabel={t("submission.begin")}
        maxLength={50}
        onChange={setNewSubmissionTitle}
        onClose={cancelNewSubmission}
        onConfirm={() => {
          if (!newSubmissionTitle.trim()) return;
          setNewSubmissionTitleOpen(false);
          window.requestAnimationFrame(() => {
            recordChatLayout("action", { kind: 1 });
            mentionEditorRef.current?.focus();
          });
        }}
      />
      <InputDialog
        open={groupRenameOpen}
        title={t("chat.editGroupName")}
        value={groupRenameValue}
        placeholder={t("chat.groupNamePlaceholder")}
        confirmLabel={t("common.save")}
        busy={groupManageState === "saving"}
        onChange={setGroupRenameValue}
        onClose={() => setGroupRenameOpen(false)}
        onConfirm={() => void renameGroup()}
      />
      <InputDialog
        open={restoreHistoryConfirmOpen}
        title={t("chat.restoreHistoryConfirmTitle")}
        description={t("chat.restoreHistoryConfirmHint", {
          count: historyRecoveryStatus?.hidden_count ?? 0,
          remaining: Math.max(0, (historyRecoveryStatus?.remaining ?? 0) - 1),
        })}
        confirmLabel={t("chat.restoreHistory")}
        busy={restoreHistorySaving}
        type="password"
        value={restoreHistoryPassword}
        placeholder={t("password.currentPlaceholder")}
        onChange={setRestoreHistoryPassword}
        onClose={() => {
          if (!restoreHistorySaving) {
            setRestoreHistoryConfirmOpen(false);
            setRestoreHistoryPassword("");
          }
        }}
        onConfirm={() => void restoreChatHistory()}
      />
      <ConfirmDialog
        open={submissionWithdrawConfirmOpen}
        title={t("submission.withdrawConfirmTitle")}
        description={t("submission.withdrawConfirmHint")}
        confirmLabel={t("submission.withdraw")}
        busy={submissionActionBusy}
        danger
        onClose={() => {
          if (!submissionActionBusy) setSubmissionWithdrawConfirmOpen(false);
        }}
        onConfirm={() => void withdrawCurrentSubmission()}
      />
      <ConfirmDialog
        open={groupOwnerTransferConfirmOpen}
        title={t("chat.transferOwnerConfirmTitle", {
          name: selectedChat?.detail.members.find((member) => member.userId === chatMemberActionIds[0])?.name ?? "",
        })}
        description={t("chat.transferOwnerConfirmHint")}
        confirmLabel={t("chat.confirmTransfer")}
        busy={groupManageState === "saving"}
        onClose={() => {
          if (groupManageState !== "saving") setGroupOwnerTransferConfirmOpen(false);
        }}
        onConfirm={() => void transferGroupOwner()}
      />
      <ConfirmDialog
        open={clearHistoryConfirmOpen}
        title={t("chat.clearHistoryConfirmTitle")}
        description={t("chat.clearHistoryConfirmHint")}
        confirmLabel={t("chat.clearHistory")}
        busy={clearHistorySaving}
        danger
        onClose={() => {
          if (!clearHistorySaving) setClearHistoryConfirmOpen(false);
        }}
        onConfirm={() => void clearChatHistory()}
      />
      <ConfirmDialog
        open={deleteSubmissionConfirmOpen}
        title={t("submission.deleteConfirmTitle")}
        description={t("submission.deleteConfirmHint")}
        confirmLabel={t("submission.delete")}
        busy={deleteSubmissionSaving}
        danger
        onClose={() => {
          if (!deleteSubmissionSaving) setDeleteSubmissionConfirmOpen(false);
        }}
        onConfirm={() => void deleteCurrentSubmission()}
      />
      <ConfirmDialog
        open={groupDangerConfirmOpen}
        title={selectedChat?.isOwner ? t("chat.disbandConfirmTitle") : t("chat.leaveConfirmTitle")}
        description={selectedChat?.isOwner ? t("chat.disbandConfirmHint") : t("chat.leaveConfirmHint")}
        confirmLabel={selectedChat?.isOwner ? t("chat.disband") : t("chat.leave")}
        busy={groupManageState === "saving"}
        danger
        onClose={() => {
          if (groupManageState === "saving") return;
          setGroupDangerConfirmOpen(false);
        }}
        onConfirm={() => void leaveOrDeleteGroup()}
      />
      <ConfirmDialog
        open={friendDangerConfirmOpen}
        title={t("friends.deleteConfirmTitle")}
        description={t("friends.deleteConfirmHint")}
        confirmLabel={t("friends.delete")}
        busy={friendDeleteSaving}
        danger
        onClose={() => {
          if (friendDeleteSaving) return;
          setFriendDangerConfirmOpen(false);
        }}
        onConfirm={() => void removeFriend()}
      />
      <ConfirmDialog
        open={batchDeleteConfirmOpen}
        title={t("message.batchDeleteConfirmTitle", { count: selectedMessageClientIds.length })}
        description={t("message.batchDeleteConfirmHint")}
        confirmLabel={t("message.deleteSelected")}
        busy={messageDeleteState === "deleting"}
        danger
        onClose={() => {
          if (messageDeleteState === "deleting") return;
          setBatchDeleteConfirmOpen(false);
        }}
        onConfirm={() => void deleteSelectedMessages()}
      />
      <ConfirmDialog
        open={Boolean(messageSelectionActionPrompt)}
        title={messageSelectionActionPrompt?.action === "copy"
          ? t("message.partialCopyTitle")
          : messageSelectionActionPrompt?.action === "save"
            ? t("message.partialSaveTitle")
            : messageSelectionActionPrompt?.eligibleClientIds.length === messageSelectionActionPrompt?.total
              ? t("message.recallSelectedConfirmTitle", { count: messageSelectionActionPrompt?.total ?? 0 })
              : t("message.partialRecallTitle")}
        description={messageSelectionActionPrompt
          ? messageSelectionActionPrompt.action === "recall" && messageSelectionActionPrompt.eligibleClientIds.length === messageSelectionActionPrompt.total
            ? t("message.recallSelectedConfirmHint")
            : t("message.partialActionHint", {
              eligible: messageSelectionActionPrompt.eligibleClientIds.length,
              total: messageSelectionActionPrompt.total,
            })
          : ""}
        confirmLabel={messageSelectionActionPrompt?.action === "recall" ? t("message.recallForEveryone") : t("common.continue")}
        showCancelButton={Boolean(messageSelectionActionPrompt?.eligibleClientIds.length)}
        busy={Boolean(messageSelectionAction)}
        warning={messageSelectionActionPrompt?.action === "recall"}
        onClose={() => setMessageSelectionActionPrompt(null)}
        onConfirm={() => {
          if (!messageSelectionActionPrompt?.eligibleClientIds.length) {
            setMessageSelectionActionPrompt(null);
            return;
          }
          void executeSelectionAction(messageSelectionActionPrompt.action, messageSelectionActionPrompt.eligibleClientIds);
        }}
      />
      <BottomSheet
        open={chatMemberPickerOpen}
        title=""
        className={submissionMemberPickerRole ? "submission-member-picker-sheet" : undefined}
        bodyClassName={submissionMemberPickerRole ? "submission-member-picker-body" : undefined}
        onClose={() => {
          closeChatMemberPicker();
        }}
        showCloseButton={false}
        header={
          <div className={`sheet-toolbar ${submissionMemberPickerRole ? "submission-member-picker-toolbar" : ""}`.trim()}>
            <button
              className="ghost-button sheet-toolbar-button"
              onClick={closeChatMemberPicker}
              type="button"
            >
              {t("common.cancel")}
            </button>
            <div className="sheet-toolbar-title">
              <strong>
                {chatMemberPickerMode === "submission-author"
                  ? t("submission.inviteAuthor")
                  : chatMemberPickerMode === "submission-reviewer"
                    ? t("submission.inviteReviewer")
                    : selectedChat?.type === "group"
                  ? chatMemberPickerMode === "remove"
                    ? t("chat.removeGroupMembers")
                    : chatMemberPickerMode === "transfer"
                      ? t("chat.transferOwner")
                    : t("chat.addGroupMembers")
                  : t("chat.createGroup")}
              </strong>
            </div>
            <button
              className={`button sheet-toolbar-button ${chatMemberPickerMode === "remove" ? "danger-button" : ""} ${submissionMemberPickerRole ? "submission-invite-send-button" : ""}`.trim()}
              disabled={groupManageState === "saving" || !chatMemberActionIds.length}
              onClick={() => void submitChatMemberPicker()}
              type="button"
            >
              {submissionMemberPickerRole ? <span className="material-symbols-outlined" aria-hidden="true">send</span> : null}
              {groupManageState === "saving"
                ? t("common.processing")
                : submissionMemberPickerRole
                  ? t("submission.sendInvite")
                  : selectedChat?.type === "group"
                  ? chatMemberPickerMode === "remove"
                    ? t("admin.remove")
                    : chatMemberPickerMode === "transfer"
                    ? t("chat.transfer")
                    : t("common.add")
                  : t("common.create")}
              {submissionMemberPickerRole && chatMemberActionIds.length > 0 ? (
                <span className="submission-invite-send-count" aria-label={String(chatMemberActionIds.length)}>{chatMemberActionIds.length}</span>
              ) : null}
            </button>
          </div>
        }
      >
        <div className="simple-form">
          <label className="search-box page-search chat-member-picker-search">
            <span className="material-symbols-outlined">search</span>
            <input
              className="input"
              style={{ border: 0, background: "transparent", height: "auto", padding: 0 }}
              placeholder={chatMemberPickerMode === "submission-author" ? t("submission.searchFriends") : chatMemberPickerMode === "submission-reviewer" ? t("submission.searchMembers") : chatMemberPickerMode === "remove" ? t("chat.searchGroupMembers") : t("friends.search")}
              value={groupQuery}
              onChange={(event) => setGroupQuery(event.target.value)}
            />
          </label>
          <div className="simple-list">
            {groupCandidates.map((user) => {
              const selected = groupSelectedIds.includes(user.user_id);
              const protectedMember = selectedChat?.detail.members.find((member) => member.userId === user.user_id);
              const pendingSubmissionInvite = pendingSubmissionInvitesByUserId.get(user.user_id);
              const locked = chatMemberLockedIds.includes(user.user_id) || Boolean(pendingSubmissionInvite);
              const submissionPickerState = submissionMemberPickerRole
                ? protectedMember
                  ? "joined"
                  : pendingSubmissionInvite
                    ? "pending"
                    : null
                : null;
              const joinedSubmissionRole = protectedMember?.submissionRole === "reviewer" ? "reviewer" : "author";
              return (
                <button
                  key={`picker-user-${user.user_id}`}
                  className={`simple-row person-row checkbox-person-row ${locked ? "is-locked" : ""} ${submissionPickerState ? `is-submission-${submissionPickerState}` : ""}`.trim()}
                  disabled={locked}
                  onClick={() => toggleGroupCandidate(user.user_id)}
                  type="button"
                >
                  <UserAvatar className={`mini-avatar ${user.is_alive ? "status-online" : ""}`} name={user.name} uri={user.avatar_uri} />
                  <div className="row-main">
                    <strong>{user.name}</strong>
                    <div className="row-subtle">
                      {chatMemberPickerMode === "remove" || chatMemberPickerMode === "transfer"
                        ? protectedMember?.isOwner
                          ? t("chat.owner")
                          : protectedMember?.isSelf
                            ? t("account.current")
                            : t("chat.groupMember")
                        : submissionPickerState === "joined"
                          ? `${t(joinedSubmissionRole === "reviewer" ? "submission.role.reviewer" : "submission.role.author")} · ${t("submission.inviteStatus.accepted")}`
                          : submissionPickerState === "pending" && pendingSubmissionInvite
                            ? `${t(pendingSubmissionInvite.role === "reviewer" ? "submission.pendingReviewer" : "submission.pendingAuthor")} · ${t("submission.validUntil", { date: new Intl.DateTimeFormat(getActiveLocale(), { month: "numeric", day: "numeric" }).format(pendingSubmissionInvite.expires_at * 1000) })}`
                        : locked
                          ? t("chat.alreadyInConversation")
                          : chatMemberPickerMode === "submission-reviewer"
                            ? user.official ? t("profile.official") : t("profile.operator")
                          : user.is_alive
                            ? t("presence.online")
                            : t("presence.offline")}
                    </div>
                  </div>
                  {locked ? (
                    <span className={`member-picker-status member-picker-status-locked ${submissionPickerState ? `is-${submissionPickerState}` : ""}`.trim()}>
                      {submissionPickerState ? (
                        <span className="material-symbols-outlined" aria-hidden="true">{submissionPickerState === "joined" ? "check_circle" : "schedule"}</span>
                      ) : null}
                      {chatMemberPickerMode === "remove" ? t("chat.cannotRemove") : chatMemberPickerMode === "transfer" ? t("account.current") : submissionPickerState === "joined" ? t("submission.inviteStatus.accepted") : submissionPickerState === "pending" ? t("submission.inviteStatus.pending") : t("chat.alreadyInGroup")}
                    </span>
                  ) : (
                    <span className={`member-picker-check ${selected ? "is-selected" : ""}`} aria-hidden="true" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </BottomSheet>
      <input
        ref={galleryInputRef}
        accept={anonymousChat ? "image/*" : "image/*,video/*"}
        hidden
        multiple
        onChange={(event) => void handleMediaSelection(event, "gallery")}
        type="file"
      />
      <CloudFilePickerSheet onClose={() => setCloudFilePickerOpen(false)} onSelect={sendCloudFileMessage} open={cloudFilePickerOpen} />
      {photoEditor && photoEditor.chatId === selectedChat?.id && photoEditor.scope === `${session?.user.space_id}:${session?.user.user_id}` ? (
        <PhotoEditorDrawer files={photoEditor.files} allowFlash={flashPermission && !photoEditor.identity && !photoEditor.scheduled} omitMetadataByDefault={Boolean(photoEditor.identity)}
          onSend={sendEditedPhoto} onClose={() => setPhotoEditor(null)}
          onComplete={() => {
            setPhotoEditor(null);
            if (photoEditor.scheduled) {
              configureSchedule([...photoEditor.scheduled.values(), ...photoEditor.others].map(file => mediaDraft(file)));
              return;
            }
            if (photoEditor.others.length) openUploadCandidate(photoEditor.others, "drop");
          }}/>
      ) : null}
      <input
        ref={fileInputRef}
        hidden
        multiple
        onChange={(event) => void handleMediaSelection(event, "file")}
        type="file"
      />
      <input
        ref={stickerInputRef}
        accept="image/jpeg,image/png,image/gif,image/webp"
        hidden
        onChange={(event) => {
          const file = event.currentTarget.files?.[0];
          if (file) void addStickerFromFile(file);
        }}
        type="file"
      />
      {imagePreview ? (
        <ChatImagePreview key={`${imagePreview.chatId}:${imagePreview.uris[0]}`} chatId={imagePreview.fromPinned ? undefined : imagePreview.chatId} dateMagic={chatDateMagic} initialIndex={imagePreview.index}
          originalIds={imagePreview.uris.map((uri, index) => imagePreview.messageIds[index] ?? uri)}
          images={imagePreview.mixedMedia ?? imagePreview.uris.map((uri, index) => {
            const message = selectedMessages.find((item) => item.id === imagePreview.messageIds[index]);
            const sourceMessage = imagePreview.fromPinned ? pinnedMessages.find(pin => pin.message.message_id === imagePreview.messageIds[index])?.message
              : imagePreview.chatId && message && canForwardMessage(message) ? forwardPreviewMessage(message) : undefined;
            return { uri, messageId: imagePreview.messageIds[index] ?? null, sourceMessage, metadata: imagePreview.metadata[index], posterUri: message?.payload?.thumbnail_uri,
              owner: message ? { user_id: message.userId ?? 0, name: message.name, avatar_uri: message.avatarUri, avatar_cache_key: message.avatarCacheKey } : undefined, createdAt: message?.createdAt };
          })}
          onJumpToMessage={(messageId) => { setImagePreview(null); revealMessageFromSearch(messageId); }}
          onForwardMessage={(message) => forwardPreviewMedia(message, () => setImagePreview(null))}
          onReplyMessage={canReplyToMedia && selectedChatId && imagePreview.chatId === selectedChatId
            ? (message) => replyToPreviewMedia(message, selectedChatId, imagePreview.fromPinned ? 'pinned' : 'chat') : undefined}
          onClose={() => setImagePreview(null)} />
      ) : null}
      {videoPreview ? (
        <MediaLightbox
          chatPreview
          dateMagic={chatDateMagic}
          key={videoPreview.uri}
          index={0}
          items={[{
            uri: videoPreview.uri,
            kind: "video",
            chatVideoMessageId: videoPreview.messageId,
            posterUri: videoPreviewMessage?.payload?.thumbnail_uri,
            owner: videoPreviewMessage ? { user_id: videoPreviewMessage.userId ?? 0, name: videoPreviewMessage.name, avatar_uri: videoPreviewMessage.avatarUri, avatar_cache_key: videoPreviewMessage.avatarCacheKey } : undefined,
            createdAt: videoPreviewMessage?.createdAt,
            width: videoPreview.metadata?.pixel_width,
            height: videoPreview.metadata?.pixel_height,
            detail: <MediaMetadataPanel kind="video" metadata={videoPreview.metadata} />,
            downloadLabel: formatImageFileSize(videoPreview.metadata?.file_size),
          }]}
          onClose={() => setVideoPreview(null)}
          onForward={pinnedVideoSource && !pinnedVideoSource.is_deleted
            ? () => forwardPreviewMedia(pinnedVideoSource, () => setVideoPreview(null)) : undefined}
          onReply={canReplyToMedia && selectedChatId && videoPreview.chatId === selectedChatId && videoReplySource && !videoReplySource.is_deleted
            ? () => replyToPreviewMedia(videoReplySource, selectedChatId, videoPreview.fromPinned ? 'pinned' : 'chat') : undefined}
          onJumpToMessage={videoPreview.messageId ? () => { const id = videoPreview.messageId; setVideoPreview(null); if (id) revealMessageFromSearch(id); } : undefined}
          onIndexChange={() => undefined}
        />
      ) : null}
      <NearbyLocationPicker
        open={locationPickerOpen}
        onClose={() => setLocationPickerOpen(false)}
        onSelect={(location, current) => void sendLocationMessage(location, current)}
        presentation={narrowComposerLayout ? "fullscreen-drawer" : "chat-modal"}
      />
      <TravelMapDrawer
        historyKey="user-travel-map"
        onRouteOpen={() => setTravelMapOpen(true)}
        open={travelMapOpen}
        otherUser={travelMapOtherUser}
        onClose={() => setTravelMapOpen(false)}
      />
      <TravelMapDrawer
        chatId={selectedChat?.id}
        chatTitle={selectedChat?.title}
        chatType={selectedChat?.type}
        historyKey="chat-travel-map"
        onStopSharing={revokeChatTravelMap}
        sharingBusy={travelMapSaving}
        onRouteOpen={() => setChatTravelMapOpen(true)}
        open={chatTravelMapOpen}
        onClose={() => setChatTravelMapOpen(false)}
      />
      <TravelMapDrawer
        focusLocation={locationMessagePreview?.location}
        focusOwner={locationMessagePreview?.owner}
        historyKey="shared-location"
        open={Boolean(locationMessagePreview)}
        onClose={() => setLocationMessagePreview(null)}
      />
      <ConfirmDialog
        open={chatTravelMapGrantConfirmOpen}
        title={t("travelMap.chatGrantTitle")}
        description={selectedChat?.type === "group" ? t("travelMap.chatGrantGroupHint") : t("travelMap.chatGrantDirectHint")}
        confirmLabel={t("travelMap.authorize")}
        busy={travelMapSaving}
        onClose={() => setChatTravelMapGrantConfirmOpen(false)}
        onConfirm={() => void grantChatTravelMap()}
      />
      <BottomSheet
        open={Boolean(travelMapMenu)}
        title={t("travelMap.accessMenuTitle")}
        description={t("travelMap.accessMenuHint")}
        onClose={() => setTravelMapMenu(null)}
      >
        <div className="travel-map-access-actions">
          <div className="travel-map-access-person">
            <UserAvatar className="mini-avatar" name={travelMapMenu?.user.name ?? ""} uri={travelMapMenu?.user.avatar_uri} />
            <span>
              <strong>{travelMapMenu?.user.name}</strong>
              <small>{travelMapMenu?.access.can_view_theirs ? t("travelMap.messageReady") : t("travelMap.waitingForReply")}</small>
            </span>
          </div>
          <button className="button" disabled={!travelMapMenu?.access.can_view_theirs} onClick={openSharedTravelMap} type="button">
            <ComposerSvgIcon kind="map" />
            {t("travelMap.openMap")}
          </button>
          {travelMapMenu?.access.they_can_view_mine ? (
            <button className="ghost-button danger-text-button" onClick={() => setTravelMapRevokeConfirmOpen(true)} type="button">
              {t("travelMap.stopSharing")}
            </button>
          ) : null}
        </div>
      </BottomSheet>
      <ConfirmDialog
        open={travelMapRevokeConfirmOpen}
        title={t("travelMap.stopSharingTitle")}
        description={t("travelMap.stopSharingHint")}
        confirmLabel={t("travelMap.stopSharing")}
        busy={travelMapSaving}
        danger
        onClose={() => setTravelMapRevokeConfirmOpen(false)}
        onConfirm={() => void revokeTravelMapAccess()}
      />
      {messageMenu && !messageMenu.confirmDelete && typeof document !== "undefined" ? createPortal((
        <div className="message-context-layer" onClick={event => { if (event.target === event.currentTarget) closeMessageMenu(); }}
          onPointerDownCapture={event => {
            menuPointerStartedHere.current = !(event.target as Element).closest(".message-selection-handle");
          }}
          onClickCapture={event => {
            // Some touch browsers retarget the opening press's click to the
            // newly mounted backdrop or even a menu button under the finger.
            if (event.detail && !menuPointerStartedHere.current) {
              event.preventDefault();
              event.stopPropagation();
            }
          }}
          onContextMenu={event => event.preventDefault()} role="presentation">
          {messageMenu.selection && <MessageTextSelection key={messageMenu.selection.revision} root={messageMenu.selection.root}
            onDismiss={closeMessageMenu} onChange={(text, offset, dragging, first, last) => {
              const above = first.top > 116 || first.top > window.innerHeight - last.bottom;
              const line = above ? first : last;
              setMessageMenu(menu => menu?.selection ? {
                ...menu, expanded: false, anchorX: (line.left + line.right) / 2,
                anchorY: above ? first.top - 30 : last.bottom + 30, placement: above ? "top" : "bottom",
                selection: { ...menu.selection, text, offset, dragging, adjusted: true },
              } : menu);
            }} />}
          <div
            ref={messageMenuRef}
            className={`message-context-menu ${messageMenu.placement === "bottom" ? "below" : "above"}${messageMenu.selection?.dragging ? " is-adjusting" : ""}`}
            onClick={(event) => event.stopPropagation()}
            style={{
              left: messageMenu.anchorX,
              top: messageMenu.anchorY,
            }}
          >
            {!messageMenu.selection?.adjusted && <MessageLockAttribution users={pinnedMessages.find(pin => pin.message.message_id === messageMenu.message.id)?.pinned_by_users ?? []}/>}
            {(() => {
              const sourceId=messageMenu.message.id;
              const favorite=favoritesEnabled&&baseCacheScope&&!submissionMode&&typeof sourceId==='number'&&
                !['flash_image','system','voice_call','official_notice'].includes(messageMenu.message.kind)?
                <button key="save-ref" className="message-context-button" type="button" onClick={()=>{
                  const part=messageMenu.selection;
                  setMessageMenu(null);
                  void api.favorite(baseCacheScope,'chat',sourceId,part?.adjusted?{excerpt:{start:part.offset,length:Array.from(part.text).length}}:{whole:true})
                    .then(()=>showToast(t('lib.saved'))).catch(()=>showToast(t('lib.error'),'error'));
                }}><span className="material-symbols-outlined" aria-hidden="true">bookmark_add</span>{t('lib.save')}</button>:null;
              if (messageMenu.selection?.adjusted) return (
                <div className="message-context-actions is-text-only">
                  {favorite}
                  <button className="message-context-button" type="button" onClick={() => void copyMessageText()}>
                    <span className="material-symbols-outlined" aria-hidden="true">content_copy</span>
                    {t("common.copy")}
                  </button>
                  <button className="message-context-button" type="button" onClick={selectAllMessageText}
                    disabled={messageMenu.selection.text === messageMenu.selection.root.textContent}>
                    <span className="material-symbols-outlined" aria-hidden="true">select_all</span>
                    {t("message.selectAllText")}
                  </button>
                  {canForwardMessage(messageMenu.message) && <button className="message-context-button" type="button"
                    disabled={!messageMenu.selection.text.trim()}
                    onClick={() => {
                      const part = messageMenu.selection;
                      if (part) openSingleMessageForwardPicker(messageMenu.message, undefined, { text: part.text, offset: part.offset });
                    }}>
                    <span className="material-symbols-outlined" aria-hidden="true">forward</span>
                    {t("message.forward")}
                  </button>}
                  <button className="message-context-button" type="button" disabled={!messageMenu.selection.text.trim()}
                    onClick={() => startReply(messageMenu.message, messageMenu.origin, messageMenu.selection)}>
                    <span className="material-symbols-outlined" aria-hidden="true">reply</span>
                    {t("message.reply")}
                  </button>
                </div>
              );
              const primaryActions: ReactNode[] = [];
              const secondaryActions: ReactNode[] = [];
              if(favorite)secondaryActions.push(favorite);
              const hasLinkCard = messageMenu.message.kind === "text" && Boolean(
                extractFirstMessageUrl(messageMenu.message.payload?.text ?? messageMenu.message.text)
                || messageMenu.message.payload?.link_preview?.url
              );
              const isPinnedByCurrentUser = pinnedMessages.some((pin) =>
                pin.message.message_id === messageMenu.message.id
                && (selectedChat?.type === "group" && selectedChat.isOwner
                  || pin.pinned_by_users.some((user) => user.user_id === currentUserId))
              );

              if (messageMenu.origin === "pinned" && typeof messageMenu.message.id === "number") {
                primaryActions.push(
                  <button key="jump" className="message-context-button" onClick={() => revealPinnedMessage(messageMenu.message.id as number)} type="button">
                    <span className="material-symbols-outlined" aria-hidden="true">my_location</span>
                    {t("pin.jump")}
                  </button>
                );
              }
              if (messageMenu.message.kind === "sticker" && !ownsStickerMessage(messageMenu.message)) {
                primaryActions.push(
                  <button key="collect-sticker" className="message-context-button" disabled={stickerSaving} onClick={() => void collectStickerMessage()} type="button">
                    <span className="material-symbols-outlined" aria-hidden="true">add_reaction</span>
                    {t("sticker.addShort")}
                  </button>
                );
              }
              primaryActions.push(
                <button key="reply" className="message-context-button" onClick={() => startReply(messageMenu.message)} type="button">
                  <span className="material-symbols-outlined" aria-hidden="true">reply</span>
                  {t("message.reply")}
                </button>
              );
              if (canForwardMessage(messageMenu.message)) {
                primaryActions.push(
                  <button key="forward" className="message-context-button" onClick={() => openSingleMessageForwardPicker(messageMenu.message)} type="button">
                    <span className="material-symbols-outlined" aria-hidden="true">forward</span>
                    {t("message.forward")}
                  </button>
                );
              }
              if (messageMenu.message.kind === "text") {
                primaryActions.push(
                  <button key="copy" className="message-context-button" onClick={() => void copyMessageText()} type="button">
                    <span className="material-symbols-outlined" aria-hidden="true">content_copy</span>
                    {t(hasLinkCard ? "message.copyText" : "common.copy")}
                  </button>
                );
                if (hasLinkCard) primaryActions.push(
                  <button key="copy-link" className="message-context-button" onClick={() => void copyMessageText(true)} type="button">
                    <span className="material-symbols-outlined" aria-hidden="true">link</span>
                    {t("common.copyLink")}
                  </button>
                );
              }
              if (["image", "video", "file"].includes(messageMenu.message.kind) || (messageMenu.message.kind === "audio" && canDownloadAudio)) {
                primaryActions.push(
                  <button
                    key="download"
                    className="message-context-button"
                    onClick={() => {
                      if (messageMenu.message.kind === "audio") void discoverFeature("capability.audio_download");
                      void downloadMessageAttachment();
                    }}
                    type="button"
                  >
                    <span className="material-symbols-outlined" aria-hidden="true">download</span>
                    {t("common.download")}
                    {messageMenu.message.kind === "audio" ? <FeatureDiscoveryMarker rewardId="capability.audio_download" /> : null}
                  </button>
                );
              }
              if (messageMenu.message.kind === "image" && typeof messageMenu.message.id === "number") {
                primaryActions.push(
                  <button key="collect-image" className="message-context-button" onClick={() => void collectImageAsSticker()} type="button">
                    <span className="material-symbols-outlined" aria-hidden="true">add_reaction</span>
                    {t("sticker.addShort")}
                  </button>
                );
              }

              if (selectedChat?.purpose !== "submission") secondaryActions.push(
                <button key="multi-select" className="message-context-button" onClick={() => startMessageSelection(messageMenu.message)} type="button">
                  <span className="material-symbols-outlined" aria-hidden="true">checklist</span>
                  {t("message.multiSelect")}
                </button>
              );
              if (isWithinRecallWindow(messageMenu.message)) {
                const locked = pinnedMessages.some((pin) => pin.message.message_id === messageMenu.message.id);
                secondaryActions.push(
                  <button key="recall" className="message-context-button recall" disabled={locked || messageDeleteState === "deleting"} onClick={() => void deleteMessage("everyone")} type="button">
                    <span className="material-symbols-outlined" aria-hidden="true">undo</span>
                    {t(locked ? "message.cannotRecall" : "message.recallForEveryone")}
                  </button>
                );
              }
              if (messageMenu.message.kind !== "sticker" && typeof messageMenu.message.id === "number" && canManagePinnedMessages) {
                secondaryActions.push(
                  <button key="pin" className="message-context-button" disabled={pinSavingMessageId === messageMenu.message.id} onClick={() => void togglePinnedMessage(messageMenu.message)} type="button">
                    <ComposerSvgIcon className="message-context-action-icon" kind={isPinnedByCurrentUser ? "pin-off" : "pin"} />
                    {isPinnedByCurrentUser ? t("pin.remove") : t("pin.label")}
                  </button>
                );
              }
              if (selectedChat?.purpose !== "submission" && (typeof messageMenu.message.id === "number" || (messageMenu.message.from === "self" && messageMenu.message.kind === "image"))) {
                secondaryActions.push(
                  <button
                    key="delete"
                    className="message-context-button danger"
                    onClick={() => setMessageMenu((current) => (current ? { ...current, confirmDelete: true } : current))}
                    type="button"
                  >
                    <span className="material-symbols-outlined" aria-hidden="true">delete</span>
                    {t("common.delete")}
                  </button>
                );
              }

              const allActions = [...primaryActions, ...secondaryActions];
              primaryActions.splice(0, primaryActions.length);
              secondaryActions.splice(0, secondaryActions.length);
              if (allActions.length <= 5) {
                primaryActions.push(...allActions);
              } else {
                primaryActions.push(...allActions.slice(0, 4));
                secondaryActions.push(...allActions.slice(4));
              }
              const primaryActionCount = primaryActions.length + (secondaryActions.length ? 1 : 0);
              const actionWidth = 66;
              const actionGap = 4;
              const primaryActionWidth = primaryActionCount * actionWidth + Math.max(0, primaryActionCount - 1) * actionGap;
              const secondaryActionCount = Math.min(5, secondaryActions.length);
              const secondaryActionWidth = secondaryActionCount * actionWidth + Math.max(0, secondaryActionCount - 1) * actionGap;

              return (
                <div className="message-context-sections">
                  <div
                    className="message-context-actions is-primary"
                    style={{
                      gridTemplateColumns: `repeat(${primaryActionCount}, minmax(0, 1fr))`,
                      width: `min(${primaryActionWidth}px, calc(100vw - 42px))`,
                    }}
                  >
                    {primaryActions}
                    {secondaryActions.length ? (
                      <button
                        aria-expanded={messageMenu.expanded}
                        className={`message-context-button is-more${messageMenu.expanded ? " is-open" : ""}`}
                        onClick={() => setMessageMenu((current) => (current ? { ...current, expanded: !current.expanded } : current))}
                        type="button"
                      >
                        <span className="material-symbols-outlined" aria-hidden="true">more_horiz</span>
                        {messageMenu.expanded ? t("common.collapse") : t("common.more")}
                      </button>
                    ) : null}
                  </div>
                  {secondaryActions.length ? (
                    <div className={`message-context-more${messageMenu.expanded ? " is-open" : ""}`} aria-hidden={!messageMenu.expanded}>
                      <div>
                        <div
                          className="message-context-actions is-secondary"
                          style={{
                            gridTemplateColumns: `repeat(${secondaryActionCount}, minmax(0, 1fr))`,
                            width: `min(${secondaryActionWidth}px, calc(100vw - 42px))`,
                          }}
                        >
                          {secondaryActions}
                        </div>
                      </div>
                    </div>
                  ) : null}
                </div>
              );
            })()}
          </div>
        </div>
      ), document.body) : null}
      <ConfirmDialog
        open={Boolean(messageMenu?.confirmDelete)}
        title={t("message.deleteConfirmTitle")}
        description={t("message.deleteConfirmHint")}
        confirmLabel={t("common.delete")}
        busy={messageDeleteState === "deleting"}
        danger
        onClose={() => setMessageMenu((current) => (current ? { ...current, confirmDelete: false } : current))}
        onConfirm={() => void deleteMessage("me")}
      />
      <AsyncErrorDialog message={pageError ?? ""} onClose={() => setPageError(null)} open={Boolean(pageError)} />
    </AppChrome>
    </ThreadVoicePlaybackContext.Provider>
  );
}

export interface ChatsPagePreviewConfig {
  avatarName: string;
  avatarUri?: string;
  bubbleStyle: ChatBubbleStyle;
  recordShop?: ChatMessage["recordShop"];
  backgroundTheme?: ChatBackgroundTheme;
  backgroundUri?: string;
  weather?: WeatherCondition | null;
  weatherCity?: string;
  dialogue?: Array<{
    from: "self" | "other";
    text: string;
    replyTo?: QuotedMessageDTO;
    kind?: "text" | "location";
    latitude?: number;
    longitude?: number;
  }>;
  demo?: {
    kind: ChatPreviewDemoKind;
  };
  selfOnly?: boolean;
}

export type ChatPreviewDemoKind = "all" | "text" | "image" | "video" | "gallery" | "audio" | "file" | "location" | "statement" | "forward_bundle" | "submission_invite" | "activity" | "link" | "voice_call";

const CHAT_PREVIEW_IMAGE = chatPreviewMediaImage;

function previewMessage(kind: MessageKind | "link", from: "self" | "other", index: number, config: ChatsPagePreviewConfig): ChatMessage {
  const now = 1785686400 + index;
  const base: ChatMessage = {
    id: `preview-${from}-${kind}-${index}`,
    clientId: `preview-${from}-${kind}-${index}`,
    userId: from === "self" ? 1 : 2,
    from,
    type: MESSAGE_TYPE_TEXT,
    kind: kind === "link" ? "text" : kind,
    name: from === "self" ? i18n.t("common.me") : config.avatarName,
    avatarUri: from === "other" ? config.avatarUri : undefined,
    chatBubbleStyle: config.bubbleStyle,
    time: "11:38",
    createdAt: now,
    text: from === "self" ? i18n.t("menu.bubblePreviewSelf") : i18n.t("menu.bubblePreviewOther"),
    status: index === 15 ? "pending" : "sent",
  };
  if (kind === 'voice_call') return {...base,type:14,status:'sent',text:i18n.t('voice.title'),payload:{kind,call_id:`preview-call-${index}`,chat_id:0,state:'ended',reason:'completed',duration_seconds:[8,45,85][index%3],caller_id:from==='self'?1:2,callee_id:from==='self'?2:1,max_seconds:200,connected_at:null,deadline_at:null}};
  if (kind === "image") return { ...base, type: MESSAGE_TYPE_IMAGE, payload: { kind, uri: CHAT_PREVIEW_IMAGE, thumbnail_uri: CHAT_PREVIEW_IMAGE, image_metadata: { status: 1, pixel_width: 640, pixel_height: 420 } } };
  if (kind === "video") return { ...base, type: MESSAGE_TYPE_VIDEO, payload: { kind, uri: "preview://video", thumbnail_uri: CHAT_PREVIEW_IMAGE, duration_seconds: 28, video_metadata: { status: 1, duration_seconds: 28, pixel_width: 640, pixel_height: 420 } } };
  if (kind === "audio") {
    const previewDurations = [3, 20, 60];
    return { ...base, type: MESSAGE_TYPE_AUDIO, payload: { kind, uri: "data:audio/wav;base64,UklGRgQAAABXQVZF", duration_seconds: previewDurations[index % previewDurations.length] } };
  }
  if (kind === "file") return { ...base, type: MESSAGE_TYPE_FILE, payload: { kind, uri: "data:text/plain,preview", file_name: i18n.t("menu.bubblePreviewFile"), file_size: 2516582 } };
  if (kind === "location") return { ...base, type: MESSAGE_TYPE_LOCATION, payload: { kind, latitude: 24.4798, longitude: 118.0894, address: i18n.t("menu.bubblePreviewLocation") } };
  if (kind === "statement") return { ...base, type: MESSAGE_TYPE_STATEMENT, payload: { kind, statement_id: 1, statement: { statement_id: 1, user: { user_id: 2, name: config.avatarName, avatar_uri: config.avatarUri }, text: i18n.t("menu.bubblePreviewStatement"), visibility: "public", media: [{ media_id: 1, kind: "image", uri: CHAT_PREVIEW_IMAGE, thumbnail_uri: CHAT_PREVIEW_IMAGE }], comment_count: 8, like_count: 26, liked: false, can_delete: false, created_at: now } } };
  if (kind === "forward_bundle") return {
    ...base,
    type: MESSAGE_TYPE_FORWARD_BUNDLE,
    payload: {
      kind,
      item_count: 6,
      summary: i18n.t("menu.previewForwardSummary"),
      items: [{ position: 0, type: MESSAGE_TYPE_TEXT, author: { user_id: 2, name: config.avatarName, avatar_uri: config.avatarUri }, content: i18n.t("menu.bubblePreviewOther"), payload: { kind: "text", text: i18n.t("menu.bubblePreviewOther") }, sent_at: now }],
    },
  };
  if (kind === "submission_invite") {
    const self = { user_id: 1, name: i18n.t("common.me") };
    const other = { user_id: 2, name: config.avatarName, avatar_uri: config.avatarUri };
    return {
      ...base,
      type: MESSAGE_TYPE_SUBMISSION_INVITE,
      payload: {
        kind,
        invitation: {
          invite_id: index + 1,
          chat_id: 1,
          role: "author",
          status: "pending",
          inviter: from === "self" ? self : other,
          invitee: from === "self" ? other : self,
          created_at: now,
          expires_at: now + 7 * 86400,
          accepted_at: null,
          can_accept: from === "other",
          submission: {
            title: i18n.t("menu.previewSubmissionTitle"),
            status: "draft",
            authors: [self],
            reviewers: [other],
          },
        },
      },
    };
  }
  if (kind === "activity") return {
    ...base,
    type: MESSAGE_TYPE_ACTIVITY,
    payload: {
      kind,
      activity_key: "baxian-juli-2026",
      title: i18n.t("menu.previewActivityTitle"),
      activity: {
        key: "baxian-juli-2026",
        title: i18n.t("menu.previewActivityTitle"),
        title_en: "Eight Immortals Rally",
        summary: "",
        summary_en: "",
        starts_at: now - 86400,
        ends_at: now + 86400,
        active: true,
        theme: "baxian",
      },
    },
  };
  if (kind === "link") {
    return {
      ...base,
      kind: "text",
      payload: {
        kind: "text",
        text: PUBLIC_ORIGIN,
        link_preview: {
          status: "ready",
          url: PUBLIC_ORIGIN,
          site_name: "FRIENDEN",
          title: i18n.t("menu.bubblePreviewLink"),
          description: i18n.t("menu.bubblePreviewLinkHint"),
          image_url: CHAT_PREVIEW_IMAGE,
        },
      },
    };
  }
  return base;
}

const CHAT_PREVIEW_MIXED_KINDS: Array<Exclude<ChatPreviewDemoKind, "all">> = ["text", "audio", "voice_call", "submission_invite", "image", "location", "link", "activity", "forward_bundle"];

function previewMessagesForDemo(
  kind: ChatPreviewDemoKind,
  from: "self" | "other",
  startIndex: number,
  count: number,
  config: ChatsPagePreviewConfig,
  mixedOffset = 0,
) {
  const messages: ChatMessage[] = [];
  let index = startIndex;
  for (let offset = 0; offset < count; offset += 1) {
    const currentKind = kind === "all"
      ? CHAT_PREVIEW_MIXED_KINDS[(mixedOffset + offset) % CHAT_PREVIEW_MIXED_KINDS.length]
      : kind;
    const message = previewMessage(currentKind === "gallery" ? "image" : currentKind, from, index, config);
    if (config.recordShop) {
      const decoration = config.recordShop;
      message.recordShop = offset === 0 && !isRecordShopReferenceArtist(decoration.artist)
        ? { ...decoration, album: undefined }
        : decoration;
    }
    if (currentKind === "text" && count > 1) {
      const text = i18n.t(`menu.previewMergedText${Math.min(offset + 1, 3)}` as TranslationKey);
      messages.push({ ...message, text, payload: { kind: "text", text } });
    } else {
      messages.push(message);
    }
    index += 1;
  }
  return messages;
}

function previewDemoGroups(config: ChatsPagePreviewConfig, t: ReturnType<typeof useI18n>["t"]): MessageGroup[] {
  const demo = config.demo;
  if (!demo) return [];
  const sequence: Array<{ count: number; from: "self" | "other"; mixedOffset: number }> = [
    { from: "other", count: 3, mixedOffset: 0 },
    { from: "self", count: 3, mixedOffset: 3 },
    { from: "other", count: 1, mixedOffset: 6 },
    { from: "self", count: 1, mixedOffset: 7 },
  ];
  return sequence.map(({ count, from, mixedOffset }, index) => ({
    key: `preview-demo-${demo.kind}-${from}-${index}`,
    from,
    name: from === "self" ? t("common.me") : config.avatarName,
    avatarUri: from === "other" ? config.avatarUri : undefined,
    messages: previewMessagesForDemo(demo.kind, from, index * 100, count, config, mixedOffset),
  }));
}

function PreviewChatConversation({ config }: { config: ChatsPagePreviewConfig }) {
  const { t } = useI18n();
  if (config.selfOnly || config.dialogue?.length) {
    const demoGroups = previewDemoGroups(config, t);
    const dialogue = config.dialogue?.length ? config.dialogue : [{ from: "self" as const, text: t("menu.bubblePreviewSelf") }];
    const groups = demoGroups.length ? demoGroups : dialogue.reduce<MessageGroup[]>((result, item, index) => {
      const kind = item.kind ?? "text";
      const preview = { ...previewMessage(kind, item.from, index + 1, config), replyTo: item.replyTo };
      const message: ChatMessage = kind === "location"
        ? { ...preview, payload: { ...preview.payload, kind: "location", latitude: item.latitude ?? 24.4798, longitude: item.longitude ?? 118.0894, address: item.text } }
        : { ...preview, text: item.text };
      const previous = result[result.length - 1];
      if (previous?.from === item.from) {
        previous.messages.push(message);
        return result;
      }
      result.push({
        key: `preview-dialogue-${index}`,
        from: item.from,
        name: item.from === "self" ? t("common.me") : config.avatarName,
        avatarUri: item.from === "other" ? config.avatarUri : undefined,
        messages: [message],
      });
      return result;
    }, []);
    const noop = () => undefined;
    const previewBackgroundStyle = config.backgroundTheme === "custom" && config.backgroundUri
      ? ({ "--chat-background-image": `url("${config.backgroundUri.replace(/\"/g, "%22")}")` } as CSSProperties)
      : undefined;
    const darkWallpaper = config.backgroundTheme && (DARK_CHAT_BACKGROUND_THEMES.has(config.backgroundTheme)
      || (isWeatherBackgroundStyle(config.backgroundTheme) && config.weather?.daylight === false));
    return (
      <section
        aria-label={t("menu.chatBubble")}
        className={`chat-conversation-panel chat-conversation-preview${groups.length === 1 ? " is-single-message" : ""}`}
        onClickCapture={(event) => {
          if ((event.target as HTMLElement).closest(".message-audio-transcribe, .record-shop-message-cover")) return;
          event.preventDefault();
          event.stopPropagation();
        }}
        onContextMenu={(event) => event.preventDefault()}
      >
        <div className={`chat-detail-scene is-preview-scene chat-background-${config.backgroundTheme ?? "default"}${darkWallpaper ? " is-dark-wallpaper" : ""}`} style={previewBackgroundStyle}>
          <FriendenLivingWallpaper theme={config.backgroundTheme} weather={config.weather} weatherCity={config.weatherCity} />
          <div className="message-scroll">
            {groups.map((group) => <MessageGroupBlock
              enteringMessageIds={group.messages.filter((message, index) => referenceBubbleArtist(message)
                && referenceBubbleArtist(group.messages[index - 1])).map(message => message.clientId)}
              group={group} key={group.key} onOpenActions={noop} onOpenImage={noop} onOpenVideo={noop} onRetry={noop}
              onToggleGroupSelection={noop} onToggleSelection={noop} selectedClientIds={[]} selectionMode={false} showAuthor={false} />)}
          </div>
        </div>
      </section>
    );
  }
  const kinds: MessageKind[] = ["text", "image", "audio", "video", "file", "location", "statement", "text"];
  const groups = kinds.flatMap((kind, kindIndex) => (["other", "self"] as const).map((from, sideIndex): MessageGroup => {
    const index = kindIndex * 2 + sideIndex;
    return {
      key: `preview-group-${index}`,
      from,
      name: from === "self" ? t("common.me") : config.avatarName,
      avatarUri: from === "other" ? config.avatarUri : undefined,
      dividerLabel: index === 0 ? t("menu.bubblePreviewToday") : undefined,
      messages: [previewMessage(kind, from, index, config)],
    };
  }));
  const noop = () => undefined;

  return (
    <section
      aria-label={t("menu.chatBubble")}
      className="chat-conversation-panel chat-conversation-preview"
      onClickCapture={(event) => {
        if ((event.target as HTMLElement).closest(".message-audio-transcribe")) return;
        if ((event.target as HTMLElement).closest(".message-scroll")) event.preventDefault();
      }}
      onContextMenu={(event) => event.preventDefault()}
    >
      <div className="chat-detail-scene is-preview-scene chat-background-default">
        <div className="message-scroll">
          {groups.map((group, index) => (
            <MessageGroupBlock
              enteringMessageIds={index === 0 ? [group.messages[0].clientId] : []}
              group={group}
              key={group.key}
              onOpenActions={noop}
              onOpenImage={noop}
              onOpenVideo={noop}
              onRetry={noop}
              onToggleGroupSelection={noop}
              onToggleSelection={noop}
              selectedClientIds={[]}
              selectionMode={false}
              showAuthor={false}
            />
          ))}
        </div>
      </div>
    </section>
  );
}

export function ChatPreview({
  auditPreview = false,
  backgroundTheme = "default",
  backgroundUri,
  weather,
  dateMagic,
  bare = false,
  className = "",
  firstPersonUserId,
  initialScrollToEnd = false,
  wheelScrollMode = "internal",
  messages,
  onMessageAction,
  onReplyMedia,
  onOpenImage,
  onOpenVideo,
  showAuthors = true,
  showDividers = true,
  showSelfAuthors = false,
  separateMessages = false,
  messageTitle,
}: {
  auditPreview?: boolean;
  backgroundTheme?: ChatBackgroundTheme;
  backgroundUri?: string | null;
  weather?: WeatherCondition | null;
  dateMagic?: ChatDateMagicWindow | null;
  bare?: boolean;
  className?: string;
  firstPersonUserId?: number | null;
  initialScrollToEnd?: boolean;
  wheelScrollMode?: "internal" | "parent";
  messages: ChatMessageDTO[];
  onMessageAction?: (message: ChatMessageDTO, element: HTMLElement, pointerX?: number) => void;
  onReplyMedia?: (message: ChatMessage) => void;
  onOpenImage?: (uris: string[], index: number, metadata?: Array<ImageMetadataDTO | null>, messageIds?: Array<number | null>) => void;
  onOpenVideo?: (uri: string, metadata: VideoMetadataDTO | null, messageId: number | null) => void;
  showAuthors?: boolean;
  showDividers?: boolean;
  showSelfAuthors?: boolean;
  separateMessages?: boolean;
  messageTitle?: (message: ChatMessageDTO) => string | undefined;
}) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const dtoById = useMemo(() => new Map(messages.map((message) => [message.message_id, message])), [messages]);
  const mappedMessages = useMemo(
    () => sortMessages(messages.map((message) => mapChatMessage(message, firstPersonUserId ?? -1))),
    [firstPersonUserId, messages],
  );
  const firstPersonAuthor = useMemo(
    () => firstPersonUserId == null
      ? null
      : messages.find((message) => message.user.user_id === firstPersonUserId)?.user ?? null,
    [firstPersonUserId, messages],
  );
  const groups = useMemo(() => {
    const nextGroups = buildMessageGroups(mappedMessages, separateMessages, dateMagic);
    return showDividers ? nextGroups : nextGroups.map((group) => ({ ...group, dividerLabel: undefined }));
  }, [mappedMessages, separateMessages, showDividers, dateMagic]);
  const noop = () => undefined;
  const backgroundStyle = backgroundTheme === "custom" && backgroundUri
    ? ({ "--chat-background-image": `url("${backgroundUri.replace(/"/g, "%22")}")` } as CSSProperties)
    : undefined;
  const openMessageAction = (message: ChatMessage, element: HTMLElement, pointerX?: number) => {
    if (typeof message.id !== "number") return;
    const source = dtoById.get(message.id);
    if (source) onMessageAction?.(source, element, pointerX);
  };

  useLayoutEffect(() => {
    if (!initialScrollToEnd) return;
    const scroll = scrollRef.current;
    if (!scroll) return;
    const moveToEnd = () => {
      scroll.scrollTop = scroll.scrollHeight;
    };
    moveToEnd();
    const firstFrame = window.requestAnimationFrame(() => {
      moveToEnd();
      window.requestAnimationFrame(moveToEnd);
    });
    return () => window.cancelAnimationFrame(firstFrame);
  }, [initialScrollToEnd, messages.length]);

  const messageList = (
    <div
      className={`message-scroll${bare && className ? ` ${className}` : ""}`}
      onWheelCapture={wheelScrollMode === "parent" ? (event) => {
        if (!window.matchMedia("(pointer: fine)").matches || Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
        event.preventDefault();
        event.stopPropagation();
        let parent = event.currentTarget.parentElement;
        while (parent) {
          const overflowY = window.getComputedStyle(parent).overflowY;
          if (/(auto|scroll)/.test(overflowY) && parent.scrollHeight > parent.clientHeight + 1) {
            parent.scrollTop += event.deltaY;
            return;
          }
          parent = parent.parentElement;
        }
        window.scrollBy({ top: event.deltaY });
      } : undefined}
      ref={scrollRef}
    >
      {groups.map((group) => (
        <MessageGroupBlock
          auditPreview={auditPreview}
          enteringMessageIds={[]}
          group={group}
          key={group.key}
          onOpenActions={onMessageAction ? openMessageAction : noop}
          onReplyMedia={onReplyMedia}
          onOpenImage={onOpenImage ?? noop}
          onOpenVideo={onOpenVideo ?? noop}
          onRetry={noop}
          onToggleGroupSelection={noop}
          onToggleSelection={noop}
          selectedClientIds={[]}
          selectionMode={false}
          showAuthor={showAuthors && group.from === "other"}
          showSelfAuthor={showSelfAuthors}
          showSelfAvatar
          selfAvatarFrame={firstPersonAuthor?.avatar_frame_style}
          selfAvatarName={firstPersonAuthor?.name}
          selfAvatarUri={firstPersonAuthor?.avatar_uri}
          selfIsPermanentVip={firstPersonAuthor?.is_permanent_vip}
          messageTitle={messageTitle ? (message) => {
            if (typeof message.id !== "number") return undefined;
            const source = dtoById.get(message.id);
            return source ? messageTitle(source) : undefined;
          } : undefined}
        />
      ))}
    </div>
  );

  if (bare) return <ThreadVoicePlaybackBoundary>{messageList}</ThreadVoicePlaybackBoundary>;

  return (
    <ThreadVoicePlaybackBoundary>
    <section
      className={`chat-conversation-panel chat-conversation-preview chat-preview-shared ${className}`.trim()}
    >
      <div className={`chat-detail-scene is-preview-scene chat-background-${backgroundTheme}${DARK_CHAT_BACKGROUND_THEMES.has(backgroundTheme) ? " is-dark-wallpaper" : ""}`} style={backgroundStyle}>
        <FriendenLivingWallpaper theme={backgroundTheme} weather={weather} />
        {messageList}
      </div>
    </section>
    </ThreadVoicePlaybackBoundary>
  );
}

export default function ChatsPage({ preview, purpose, embeddedChat }: { preview?: ChatsPagePreviewConfig; purpose?: "normal" | "submission"; embeddedChat?: {id:number;onClose:()=>void;onProjectDetails?:()=>void} }) {
  const { session } = useAuth();
  if (preview) return <ThreadVoicePlaybackBoundary><PreviewChatConversation config={preview} /></ThreadVoicePlaybackBoundary>;
  const scope = session ? buildChatCacheScope(session.user.space_id, session.user.user_id) : null;
  const livePage = <LiveChatsPage key={scope} purpose={purpose} embeddedChat={embeddedChat} />;
  return embeddedChat ? <div className="research-embedded-chat">{livePage}</div> : livePage;
}
