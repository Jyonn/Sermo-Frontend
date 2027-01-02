import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type ChangeEvent } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { canonicalMenuPath, selectMenuPanel } from "../lib/menuDrawers";
import QRCode from "qrcode";
import { downloadFriendInviteImage } from "../lib/friendInviteImage";
import { BindingSpine, type BindingSpineStep } from "../components/BindingSpine";
import {BirthdayProfileRow} from '../components/BirthdayControls';
import {ProfileChangeNotice} from '../components/ProfileChangeNotice';
import {ActivityDirectory} from '../components/ActivityDirectory';
import { DrawerTabs } from "../components/DrawerTabs";
import { notificationCategoriesForSpace, notificationTopicLabels, type NotificationTopic } from '../lib/notificationCategories';
import { SignatureSettings } from '../components/SignatureSettings';
import {FavoritesButton} from "../components/FriendLibrary";
import "./MenuSections.css";
import { ContactChannelIcon } from "../components/ContactChannelIcon";
import { VerificationCodeInput } from "../components/VerificationCodeInput";
import { AppChrome } from "../components/AppChrome";
import { AvatarPresetDialog } from "../components/AvatarPresetDialog";
import { AvatarCropDialog } from "../components/AvatarCropDialog";
import { AsyncErrorDialog } from "../components/AsyncErrorDialog";
import { BottomSheet } from "../components/BottomSheet";
import { AccountSwitchSheet } from "../components/AccountSwitchSheet";
import { ChatQuickActionSettings } from "../components/ChatQuickActionSettings";
import { PasswordChangeForm } from "../components/PasswordChangeForm";
import { ContentLoader, QuietState } from "../components/BoundaryState";
import { ConfirmDialog } from "../components/ConfirmDialog";
import {UpdateAvailableDot} from '../components/UpdateAvailableDot';
import { CloudResourceDrawer } from "../components/CloudResourceDrawer";
import { MyProfileCardDrawer } from "../components/MyProfileCardDrawer";
import { ChronellePluginDialog } from "../components/ChronellePluginDialog";
import { ChronelleFriendExceptions } from "../components/ChronelleFriendSharing";
import { ExternalAppAction, ExternalAppActions, ExternalAppIdentity, type AppConnectionState } from "../components/ExternalAppPanel";
import { OverlayIconButton } from "../components/OverlayIconButton";
import { ChatWeatherOptions, chatWeatherSample, type ChatWeatherSample } from "../components/ChatWeatherOptions";
import { PockloDrawer } from "../components/PockloDrawer";
import {DropDrawer} from '../components/DropDrawer';
import {DROP_ICON} from '../lib/dropPicker';
import { StillfolioDrawer } from "../components/StillfolioDrawer";
import { useExternalPickerReturn } from "../lib/externalPickerReturn";
import { chronelleOrigin } from "../lib/chronelleOrigin";
import { GestureSetupPanel } from "../components/GestureLock";
import { GrowthLevelBadge } from "../components/GrowthLevelBadge";
import { GrowthAtlas } from "../components/GrowthAtlas";
import { GrowthSummary } from "../components/GrowthSummary";
import { GrowthReport } from "../components/GrowthReport";
import { growthEventTitle, signedGrowthPoints } from "../lib/growthPoints";
import { InputDialog } from "../components/InputDialog";
import { SideDrawer, drawerPathFromSearch } from "../components/SideDrawer";
import { RecordMedalsDrawer } from "../components/RecordMedalsDrawer";
import { SelectControl, SettingDialogRow, SettingGroup, SettingRow, SettingSelect, SettingToggleSelect } from "../components/SettingRow";
import { PermissionQuotaDrawer } from "../components/PermissionQuotaDrawer";
import {SettingsDialog} from '../components/SettingsDialog';
import { UserAvatar } from "../components/UserAvatar";
import { BgmEntranceSettings } from "../components/BgmEntranceSettings";
import { bgmRunAvailable } from '../lib/bgmPolicy';
import { useBgmPlayback } from '../lib/bgmPlayback';
import { ActionSheet } from "../components/ActionSheet";
import { AlertDialog } from "../components/AlertDialog";
import type { ActivityCampaignDTO, SquareCommentMode } from "../types";
import { UserProfileCard } from "../components/UserProfileCard";
import { HomeCityDialog } from "../components/HomeCityDialog";
import { CityWeatherWallpaper } from "../components/weather/CityWeatherWallpaper";
import { homeCityLabel, isWeatherBackgroundStyle, weatherBackgroundStyles } from "../lib/cityWeather";
import { useHomeWeather } from "../lib/useHomeWeather";
import { MusicProfileScene } from "../components/MusicProfileScene";
import { MusicProfilePresentation } from "../components/MusicProfilePresentation";
import { baseProfileCardThemes, isMusicProfileCard, musicProfileCards, visibleProfileCardTheme } from "../lib/musicProfileCards";
import type { ProfileCardTheme } from "../types";
import { WelcomeMessageEditor } from "../components/WelcomeMessageEditor";
import { RarityIcon } from "../components/RarityIcon";
import { ApiError, api } from "../lib/api";
import { AvatarUploadError, uploadCustomAvatar, prepareAvatarImageFile } from "../lib/avatarUpload";
import { AVATAR_IMAGE_ACCEPT, avatarOriginalFileAccept } from '../lib/avatarCrop';
import { ChatBackgroundUploadError, uploadChatBackground } from "../lib/chatBackgroundUpload";
import { useAuth } from "../lib/auth";
import { useAdminAuth } from "../lib/adminAuth";
import { usePlatformAdminAuth } from "../lib/platformAdminAuth";
import { normalizeContactTarget } from "../lib/contactTarget";
import { oauthVerificationReturn } from "../lib/oauthConsent";
import { readOAuthRequest } from "../lib/oauthPending";
import { copyText } from "../lib/presentation";
import { buildSpaceHrefForCurrentHost, getDetectedSpaceSlug } from "../lib/spaceEntry";
import { buildStillfolioLoginUrl } from "../lib/stillfolioLogin";
import { showToast } from "../lib/toast";
import { growthStageForLevel } from "../lib/growth-stage";
import { FeatureDiscoveryMarker, useFeatureDiscovery } from "../lib/featureDiscovery";
import {CallShortcutDiscoveryMarker,useCallShortcutDiscovery} from '../lib/callShortcutDiscovery';
import { getWebReminderPreferences, mapWebReminderPreferences, setWebReminderPreferences, type WebReminderPreferences } from "../lib/webReminderPreferences";
import { getGestureLockScope } from "../lib/gestureLock";
import { LoginDevicesDrawer } from "../components/LoginDevicesDrawer";
import {QuietHours} from '../components/QuietHours';
import {StorageSettings} from '../components/StorageSettings';
import {ComposerGames} from '../components/ComposerGames';
import {useActivityOverlay} from '../lib/activityOverlay';
import {useSwitch} from '../lib/operations';
import { useGestureLockAfterMinutes } from "../lib/useGestureLockAfterMinutes";
import { HeaderSyncIndicator } from "../components/HeaderSyncIndicator";
import { ForwardArrowIcon } from "../components/ForwardArrowIcon";
import { TabPageHeader } from "../components/TabPageHeader";
import { TravelMapDrawer } from "../components/TravelMapDrawer";
import stillfolioMark from "../assets/stillfolio-mark.svg";
import chronelleIcon from "../assets/chronelle-icon.png";
import pockloIcon from "../assets/pocklo-mark.svg";
import "./MoreApps.css";
import { PwaInstallSheet } from "../components/PwaInstallSheet";
import { UpdateCheckDialog } from "../components/UpdateCheckDialog";
import {SquareEntryDialog} from '../components/SquareEntryDialog';
import {useSquareEntry} from '../lib/useSquareEntry';
import {useInterfacePreferences} from '../lib/interfacePreferences';
import {useOfflineDisplaySetting} from '../lib/useOfflineDisplaySetting';
import {ActivityVisibilitySettings} from '../components/ActivityVisibilitySettings';
import { DEFAULT_GLASS_TRANSPARENCY, useGlassTransparency } from '../lib/glassBubbleTransparency';
import { buildTabCacheScope, readTabCache, writeTabCache } from "../lib/tabCache";
import { isStandalonePwa } from "../lib/pwaInstall";
import { useSpaceFeatures } from "../lib/spaceFeatures";
import { AnnualRecapEntry } from "../components/AnnualRecapEntry";
import { AnnualRecapDrawer } from "../components/AnnualRecapDrawer";
import { SharedLetterDrawer } from "../components/LetterShareCard";
import { letterKey } from "../lib/annualRecap";
import { recordShopArtists, recordShopFeltPreviewAlbums, recordShopPreviews } from "../lib/recordShopPreview";
import { RecordShopBubbleArt } from "../components/RecordShopBubbleArt";
import { RecordShopReferenceBubbleArt } from "../components/RecordShopReferenceBubble";
import { isRecordShopReferenceArtist } from "../lib/recordShopReferenceTheme";
import { recordShopPortraitPoster } from "../components/RecordShopPortrait";
import { disableWebPush, enableWebPush, getWebPushState, type WebPushState } from "../lib/webPush";
import '../components/WebPushSettings.css';
import type { AppViewState, ChatBackgroundTheme, ChatBubbleStyle, GestureLockPreferenceDTO, GrowthRewardDTO, InstantNotificationEndpointDTO, InstantNotificationProvider, NotificationChannel, NotificationPreferenceDTO, NotificationPreferences, NotificationTopicPreferenceDTO, PersonalizationDTO, QQIdentityDTO, SpaceDTO, SwitchAccountDTO, UserMeDTO } from "../types";
import ChatsPage, { type ChatPreviewDemoKind } from "./ChatsPage";
import { getActiveLocale, i18n, useI18n, type LanguagePreference, type TranslationKey } from "../lib/language";
import { useTheme, type ThemePreference } from "../lib/theme";
import {MobileVoiceInputSettings} from '../components/MobileVoiceInputSettings';
import {usePersonalTheme,ThemeDiscoveryDot} from '../lib/personalTheme';
import {PersonalThemeSettings,personalThemeLabels} from '../components/PersonalThemeSettings';
import { checkForPwaUpdate, CURRENT_RELEASE, getPwaUpdateCheckSnapshot, subscribePwaUpdateCheck } from "../lib/pwaUpdate";
import { getChatLayoutDiagnostics, setChatLayoutDiagnosticsEnabled, setDebuggerVisible, subscribeChatLayoutDiagnostics } from "../lib/chatLayoutDiagnostics";

const MAX_NICKNAME_LENGTH = 8;
const EMAIL_THRESHOLD_OPTIONS = [10, 20, 30, 60, 120, 180, 360, 720, 1440];

const channelRows: Array<[NotificationChannel, number, TranslationKey]> = [
  ["email", 1, "channel.email"],
  ["sms", 2, "channel.sms"],
  ["bark", 3, "channel.instant"],
];

const emptyPrefs: NotificationPreferences = {
  email: { enabled: false, threshold: 30, thresholdOptions: EMAIL_THRESHOLD_OPTIONS, hideMessageContent: false, openChatOnTap: true, barkIconMode: 1 },
  sms: { enabled: false, threshold: 15, thresholdOptions: [], hideMessageContent: false, openChatOnTap: true, barkIconMode: 1 },
  bark: { enabled: false, threshold: 5, thresholdOptions: [], hideMessageContent: false, openChatOnTap: true, barkIconMode: 1 },
};

function normalizeThreshold(value: number, options: number[]) {
  return options.find((option) => option >= value) ?? options[options.length - 1] ?? value;
}

function formatThreshold(minutes: number) {
  return minutes < 60
    ? i18n.t("common.minutes", { count: minutes })
    : i18n.t("common.hours", { count: minutes / 60 });
}

const barkAppStoreUrl = "https://apps.apple.com/cn/app/bark-%E7%BB%99%E4%BD%A0%E7%9A%84%E6%89%8B%E6%9C%BA%E5%8F%91%E6%8E%A8%E9%80%81/id1403753865";
const menuGrowthMilestones = new Set([
  "explore:avatar",
  "explore:install_webapp",
  "explore:first_personalization",
  "explore:welcome",
  "explore:online_reminder",
  "explore:custom_background",
]);

function growthMilestoneArea(key: string): "chat" | "square" | "menu" {
  if (key.startsWith("explore:square")) return "square";
  if (menuGrowthMilestones.has(key)) return "menu";
  return "chat";
}

const personalizationOptions = {
  chat_bubble_style: [
    ["default", "menu.styleDefault"],
    ["comic", "menu.styleComic"],
    ["zen", "menu.styleZen"],
    ["hero", "menu.styleHero"],
    ["dragon", "menu.styleDragon"],
    ["bauhaus", "menu.styleBauhaus"],
    ["mosaic", "menu.styleMosaic"],
    ["typewriter", "menu.styleTypewriter"], ["newspaper", "menu.styleNewspaper"], ["receipt", "menu.styleReceipt"],
    ["liquid-glass", "menu.styleLiquidGlass"],
    ["niko", "menu.styleNiko"], ["fufu", "menu.styleFufu"],
    ["baxian-lv", "menu.styleBaxianLv"], ["baxian-zhongli", "menu.styleBaxianZhongli"], ["baxian-he", "menu.styleBaxianHe"],
    ["city-jdz", "menu.styleCityJingdezhen"], ["city-shanghai", "menu.styleCityShanghai"], ["city-nyc", "menu.styleCityNewYork"], ["city-beijing", "menu.styleCityBeijing"],
    ["vip", "menu.styleVip"],
    ["explorer-ai", "explorer.reward.2"],
  ],
  avatar_frame_style: [
    ["none", "menu.frameNone"],
    ["orbit", "menu.frameOrbit"],
    ["aurora", "menu.frameAurora"],
    ["polaroid", "menu.framePolaroid"],
    ["papercut", "menu.framePapercut"], ["mechanical", "menu.frameMechanical"], ["niko-run", "menu.frameNikoRun"], ["fufu-wave", "menu.frameFufuWave"],
    ["spider-web", "menu.frameSpiderWeb"],
    ["explorer-conan", "explorer.reward.1"],
  ],
} as const;

const profileThemeCatalog = ([...baseProfileCardThemes, ...Object.keys(musicProfileCards)] as ProfileCardTheme[])
  .map(theme => [theme, `menu.profileCardTheme.${theme}` as TranslationKey] as const);

const chatBackgroundSections: Array<{ label: TranslationKey; items: Array<[Exclude<ChatBackgroundTheme, "custom">, TranslationKey]> }> = [
  {
    label: "menu.collectionEssential",
    items: [["default", "menu.themeDefault"], ["paper", "menu.themePaper"], ["mint", "menu.themeMint"]],
  },
  {
    label: "menu.collectionCulture",
    items: [["comic", "menu.themeComic"], ["bauhaus", "menu.themeBauhaus"], ["dragon", "menu.themeDragon"]],
  },
  { label: "menu.collectionMaterial", items: [["zen", "menu.themeZen"], ["mosaic", "menu.themeMosaic"], ["newsprint", "menu.themeNewsprint"]] },
  { label: "menu.collectionAtmosphere", items: [["aurora-sky", "menu.themeAuroraSky"], ["hologram", "menu.themeHologram"], ["frienden-night", "menu.themeFriendenNight"], ["frienden-garden", "menu.themeFriendenGarden"], ["starry-night", "menu.themeStarryNight"]] },
  { label: "menu.collectionFantasy", items: [["noir-film", "menu.themeNoirFilm"]] },
  { label: "menu.collectionIdentity", items: [["explorer-duality", "explorer.reward.3"]] },
  { label: "growth.rarity.legendary", items: weatherBackgroundStyles.map(style => [style, `weather.style.${style}`]) },
];

const chatBubbleSections: Array<{ label: TranslationKey; items: Array<typeof personalizationOptions.chat_bubble_style[number]> }> = [
  { label: "menu.collectionClassic", items: personalizationOptions.chat_bubble_style.filter(([value]) => value === "default" || value === "comic") },
  { label: "menu.collectionCulture", items: personalizationOptions.chat_bubble_style.filter(([value]) => ["zen", "hero", "dragon", "bauhaus", "mosaic"].includes(value)) },
  { label: "menu.collectionEditorial", items: personalizationOptions.chat_bubble_style.filter(([value]) => ["typewriter", "newspaper", "receipt", "postcard", "blueprint"].includes(value)) },
  { label: "menu.collectionPlayful", items: personalizationOptions.chat_bubble_style.filter(([value]) => ["niko", "fufu", "explorer-ai"].includes(value)) },
  { label: "menu.collectionBaxian", items: personalizationOptions.chat_bubble_style.filter(([value]) => value.startsWith("baxian-")) },
  { label: "menu.collectionIdentity", items: personalizationOptions.chat_bubble_style.filter(([value]) => value === "vip") },
];

const avatarFrameSections: Array<{ label: TranslationKey; items: Array<typeof personalizationOptions.avatar_frame_style[number]> }> = [
  { label: "menu.collectionClassic", items: personalizationOptions.avatar_frame_style.filter(([value]) => ["none", "polaroid"].includes(value)) },
  { label: "menu.collectionCraft", items: personalizationOptions.avatar_frame_style.filter(([value]) => ["orbit", "papercut", "mechanical"].includes(value)) },
  { label: "menu.collectionMotion", items: personalizationOptions.avatar_frame_style.filter(([value]) => value === "aurora") },
  { label: "menu.collectionIdentity", items: personalizationOptions.avatar_frame_style.filter(([value]) => ["niko-run", "fufu-wave", "spider-web", "explorer-conan"].includes(value)) },
];

const vipOrLevelBubbleStyles = new Set<ChatBubbleStyle>(["niko", "fufu"]);
const activityBubbleStyles = new Set<ChatBubbleStyle>(["baxian-lv", "baxian-zhongli", "baxian-he", "explorer-ai"]);
const activityAvatarFrameStyles = new Set<PersonalizationDTO["avatar_frame_style"]>(["spider-web", "explorer-conan"]);
const cityBubbleStyles = new Set<ChatBubbleStyle>(["city-jdz", "city-shanghai", "city-nyc", "city-beijing"]);
const bubbleRarityOverrides: Partial<Record<ChatBubbleStyle, GrowthRewardDTO["rarity"]>> = {
  "explorer-ai": "rare",
  zen: "common",
  mosaic: "common",
  newspaper: "common",
  hero: "uncommon",
  bauhaus: "uncommon",
  dragon: "rare",
  "city-jdz": "rare",
  "city-shanghai": "rare",
  "city-nyc": "rare",
  "city-beijing": "rare",
  "baxian-lv": "epic",
  "baxian-zhongli": "epic",
  "baxian-he": "epic",
  "liquid-glass": "epic",
};
function visibleBubbleStyle(style?: string) {
  return personalizationOptions.chat_bubble_style.some(([value]) => value === style) ? style as ChatBubbleStyle : "default";
}
function visibleAvatarFrame(style?: string) {
  return personalizationOptions.avatar_frame_style.some(([value]) => value === style) ? style as PersonalizationDTO["avatar_frame_style"] : "none";
}

type NotificationSettingsMode = "channel" | "type";
type BindingChannelKind = "email" | "sms" | "qq" | InstantNotificationProvider;
type PersonalizationOwnershipFilter = "all" | "owned" | "unowned";
type ChatPersonalizationPanel = "background" | "bubble" | null;
type ChatPersonalizationRarity = GrowthRewardDTO["rarity"] | "custom";
type PersonalizationCatalogItem = readonly [string, TranslationKey];
type PersonalizationCatalogSection = { key: string; label: string; items: PersonalizationCatalogItem[] };

const personalizationRarityOrder: GrowthRewardDTO["rarity"][] = ["common", "uncommon", "rare", "epic", "legendary"];

const chatPreviewDemoKinds: Array<{ icon: string; kind: ChatPreviewDemoKind; label: TranslationKey }> = [
  { kind: "all", icon: "dashboard", label: "menu.previewKindAll" },
  { kind: "text", icon: "notes", label: "menu.previewKindText" },
  { kind: "image", icon: "image", label: "menu.previewKindImage" },
  { kind: "video", icon: "videocam", label: "menu.previewKindVideo" },
  { kind: "gallery", icon: "photo_library", label: "menu.previewKindGallery" },
  { kind: "audio", icon: "mic", label: "menu.previewKindAudio" },
  { kind: "voice_call", icon: "call", label: "voice.title" },
  { kind: "file", icon: "description", label: "menu.previewKindFile" },
  { kind: "location", icon: "location_on", label: "menu.previewKindLocation" },
  { kind: "statement", icon: "speaker_notes", label: "menu.previewKindStatement" },
  { kind: "forward_bundle", icon: "forum", label: "menu.previewKindForward" },
  { kind: "submission_invite", icon: "outbox", label: "menu.previewKindSubmissionInvite" },
  { kind: "activity", icon: "campaign", label: "menu.previewKindActivity" },
  { kind: "link", icon: "link", label: "menu.previewKindLink" },
];

function PersonalizationOwnershipSelect({
  onOwnershipChange,
  ownership,
}: {
  onOwnershipChange: (filter: PersonalizationOwnershipFilter) => void;
  ownership: PersonalizationOwnershipFilter;
}) {
  const { t } = useI18n();
  const filters: PersonalizationOwnershipFilter[] = ['all', 'owned', 'unowned'];
  return <SelectControl compact label={t('select.filter')} value={ownership} onChange={onOwnershipChange} options={filters.map(value=>({value,label:t(`menu.personalizationFilter.${value}` as TranslationKey)}))}/>;
}

function PersonalizationCatalogControls({
  onOwnershipChange,
  ownership,
}: {
  onOwnershipChange: (filter: PersonalizationOwnershipFilter) => void;
  ownership: PersonalizationOwnershipFilter;
}) {
  const { t } = useI18n();
  return (
    <div className="personalization-catalog-controls">
      <strong className="personalization-quality-label">{t("menu.personalizationGroupRarity")}</strong>
      <PersonalizationOwnershipSelect onOwnershipChange={onOwnershipChange} ownership={ownership} />
    </div>
  );
}

type PreferenceEditor = { type: "threshold"; channel: NotificationChannel };

interface MenuCacheSnapshot {
  space: SpaceDTO;
  me: UserMeDTO;
  prefs: NotificationPreferences;
  gesturePreference: GestureLockPreferenceDTO | null;
  webReminderPrefs: WebReminderPreferences;
}

function mapPrefs(rows: NotificationPreferenceDTO[]): NotificationPreferences {
  const next = { ...emptyPrefs };
  rows.forEach((row) => {
    const channel = row.channel === 1 ? "email" : row.channel === 2 ? "sms" : "bark";
    next[channel] = {
      enabled: row.enabled,
      threshold: row.offline_threshold_minutes ?? emptyPrefs[channel].threshold,
      thresholdOptions: row.offline_threshold_options ?? emptyPrefs[channel].thresholdOptions,
      hideMessageContent: row.hide_message_content,
      openChatOnTap: row.open_chat_on_tap ?? true,
      barkIconMode: row.bark_icon_mode ?? 1,
    };
  });
  return next;
}

function channelLabel(channel: NotificationChannel) {
  const key = channelRows.find(([rowChannel]) => rowChannel === channel)?.[2];
  return key ? i18n.t(key) : channel.toUpperCase();
}

function contactLabel(channel: NotificationChannel) {
  if (channel === "email") return i18n.t("contact.email");
  if (channel === "sms") return i18n.t("contact.phone");
  return i18n.t("contact.instant");
}

function channelCode(channel: NotificationChannel) {
  return channel === "email" ? 1 : channel === "sms" ? 2 : 3;
}

function channelTarget(me: UserMeDTO | null, channel: NotificationChannel) {
  if (!me) return "";
  if (channel === "email") return me.email ?? "";
  if (channel === "sms") return me.phone ?? "";
  return "";
}

function channelVerified(me: UserMeDTO | null, channel: NotificationChannel) {
  if (!me) return false;
  if (channel === "email") return Boolean(me.email_verified_at);
  if (channel === "sms") return Boolean(me.phone_verified_at);
  return false;
}

function maskContactValue(channel: "email" | "sms", value: string) {
  if (channel === "email") {
    const [local = "", domain = ""] = value.split("@");
    if (!domain) return "••••••";
    const head = local.slice(0, Math.min(2, local.length));
    const tail = local.length > 4 ? local.slice(-2) : "";
    return `${head}•••${tail}@${domain}`;
  }
  const compact = value.replace(/[\s()-]/g, "");
  const prefix = compact.startsWith("+86") ? "+86 " : compact.startsWith("+") ? `${compact.slice(0, 3)} ` : "";
  return `${prefix}••• •••• ${compact.slice(-4)}`;
}

function detectDeviceFamily(): "ios" | "android" | "desktop" {
  if (typeof navigator === "undefined") return "desktop";
  const userAgent = navigator.userAgent || "";
  const platform = navigator.platform || "";
  const userAgentDataPlatform = (navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData?.platform || "";
  const value = `${userAgent} ${platform} ${userAgentDataPlatform}`.toLowerCase();
  if (/iphone|ipad|ipod/.test(value) || (/macintel|macintosh/.test(value) && navigator.maxTouchPoints > 1)) return "ios";
  if (/android/.test(value)) return "android";
  return "desktop";
}

type InstantInstallLink = {
  href: string;
  labelKey: TranslationKey;
  platforms: Array<"ios" | "android" | "desktop">;
};

type InstantProviderMeta = {
  name: string;
  installLinks: InstantInstallLink[];
};

const instantProviderMeta: Record<InstantNotificationProvider, InstantProviderMeta> = {
  bark: {
    name: "Bark",
    installLinks: [{ href: barkAppStoreUrl, labelKey: "notification.installAppStore", platforms: ["ios", "desktop"] }],
  },
  ntfy: {
    name: "ntfy",
    installLinks: [
      { href: "https://apps.apple.com/us/app/ntfy/id1625396347", labelKey: "notification.installAppStore", platforms: ["ios", "desktop"] },
      { href: "https://play.google.com/store/apps/details?id=io.heckel.ntfy", labelKey: "notification.installGooglePlay", platforms: ["android", "desktop"] },
      { href: "https://f-droid.org/packages/io.heckel.ntfy/", labelKey: "notification.installFDroid", platforms: ["android", "desktop"] },
    ],
  },
  gotify: {
    name: "Gotify",
    installLinks: [
      { href: "https://f-droid.org/packages/com.github.gotify/", labelKey: "notification.installFDroid", platforms: ["android", "desktop"] },
      { href: "https://github.com/gotify/android/releases", labelKey: "notification.installGithub", platforms: ["android", "desktop"] },
    ],
  },
  pushdeer: {
    name: "PushDeer",
    installLinks: [
      { href: "https://apps.apple.com/cn/search?term=PushDeer", labelKey: "notification.installAppStore", platforms: ["ios", "desktop"] },
      { href: "https://github.com/easychen/pushdeer/releases", labelKey: "notification.installGithub", platforms: ["android", "desktop"] },
      { href: "https://github.com/easychen/pushdeer", labelKey: "notification.openSetupDocs", platforms: ["ios", "android", "desktop"] },
    ],
  },
};

function QrCodeIcon() {
  return (
    <svg aria-hidden="true" className="menu-qr-icon" fill="none" viewBox="0 0 24 24">
      <path d="M4.5 4.5h5v5h-5zM14.5 4.5h5v5h-5zM4.5 14.5h5v5h-5z" stroke="currentColor" strokeWidth="1.8" />
      <path d="M15 15h1.5v1.5H18V18h1.5M15 18h1.5v1.5M18 13.5V15h1.5" stroke="currentColor" strokeLinecap="round" strokeWidth="1.8" />
    </svg>
  );
}


export default function MenuPage() {
  const { session: platformAdminSession } = usePlatformAdminAuth();
  const { t, language, preference: languagePreference, setPreference: setLanguagePreference, saving: languageSaving } = useI18n();
  const { preference: themePreference, setPreference: setThemePreference } = useTheme();
  const { scope: preferenceScope, preferences: interfacePreferences, loaded: interfacePreferencesLoaded, save: saveInterfacePreferences } = useInterfacePreferences();
  const transparency = useGlassTransparency(preferenceScope);
  const [glassDraft, setGlassDraft] = useState<number>();
  const [glassOptionsOpen, setGlassOptionsOpen] = useState(false);
  const offlineDisplay = useOfflineDisplaySetting();
  const offlineDisplayDot = offlineDisplay.unseen
    ? <span className="update-available-dot" role="img" aria-label={t("presence.offlineDisplayNew")} />
    : null;
  const {theme:personalTheme,pending:themeNew}=usePersonalTheme();
  const [themeDialogOpen,setThemeDialogOpen]=useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { session, logout, patchSessionUser, setSession } = useAuth();
  const {acknowledge:acknowledgeCallShortcut}=useCallShortcutDiscovery();
  const spaceFeatures = useSpaceFeatures();
  const [annualRecapScope, setAnnualRecapScope] = useState<string | null>(null);
  const [letterToken, setLetterToken] = useState<string>();
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const key = params.get("letter");
    if (!key || !letterKey("https://frienden.jyonn.space/app/menu?letter=" + key)) return;
    params.delete("letter");
    navigate({ pathname: location.pathname, search: params.toString() }, { replace: true });
    setLetterToken(key);
  }, [location.search, location.pathname, navigate]);
  const visibleNotificationCategories = notificationCategoriesForSpace(spaceFeatures);
  const fromResearch = new URLSearchParams(location.search).get("section") === "research";
  const orderedNotificationCategories = fromResearch
    ? [...visibleNotificationCategories].sort((a, b) => Number(b.id === "research") - Number(a.id === "research"))
    : visibleNotificationCategories;
  const { setSession: setAdminSession } = useAdminAuth();
  const { discover: discoverFeature, feature: discoveryFeature } = useFeatureDiscovery();
  const currentUserId = session?.user.user_id;
  const webPushAccountRef = useRef('');
  webPushAccountRef.current = `${session?.user.space_id}:${currentUserId}`;
  const [viewState, setViewState] = useState<AppViewState>("idle");
  const [menuReload, setMenuReload] = useState(0);
  const [isDesktopViewport, setIsDesktopViewport] = useState(() =>
    typeof window !== "undefined" && window.matchMedia("(min-width: 901px)").matches
  );
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [space, setSpace] = useState<SpaceDTO | null>(null);
  const [me, setMe] = useState<UserMeDTO | null>(null);
  const [homeCityDialog, setHomeCityDialog] = useState<"profile" | "weather" | null>(null);
  const squareCommentMode = me?.square_comment_mode ?? session?.user.square_comment_mode ?? "public";
  const [prefs, setPrefs] = useState<NotificationPreferences>(emptyPrefs);
  const [avatarDialogOpen, setAvatarDialogOpen] = useState(false);
  const [avatarCropFile, setAvatarCropFile] = useState<File | null>(null);
  const avatarOriginalFileInputRef = useRef<HTMLInputElement>(null);
  const avatarSelectionRef = useRef(0);
  const [avatarSaving, setAvatarSaving] = useState(false);
  const [basicDrawerOpen, setBasicDrawerOpen] = useState(false);
  const [securityDrawerOpen, setSecurityDrawerOpen] = useState(false);
  const [devicesOpen, setDevicesOpen] = useState(false);
  const [permissionQuotasOpen, setPermissionQuotasOpen] = useState(false);
  const [developerDrawerOpen, setDeveloperDrawerOpen] = useState(false);
  const chatDiagnostics = useSyncExternalStore(subscribeChatLayoutDiagnostics, getChatLayoutDiagnostics, getChatLayoutDiagnostics);
  const [accountSwitcherOpen, setAccountSwitcherOpen] = useState(false);
  const [switchingUserId, setSwitchingUserId] = useState<number | null>(null);
  useEffect(() => {
    setSwitchingUserId(null);
    setAccountSwitcherOpen(false);
  }, [preferenceScope]);
  const [privateAccountSaving, setPrivateAccountSaving] = useState(false);
  const [adminDashboardOpening, setAdminDashboardOpening] = useState(false);
  const [unbindChannel, setUnbindChannel] = useState<NotificationChannel | null>(null);
  const [unbindConfirmOpen, setUnbindConfirmOpen] = useState(false);
  const [unbindVerifyOpen, setUnbindVerifyOpen] = useState(false);
  const [unbindCode, setUnbindCode] = useState("");
  const [unbindState, setUnbindState] = useState<"idle" | "sending" | "removing">("idle");
  const [unbindCooldown, setUnbindCooldown] = useState(0);
  const [passwordSheetOpen, setPasswordSheetOpen] = useState(false);
  const [gestureSheetOpen, setGestureSheetOpen] = useState(false);
  const [gesturePreference, setGesturePreference] = useState<GestureLockPreferenceDTO | null>(null);
  const [channelsDrawerOpen, setChannelsDrawerOpen] = useState(false);
  const [notificationSettingsMode, setNotificationSettingsMode] = useState<NotificationSettingsMode>("type");
  const [notificationTopics, setNotificationTopics] = useState<NotificationTopicPreferenceDTO[]>([]);
  const [notificationTopicsSaving, setNotificationTopicsSaving] = useState(false);
  const [instantEndpoints, setInstantEndpoints] = useState<InstantNotificationEndpointDTO[]>([]);
  const [instantProviderDrawer, setInstantProviderDrawer] = useState<InstantNotificationProvider | null>(null);
  const [instantTarget, setInstantTarget] = useState("");
  const [instantSecret, setInstantSecret] = useState("");
  const [instantVerificationId, setInstantVerificationId] = useState<number | null>(null);
  const [instantCode, setInstantCode] = useState("");
  const [instantSaving, setInstantSaving] = useState(false);
  const [webReminderDrawerOpen, setWebReminderDrawerOpen] = useState(false);
  const [webReminderPrefs, setWebReminderPrefs] = useState<WebReminderPreferences>(() => getWebReminderPreferences());
  const [webPushState, setWebPushState] = useState<WebPushState>("checking");
  const [webPushSaving, setWebPushSaving] = useState(false);
  const [pwaInstallSheetOpen, setPwaInstallSheetOpen] = useState(false);
  const [updateCheckOpen, setUpdateCheckOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [privacyMenuOpen, setPrivacyMenuOpen] = useState(false);
  const [conversationPreferencesOpen, setConversationPreferencesOpen] = useState(false);
  const [generalMenuOpen, setGeneralMenuOpen] = useState(false);
  const { checking: updateChecking, result: updateCheckResult } = useSyncExternalStore(subscribePwaUpdateCheck, getPwaUpdateCheckSnapshot);
  const [travelMapOpen, setTravelMapOpen] = useState(false);
  const [cloudResourcesOpen, setCloudResourcesOpen] = useState(false);
  const [moreAppsOpen, setMoreAppsOpen] = useState(false);
  const [activitiesOpen,setActivitiesOpen]=useState(false);
  const [chronelleInfoOpen, setChronelleInfoOpen] = useState(false);
  const [chronelleDetailsOpen, setChronelleDetailsOpen] = useState(false);
  const [chronelleConnection, setChronelleConnection] = useState<{userId: number; state: AppConnectionState}>();
  const chronelleUserId = session?.user.user_id;
  const showChronelleConnection = moreAppsOpen || chronelleDetailsOpen;
  const chronelleStatus = chronelleConnection?.userId === chronelleUserId ? chronelleConnection?.state : undefined;
  useEffect(() => {
    if (!showChronelleConnection || chronelleInfoOpen || !chronelleUserId) return;
    let active = true;
    api.chronelleAccount().then(({status}) => {
      if (active) setChronelleConnection({userId: chronelleUserId, state: status === 'active' ? 'connected' : 'disconnected'});
    }).catch(() => {
      if (active) setChronelleConnection({userId: chronelleUserId, state: 'unavailable'});
    });
    return () => {active = false;};
  }, [chronelleUserId, chronelleInfoOpen, showChronelleConnection]);
  const [pockloOpen, setPockloOpen] = useState(false);
  const [dropOpen,setDropOpen]=useState(false);
  const pockloScope = session ? `${session.user.space_id}:${session.user.user_id}` : "";
  const pockloReturnError = useExternalPickerReturn("pocklo", pockloScope, () => { setMoreAppsOpen(true); setPockloOpen(true); });
  const dropReturnError=useExternalPickerReturn('drop',pockloScope,()=>{setMoreAppsOpen(true);setDropOpen(true)});
  const [myCardOpen, setMyCardOpen] = useState(false);
  const [stillfolioInfoOpen, setStillfolioInfoOpen] = useState(false);
  const stillfolioReturnError = useExternalPickerReturn("stillfolio", pockloScope, () => {
    setMoreAppsOpen(true);
    setStillfolioInfoOpen(true);
  });
  const [growthDrawerOpen, setGrowthDrawerOpen] = useState(false);
  const [growthLevelsOpen, setGrowthLevelsOpen] = useState(false);
  const [growthReportOpen, setGrowthReportOpen] = useState(false);
  const [activeGrowthGuideLevel, setActiveGrowthGuideLevel] = useState(1);
  const [chatPageDrawerOpen, setChatPageDrawerOpen] = useState(false);
  const [chatPersonalizationPanel, setChatPersonalizationPanel] = useState<ChatPersonalizationPanel>(null);
  const [recordMedalsOpen, setRecordMedalsOpen] = useState(false);
  const [chatPreviewDemoOpen, setChatPreviewDemoOpen] = useState(false);
  const [chatWeatherOptionsOpen, setChatWeatherOptionsOpen] = useState(false);
  const [chatWeatherPreview, setChatWeatherPreview] = useState<ChatWeatherSample>("live");
  const chatWeatherOptionsTrigger = useRef<HTMLButtonElement | null>(null);
  const [chatPreviewDemoKind, setChatPreviewDemoKind] = useState<ChatPreviewDemoKind>("text");
  const [chatBackgroundRarity, setChatBackgroundRarity] = useState<ChatPersonalizationRarity>("common");
  const [chatBubbleRarity, setChatBubbleRarity] = useState<GrowthRewardDTO["rarity"]>("common");
  const [recordShopPreviewArtist, setRecordShopPreviewArtist] = useState<(typeof recordShopArtists)[number] | null>(null);
  const [avatarFrameDrawerOpen, setAvatarFrameDrawerOpen] = useState(false);
  const [profileCardDrawerOpen, setProfileCardDrawerOpen] = useState(false);
  const [personalizationDrawerOpen, setPersonalizationDrawerOpen] = useState(false);
  const [chatSettingsOpen, setChatSettingsOpen] = useState(false);
  const [squareSettingsOpen, setSquareSettingsOpen] = useState(false);
  const [squareEntryDialogOpen, setSquareEntryDialogOpen] = useState(false);
  const [bgmCollection, setBgmCollection] = useState<{ scope: string; key: string; activity: ActivityCampaignDTO } | null>(null);
  const [bgmSettingsOpen, setBgmSettingsOpen] = useState(false);
  const { available: bgmPlaybackAvailable, refresh: refreshBgmPlayback } = useBgmPlayback();
  const bgmSettingsAvailable = bgmPlaybackAvailable && bgmCollection?.scope === `${session?.user.space_id}:${session?.user.user_id}` && bgmRunAvailable(bgmCollection?.activity);
  useEffect(() => { if (!bgmSettingsAvailable) setBgmSettingsOpen(false); }, [bgmSettingsAvailable]);
  const [quickActionsSettingsOpen, setQuickActionsSettingsOpen] = useState(false);
  useEffect(() => {
    if (!chatSettingsOpen || !session) return;
    const controller = new AbortController();
    const scope = `${session.user.space_id}:${session.user.user_id}`;
    setBgmCollection(null);
    void refreshBgmPlayback();
    void api.getMyBgm(controller.signal).then((activity) => {
      if (!controller.signal.aborted) setBgmCollection(bgmRunAvailable(activity) && activity?.bgm?.joined ? { scope, key: activity.key, activity } : null);
    }).catch(() => undefined);
    return () => controller.abort();
  }, [chatSettingsOpen, session?.user.space_id, session?.user.user_id, refreshBgmPlayback]);
  const [personalizationSaving, setPersonalizationSaving] = useState(false);
  const [chatBackgroundSaving, setChatBackgroundSaving] = useState(false);
  const [chatBackgroundDraft, setChatBackgroundDraft] = useState<ChatBackgroundTheme>("default");
  const [personalizationOwnershipFilter, setPersonalizationOwnershipFilter] = useState<PersonalizationOwnershipFilter>("all");
  const [personalizationDraft, setPersonalizationDraft] = useState<PersonalizationDTO>({
    chat_bubble_style: "default",
    avatar_frame_style: "none",
    show_self_avatar: true,
    profile_card_theme: "default",
  });
  const [bindMoreOpen, setBindMoreOpen] = useState(false);
  const [inviteDrawerOpen, setInviteDrawerOpen] = useState(false);
  const [passwordReminderOpen, setPasswordReminderOpen] = useState(false);
  const [passwordReminderDescription, setPasswordReminderDescription] = useState(() => t("menu.passwordReminder"));
  const [leaveConfirmOpen, setLeaveConfirmOpen] = useState(false);
  const [otherAccountConfirmOpen,setOtherAccountConfirmOpen]=useState(false);
  const [accountDeleteStep, setAccountDeleteStep] = useState<"loading" | "intro" | "verify" | "final" | null>(null);
  const [deletionPolicy, setDeletionPolicy] = useState<{ scope: string; days: number; password: boolean; name: string }>();
  const [accountDeleteInput, setAccountDeleteInput] = useState("");
  const [accountDeleteSaving, setAccountDeleteSaving] = useState(false);
  const [wechatBound, setWechatBound] = useState(false);
  const [wechatUnbindStep, setWechatUnbindStep] = useState<"intro" | "verify" | null>(null);
  const [wechatUnbindPassword, setWechatUnbindPassword] = useState("");
  const [wechatUnbindSaving, setWechatUnbindSaving] = useState(false);
  const [prefDrawerChannel, setPrefDrawerChannel] = useState<NotificationChannel | null>(null);
  const [prefSaving, setPrefSaving] = useState(false);
  const [prefEditor, setPrefEditor] = useState<PreferenceEditor | null>(null);
  const [prefEditorValue, setPrefEditorValue] = useState("");
  const [prefEditorSaving, setPrefEditorSaving] = useState(false);
  const [authSheetChannel, setAuthSheetChannel] = useState<NotificationChannel | null>(null);
  const [basicEditField, setBasicEditField] = useState<"name" | "signature" | "welcome" | null>(null);
  const [welcomeEditorOpen, setWelcomeEditorOpen] = useState(false);
  const [basicEditValue, setBasicEditValue] = useState("");
  const [basicEditError, setBasicEditError] = useState("");
  const [authTarget, setAuthTarget] = useState("");
  const [authCode, setAuthCode] = useState("");
  const [authPending, setAuthPending] = useState(false);
  const [authActionState, setAuthActionState] = useState<"idle" | "sending" | "binding">("idle");
  const [authCooldown, setAuthCooldown] = useState(0);
  const [authExpiresIn, setAuthExpiresIn] = useState(0);
  const [qqIdentityOpen, setQqIdentityOpen] = useState(false);
  const [qqIdentity, setQqIdentity] = useState<QQIdentityDTO | null>(null);
  const [qqIdentityLoading, setQqIdentityLoading] = useState(false);
  const [qqIdentityValue, setQqIdentityValue] = useState("");
  const [qqIdentityCode, setQqIdentityCode] = useState("");
  const [qqIdentityPending, setQqIdentityPending] = useState(false);
  const [qqIdentityAction, setQqIdentityAction] = useState<"idle" | "sending" | "binding">("idle");
  const [qqIdentityCooldown, setQqIdentityCooldown] = useState(0);
  const [qqIdentityExpiresIn, setQqIdentityExpiresIn] = useState(0);
  const [qqEmailBindConfirmOpen, setQqEmailBindConfirmOpen] = useState(false);
  const [basicEditSaving, setBasicEditSaving] = useState(false);
  const [signatureOpen,setSignatureOpen] = useState(false);
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [friendInviteLink, setFriendInviteLink] = useState("");
  const [friendInviteQrUri, setFriendInviteQrUri] = useState("");
  const [friendInviteDownloading, setFriendInviteDownloading] = useState(false);
  const [friendInviteLoading, setFriendInviteLoading] = useState(false);
  const [friendInviteExpire, setFriendInviteExpire] = useState<number | null>(null);
  const [friendInviteMode, setFriendInviteMode] = useState<"limited" | "permanent">("limited");
  const avatarFileInputRef = useRef<HTMLInputElement | null>(null);
  const chatBackgroundFileInputRef = useRef<HTMLInputElement | null>(null);
  const chatBackgroundTrackRef = useRef<HTMLDivElement | null>(null);
  const chatBubbleTrackRef = useRef<HTMLDivElement | null>(null);
  const pwaGrowthClaimedRef = useRef(false);
  const accountSwitcherRouteHandledRef = useRef(false);
  const cacheScope = buildTabCacheScope(session?.user.space_id, currentUserId);
  const clubEnabled=useSwitch(cacheScope,'club');
  const openClubGame=useActivityOverlay();
  const [clubOpen,showClub]=useState(false);
  const [squareEntry, setSquareEntry] = useSquareEntry();
  const hasPassword = Boolean(me?.has_password ?? session?.user.has_password);
  useEffect(() => {
    if (new URLSearchParams(location.search).get("panel")?.split("/").includes("oauth-applications")) {
      navigate("/app/developer", { replace: true });
    }
  }, [location.search, navigate]);
  const hasGrowthCapability = (key: string, fallbackLevel: number) =>
    me?.growth?.capabilities?.[key]?.available ?? (me?.growth?.level ?? 1) >= fallbackLevel;
  const canUploadCustomAvatar = hasGrowthCapability("menu.profile.avatar.custom", 4);
  const canRenameNickname = hasGrowthCapability("menu.profile.nickname", 5);
  const canEditWelcome = hasGrowthCapability("menu.profile.welcome", 6);
  const canEditProfile = hasPassword || wechatBound;
  const discoverThen = (rewardId: string, action: () => void) => {
    if (discoveryFeature(rewardId)?.is_new) void discoverFeature(rewardId);
    action();
  };
  const newProfile = Object.keys(musicProfileCards).map(value => `profile.${value}`).find(id => discoveryFeature(id)?.is_new);
  const newBubble = discoveryFeature("bubble.liquid-glass")?.is_new ? "bubble.liquid-glass" : undefined;
  const newAppearance = newProfile ?? newBubble;
  const growthLevel = me?.growth?.level ?? 1;
  const nicknameReward = growthLevel >= 12 ? "capability.nickname_7" : growthLevel >= 8 ? "capability.nickname_30" : "capability.nickname_365";
  const permanentVip = Boolean(me?.is_permanent_vip ?? session?.user.is_permanent_vip);
  const ownsInventoryResource = (
    resourceType: "background" | "bubble" | "frame" | "vip" | "profile",
    resourceKey: string,
  ) => me?.resource_inventory?.some(
    (item) => item.resource_type === resourceType && item.resource_key === resourceKey,
  ) ?? false;
  const currentProfileTheme = visibleProfileCardTheme(me?.profile_card_theme);
  const profileThemeLock = (theme?: ProfileCardTheme) => {
    if (isMusicProfileCard(theme)) {
      const { level } = musicProfileCards[theme];
      return growthLevel < level && !ownsInventoryResource("profile", theme) ? t("menu.levelUnlock", { level }) : null;
    }
    if (theme === "level-12" && growthLevel < 12) return t("menu.levelUnlock", { level: 12 });
    if (theme === "vip" && !permanentVip) return t("menu.permanentVipOnly");
    if ((theme === "spider-city" || theme === "explorer-romance") && !ownsInventoryResource("profile", theme)) return t("menu.activityUnlock");
    return null;
  };
  const rewardFor = (category: "background" | "bubble" | "frame", assetKey: string) =>
    me?.growth?.levels?.flatMap((item) => item.rewards ?? []).find((reward) => reward.category === category && reward.asset_key === assetKey);
  const rewardLevel = (category: "background" | "bubble" | "frame", assetKey: string) =>
    rewardFor(category, assetKey)?.level ?? 1;
  const rewardRarity = (category: "background" | "bubble" | "frame" | "profile", assetKey: string): GrowthRewardDTO["rarity"] => {
    if (isWeatherBackgroundStyle(assetKey)) return "legendary";
    if (category === "profile") {
      if (isMusicProfileCard(assetKey)) return musicProfileCards[assetKey].rarity;
      if (assetKey === "explorer-romance") return "legendary";
      if (assetKey === "vip" || assetKey === "spider-city") return "epic";
      return assetKey === "level-12" ? "rare" : "common";
    }
    if (category === "background" && assetKey === "starry-night") return "legendary";
    if (category === "background" && assetKey === "explorer-duality") return "epic";
    if (category === "frame" && assetKey === "explorer-conan") return "uncommon";
    if (category === "bubble") {
      const override = bubbleRarityOverrides[assetKey as ChatBubbleStyle];
      if (override) return override;
    }
    if (category === "frame" && activityAvatarFrameStyles.has(assetKey as PersonalizationDTO["avatar_frame_style"])) {
      return "epic";
    }
    return assetKey === "vip"
      ? (category === "frame" ? "rare" : "epic")
      : rewardFor(category, assetKey)?.rarity ?? "common";
  };
  const currentLevelStage = growthStageForLevel(growthLevel);
  const canCustomizeChatBackground = hasGrowthCapability("menu.personalization.background.use.custom", 8);
  const canUseBackgroundStyle = (theme: ChatBackgroundTheme) => isWeatherBackgroundStyle(theme) ? Boolean(me?.home_city) : ownsInventoryResource(
    "background",
    theme,
  );
  const canUseBubbleStyle = (style: ChatBubbleStyle) =>
    cityBubbleStyles.has(style)
      ? Boolean(me?.city_bubble_styles?.includes(style))
      : ownsInventoryResource(
        "bubble",
        style,
      );
  const canUseAvatarFrame = (frame: PersonalizationDTO["avatar_frame_style"]) =>
    ownsInventoryResource("frame", frame);
  const buildPersonalizationSections = (
    items: readonly PersonalizationCatalogItem[],
    category: "background" | "bubble" | "frame" | "profile",
    isOwned: (assetKey: string) => boolean,
  ): PersonalizationCatalogSection[] => {
    const rarityOrder = ["common", "uncommon", "rare", "epic", "legendary"] as const;
    const filtered = items.filter(([assetKey]) => {
      const owned = isOwned(assetKey);
      return personalizationOwnershipFilter === "all" || (personalizationOwnershipFilter === "owned" ? owned : !owned);
    });
    const groups = new Map<string, PersonalizationCatalogItem[]>();
    filtered.forEach((item) => {
      const [assetKey] = item;
      const key = rewardRarity(category, assetKey);
      groups.set(key, [...(groups.get(key) ?? []), item]);
    });
    const keys = [...groups.keys()].sort((left, right) => rarityOrder.indexOf(left as typeof rarityOrder[number]) - rarityOrder.indexOf(right as typeof rarityOrder[number]));
    return keys.map((key) => ({
      key,
      label: t(`growth.rarity.${key}` as TranslationKey),
      items: groups.get(key) ?? [],
    }));
  };
  const backgroundCatalog = chatBackgroundSections.flatMap((section) => section.items);
  const bubbleCatalog = personalizationOptions.chat_bubble_style;
  const backgroundRarityTabs = personalizationRarityOrder.filter((rarity) =>
    backgroundCatalog.some(([assetKey]) => rewardRarity("background", assetKey) === rarity),
  );
  const bubbleRarityTabs = personalizationRarityOrder.filter((rarity) =>
    rarity === "legendary" || bubbleCatalog.some(([assetKey]) => rewardRarity("bubble", assetKey) === rarity),
  );
  const visibleBackgroundCatalog = chatBackgroundRarity === "custom"
    ? []
    : backgroundCatalog.filter(([assetKey]) => rewardRarity("background", assetKey) === chatBackgroundRarity);
  const visibleBubbleCatalog = bubbleCatalog.filter(([assetKey]) => rewardRarity("bubble", assetKey) === chatBubbleRarity);
  const backgroundStageKey = chatBackgroundRarity === "custom"
    ? "custom"
    : visibleBackgroundCatalog.some(([assetKey]) => assetKey === chatBackgroundDraft)
      ? chatBackgroundDraft
      : visibleBackgroundCatalog[0]?.[0];
  const bubbleStageKey = visibleBubbleCatalog.some(([assetKey]) => assetKey === personalizationDraft.chat_bubble_style)
    ? personalizationDraft.chat_bubble_style
    : visibleBubbleCatalog[0]?.[0];
  const savedRecordShopSinger = me?.record_shop_bubbles?.equipped || null;
  const weatherBackgroundSelected = isWeatherBackgroundStyle(chatBackgroundDraft);
  const weatherSharing = interfacePreferences.share_home_weather ?? false;
  useEffect(() => {
    if (weatherBackgroundSelected) return;
    setChatWeatherOptionsOpen(false);
    setChatWeatherPreview("live");
  }, [weatherBackgroundSelected]);
  const homeWeather = useHomeWeather(me?.user_id === currentUserId ? me : null, chatPageDrawerOpen && (weatherBackgroundSelected
    || (chatPersonalizationPanel === "background" && chatBackgroundRarity === "legendary")));
  const ownsRecordShopBubble = (artist: (typeof recordShopArtists)[number]) =>
    me?.record_shop_bubbles?.claimed.includes(artist) ?? false;
  const recordShopSelectionLocked = Boolean(recordShopPreviewArtist && !ownsRecordShopBubble(recordShopPreviewArtist));
  const recordShopStageArtist = (chatPersonalizationPanel !== "bubble" ? recordShopPreviewArtist
    : chatBubbleRarity === "legendary" ? recordShopPreviewArtist ?? (!bubbleStageKey ? recordShopArtists[0] : undefined) : undefined) ?? undefined;
  const recordShopStage = isRecordShopReferenceArtist(recordShopStageArtist)
    ? { ...recordShopPreviews[recordShopStageArtist], album: recordShopFeltPreviewAlbums[recordShopStageArtist] }
    : recordShopStageArtist ? recordShopPreviews[recordShopStageArtist] : undefined;
  const chatBubbleChanged = recordShopPreviewArtist !== savedRecordShopSinger
    || (!recordShopPreviewArtist && personalizationDraft.chat_bubble_style !== (me?.chat_bubble_style ?? "default"));
  const glassSelected = !recordShopPreviewArtist && personalizationDraft.chat_bubble_style === "liquid-glass";
  const glassValue = glassDraft ?? transparency.current;
  const glassChanged = glassSelected && glassValue !== transparency.current;
  useEffect(() => { if (!glassSelected) setGlassOptionsOpen(false); }, [glassSelected]);
  const requestedBubbleRarity = new URLSearchParams(location.search).get("rarity");
  const initialBubbleRarity = requestedBubbleRarity === "epic" || requestedBubbleRarity === "legendary"
    ? requestedBubbleRarity : newBubble ? "epic" : savedRecordShopSinger ? "legendary" : null;
  const bubbleUnlockLabel = (style: ChatBubbleStyle) => {
    if (style === "vip") return t("menu.permanentVipOnly");
    if (activityBubbleStyles.has(style)) return t("menu.activityUnlock");
    if (cityBubbleStyles.has(style)) return t("menu.cityBubbleUnlock");
    if (vipOrLevelBubbleStyles.has(style)) return t("menu.levelOrVipUnlock", { level: rewardLevel("bubble", style) });
    return t("menu.levelUnlock", { level: rewardLevel("bubble", style) });
  };
  const gestureScope = useMemo(() => getGestureLockScope(session), [session]);
  const emailVerified = Boolean(me ? me.email_verified_at : session?.user.email_verified_at);
  const phoneVerified = Boolean(me ? me.phone_verified_at : session?.user.phone_verified_at);
  const deviceFamily = useMemo(() => detectDeviceFamily(), []);
  const allInstantProviders = Object.keys(instantProviderMeta) as InstantNotificationProvider[];
  const standalonePwa = isStandalonePwa();

  const runUpdateCheck = async () => {
    if (updateChecking) return;
    await checkForPwaUpdate();
  };

  const openUpdateCheck = () => {
    setUpdateCheckOpen(true);
    void runUpdateCheck();
  };
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.get("check-update") !== "1") return;
    params.delete("check-update");
    navigate({ pathname: location.pathname, search: params.toString() }, { replace: true });
    setUpdateCheckOpen(true);
    void checkForPwaUpdate();
  }, [location.pathname, location.search, navigate]);
  const boundBindingChannels: BindingChannelKind[] = [
    ...(emailVerified ? ["email" as const] : []),
    ...(phoneVerified ? ["sms" as const] : []),
    ...instantEndpoints.map((endpoint) => endpoint.provider),
    ...(space?.qq_binding_available && qqIdentity?.bound ? ["qq" as const] : []),
  ];
  const availableBindingChannels: BindingChannelKind[] = [
    ...(!emailVerified ? ["email" as const] : []),
    ...(!phoneVerified ? ["sms" as const] : []),
    ...allInstantProviders.filter((provider) => !instantEndpoints.some((endpoint) => endpoint.provider === provider)),
    ...(space?.qq_binding_available && !qqIdentity?.bound ? ["qq" as const] : []),
  ];
  const bindingChannelName = (kind: BindingChannelKind) => {
    if (kind === "email") return t("channel.email");
    if (kind === "sms") return t("channel.sms");
    if (kind === "qq") return t("qqIdentity.number");
    return instantProviderMeta[kind].name;
  };
  const bindingChannelPurpose = (kind: BindingChannelKind) => t(`contact.purpose.${kind}` as TranslationKey);
  const bindingChannelValue = (kind: BindingChannelKind) => {
    if (kind === "email") return maskContactValue("email", me?.email ?? "");
    if (kind === "sms") return maskContactValue("sms", me?.phone ?? "");
    if (kind === "qq") return qqIdentity?.qq ? `QQ ${qqIdentity.qq}` : "";
    return instantEndpoints.find((endpoint) => endpoint.provider === kind)?.masked_target ?? "";
  };
  const webReminderSummary = [
    webReminderPrefs.soundEnabled ? t("webReminder.soundOn") : t("webReminder.soundOff"),
    webReminderPrefs.titleEnabled ? t("webReminder.titleOn") : t("webReminder.titleOff"),
  ].join(" · ");

  useEffect(() => {
    const media = window.matchMedia("(min-width: 901px)");
    const handleChange = (event: MediaQueryListEvent) => {
      setIsDesktopViewport(event.matches);
    };
    setIsDesktopViewport(media.matches);
    media.addEventListener("change", handleChange);
    return () => media.removeEventListener("change", handleChange);
  }, []);

  useEffect(() => {
    if (!standalonePwa || !me || pwaGrowthClaimedRef.current) return;
    pwaGrowthClaimedRef.current = true;
    void api.claimGrowthEvent("install_webapp").then(({ growth, resource_inventory }) => {
      setMe((current) => current ? { ...current, growth, resource_inventory } : current);
    }).catch(() => {
      pwaGrowthClaimedRef.current = false;
    });
  }, [me?.user_id, standalonePwa]);

  const showPasswordReminder = (description = t("menu.passwordReminder")) => {
    setPasswordReminderDescription(description);
    setPasswordReminderOpen(true);
  };

  useEffect(() => {
    const requested = new URLSearchParams(location.search).get("switch-account") === "1";
    if (!requested) {
      accountSwitcherRouteHandledRef.current = false;
      return;
    }
    if (accountSwitcherRouteHandledRef.current) return;
    accountSwitcherRouteHandledRef.current = true;
    navigate(location.pathname, { replace: true });
    setAccountSwitcherOpen(true);
  }, [location.pathname, location.search, navigate]);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.get("personalization") === "chat-bubble") {
      navigate(`${location.pathname}?panel=personalization/chat-page&section=bubbles`, { replace: true });
      return;
    }
    if (params.get("section") === "bubbles" && drawerPathFromSearch(location.search).includes("chat-page")) {
      setChatPersonalizationPanel("bubble");
    }
    if (params.get("section") === "backgrounds" && drawerPathFromSearch(location.search).includes("chat-page")) {
      setChatPersonalizationPanel("background");
    }
  }, [location.pathname, location.search, navigate]);

  useEffect(() => {
    if (!chatPageDrawerOpen || !me) return;
    const currentBackground = me.chat_background_theme ?? "default";
    const currentBubble = visibleBubbleStyle(me.chat_bubble_style);
    setChatBackgroundDraft(currentBackground);
    setChatBackgroundRarity(currentBackground === "custom" ? "custom" : rewardRarity("background", currentBackground));
    setChatBubbleRarity(requestedBubbleRarity === "epic" || requestedBubbleRarity === "legendary"
      ? requestedBubbleRarity : savedRecordShopSinger ? "legendary" : rewardRarity("bubble", currentBubble));
    setRecordShopPreviewArtist(savedRecordShopSinger);
    setPersonalizationDraft({
      chat_bubble_style: currentBubble,
      avatar_frame_style: visibleAvatarFrame(me.avatar_frame_style),
      show_self_avatar: me.show_self_avatar ?? true,
      profile_card_theme: currentProfileTheme,
    });
  }, [chatPageDrawerOpen, me?.chat_background_theme, me?.chat_bubble_style, me?.avatar_frame_style, me?.show_self_avatar, currentProfileTheme, requestedBubbleRarity, savedRecordShopSinger]);

  useEffect(() => {
    if (!chatPageDrawerOpen || !cacheScope) return;
    const controller = new AbortController();
    void api.getUserMe(controller.signal).then(({ record_shop_bubbles }) => {
      if (!controller.signal.aborted && record_shop_bubbles) {
        setMe(current => current ? { ...current, record_shop_bubbles } : current);
      }
    }).catch(() => undefined);
    return () => controller.abort();
  }, [chatPageDrawerOpen, cacheScope]);

  useEffect(() => {
    if (!(avatarFrameDrawerOpen || profileCardDrawerOpen) || !me) return;
    setPersonalizationDraft({
      chat_bubble_style: me.chat_bubble_style ?? "default",
      avatar_frame_style: visibleAvatarFrame(me.avatar_frame_style),
      show_self_avatar: me.show_self_avatar ?? true,
      profile_card_theme: currentProfileTheme,
    });
  }, [
    avatarFrameDrawerOpen,
    profileCardDrawerOpen,
    me?.avatar_frame_style,
    me?.chat_bubble_style,
    me?.show_self_avatar,
    currentProfileTheme,
  ]);

  useEffect(() => {
    if (!chatPersonalizationPanel) return;
    const track = chatPersonalizationPanel === "background" ? chatBackgroundTrackRef.current : chatBubbleTrackRef.current;
    const frame = window.requestAnimationFrame(() => {
      track?.querySelector<HTMLElement>(".is-stage-focus")?.scrollIntoView({
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
        block: "nearest",
        inline: "center",
      });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [
    backgroundStageKey,
    bubbleStageKey,
    chatBackgroundRarity,
    chatBubbleRarity,
    chatPersonalizationPanel,
    recordShopStage,
  ]);

  const switchAccount = async (account: SwitchAccountDTO) => {
    if (switchingUserId !== null) return;
    const owner = webPushAccountRef.current;
    setSwitchingUserId(account.user.user_id);
    try {
      const payload = await api.createAccountSwitchTicket(account.user.user_id);
      if (owner !== webPushAccountRef.current) return;
      window.location.assign(
        buildSpaceHrefForCurrentHost(
          payload.space.slug,
          "/account-switch",
          "",
          `ticket=${encodeURIComponent(payload.token)}`
        )
      );
    } catch (apiError) {
      if (owner !== webPushAccountRef.current) return;
      showToast(apiError instanceof ApiError ? apiError.message : t("account.switchFailed"), "error");
      setSwitchingUserId(null);
    }
  };

  const openAdminDashboard = async () => {
    if (adminDashboardOpening) return;
    setAdminDashboardOpening(true);
    try {
      const payload = await api.createAdminSessionFromOfficialAccount();
      setAdminSession({
        accessToken: payload.auth.auth,
        space: payload.space,
      });
      navigate("/space/dashboard");
    } catch (apiError) {
      showToast(apiError instanceof ApiError ? apiError.message : t("admin.openDashboardFailed"), "error");
      setAdminDashboardOpening(false);
    }
  };

  const savePrivateAccount = async (isPrivate: boolean) => {
    if (!me || privateAccountSaving || !phoneVerified) return;
    const account = webPushAccountRef.current;
    setPrivateAccountSaving(true);
    try {
      const updated = await api.updatePrivateAccount(isPrivate);
      if (account !== webPushAccountRef.current) return;
      setMe(updated);
      patchSessionUser({ is_private_account: updated.is_private_account });
      showToast(updated.is_private_account ? t("account.privateEnabled") : t("account.discoverableEnabled"));
    } catch (apiError) {
      showToast(apiError instanceof ApiError ? apiError.message : t("common.settingFailed"), "error");
      throw apiError;
    } finally {
      setPrivateAccountSaving(false);
    }
  };

  const saveSquareCommentMode = async (mode: SquareCommentMode) => {
    const account = webPushAccountRef.current;
    const updated = await api.updateSquareCommentMode(mode);
    if (account !== webPushAccountRef.current) return;
    setMe((current) => current ? { ...current, ...updated } : current);
    patchSessionUser(updated);
  };

  const contactValue = (channel: NotificationChannel) => {
    if (channel === "email") return me?.email ?? "";
    if (channel === "sms") return me?.phone ?? "";
    return "";
  };

  const contactUnboundAt = (channel: NotificationChannel) => {
    if (channel === "email") return me?.email_unbound_at ?? null;
    if (channel === "sms") return me?.phone_unbound_at ?? null;
    return null;
  };

  const contactUnbindAvailableAt = (channel: NotificationChannel) => {
    const last = contactUnboundAt(channel);
    if (!last || channel === "bark") return null;
    return last * 1000 + (channel === "email" ? 30 : 365) * 24 * 60 * 60 * 1000;
  };

  const formatContactDate = (timestamp: number | null) => {
    if (!timestamp) return t("contact.neverUnbound");
    return new Intl.DateTimeFormat(getActiveLocale(), { year: "numeric", month: "short", day: "numeric" }).format(timestamp * 1000);
  };

  const openUnbindConfirm = (channel: NotificationChannel) => {
    setUnbindChannel(channel);
    setUnbindCode("");
    setUnbindConfirmOpen(true);
  };

  const applyUnboundUser = (updated: UserMeDTO, channel: NotificationChannel) => {
    setMe(updated);
    patchSessionUser({
      verified: updated.verified,
      email: updated.email,
      phone: updated.phone,
      email_verified_at: updated.email_verified_at,
      phone_verified_at: updated.phone_verified_at,
      email_unbound_at: updated.email_unbound_at,
      phone_unbound_at: updated.phone_unbound_at,
      is_private_account: updated.is_private_account,
    });
    setPrefs((current) => ({ ...current, [channel]: { ...current[channel], enabled: false } }));
    if (channel === "email") setQqIdentity((current) => current ? { ...current, email_qq: null } : current);
    setPrefDrawerChannel(null);
    setUnbindConfirmOpen(false);
    setUnbindVerifyOpen(false);
    setUnbindChannel(null);
    showToast(t("contact.unbound", { channel: contactLabel(channel) }));
  };

  const confirmUnbind = async () => {
    if (!unbindChannel) return;
    if (unbindChannel !== "bark") {
      setUnbindConfirmOpen(false);
      setUnbindVerifyOpen(true);
      return;
    }
    setUnbindState("removing");
    try {
      applyUnboundUser(await api.unbindContact({ channel: channelCode(unbindChannel) }), unbindChannel);
    } catch (apiError) {
      showToast(apiError instanceof ApiError ? apiError.message : t("contact.unbindFailed"), "error");
    } finally {
      setUnbindState("idle");
    }
  };

  const sendUnbindCode = async () => {
    if (!unbindChannel || unbindChannel === "bark") return;
    setUnbindState("sending");
    try {
      await api.sendContactCode({ channel: channelCode(unbindChannel), target: contactValue(unbindChannel) });
      setUnbindCooldown(60);
      showToast(unbindChannel === "email" ? t("auth.codeSentEmail") : unbindChannel === "sms" ? t("auth.codeSentPhone") : t("auth.codeSent"));
    } catch (apiError) {
      showToast(apiError instanceof ApiError ? apiError.message : t("auth.codeSendFailed"), "error");
    } finally {
      setUnbindState("idle");
    }
  };

  const submitUnbind = async () => {
    if (!unbindChannel || !unbindCode.trim()) return;
    setUnbindState("removing");
    try {
      applyUnboundUser(
        await api.unbindContact({ channel: channelCode(unbindChannel), code: unbindCode.trim() }),
        unbindChannel
      );
    } catch (apiError) {
      showToast(apiError instanceof ApiError ? apiError.message : t("contact.unbindFailed"), "error");
    } finally {
      setUnbindState("idle");
    }
  };

  const gestureEnabled = Boolean(gesturePreference?.enabled && gesturePreference.pattern_hash && gesturePreference.salt);
  const gestureLockAfterMinutes = useGestureLockAfterMinutes(gestureScope, gesturePreference);

  const updateWebReminderPrefs = async (patch: Partial<WebReminderPreferences>) => {
    const previous = webReminderPrefs;
    const next = {
      ...webReminderPrefs,
      ...patch,
    };
    setWebReminderPrefs(next);
    setWebReminderPreferences(next);
    try {
      const updated = await api.updateWebReminderPrefs({
        sound_enabled: next.soundEnabled ? 1 : 0,
        title_enabled: next.titleEnabled ? 1 : 0,
      });
      const saved = mapWebReminderPreferences(updated);
      setWebReminderPrefs(saved);
      setWebReminderPreferences(saved);
    } catch (apiError) {
      setWebReminderPrefs(previous);
      setWebReminderPreferences(previous);
      setError(apiError instanceof ApiError ? apiError.message : t("webReminder.saveFailed"));
    }
  };

  const openWebReminderDrawer = () => {
    setWebPushState('checking');
    setWebReminderDrawerOpen(true);
  };

  useEffect(() => {
    if (!webReminderDrawerOpen) return;
    let active = true;
    setWebPushState("checking");
    void getWebPushState(webPushAccountRef.current)
      .then((state) => {
        if (active) setWebPushState(state);
      })
      .catch(() => {
        if (active) setWebPushState("error");
      });
    return () => {
      active = false;
    };
  }, [webReminderDrawerOpen, session?.user.space_id, currentUserId]);

  const toggleWebPush = async (enabled?:boolean) => {
    if (webPushSaving || webPushState === "checking") return;
    const account = webPushAccountRef.current;
    setWebPushSaving(true);
    try {
      if (enabled===false || webPushState === "on") {
        await disableWebPush(account);
      } else {
        await enableWebPush(account);
      }
      if (account !== webPushAccountRef.current) return;
      const next = await getWebPushState(account);
      if (account === webPushAccountRef.current) setWebPushState(next);
    } catch (pushError) {
      if (account !== webPushAccountRef.current) return;
      const next = await getWebPushState(account).catch((): WebPushState => "error");
      if (account !== webPushAccountRef.current) return;
      setWebPushState(next);
      setError(pushError instanceof Error ? pushError.message : t("webPush.settingFailed"));
    } finally {
      setWebPushSaving(false);
    }
  };

  const webPushDescription: string | null = {
    checking: t("common.checking"),
    error: t('webPush.checkFailed'),
    'needs-repair': t('webPush.repairHint'),
    unsupported: t("webPush.browserUnsupported"),
    "needs-install": t("webPush.addToHomeFirst"),
    denied: t("webPush.allowInSettings"),
    off: t('webPush.accountScopeHint'),
    on: t('webPush.accountScopeHint'),
  }[webPushState];

  useEffect(() => {
    if (!currentUserId) return;
    const controller = new AbortController();
    const cached = readTabCache<MenuCacheSnapshot>(cacheScope, "menu");
    if (cached) {
      setSpace(cached.data.space);
      setMe(cached.data.me);
      setPrefs(cached.data.prefs);
      setGesturePreference(cached.data.gesturePreference);
      setWebReminderPrefs(cached.data.webReminderPrefs);
      setWebReminderPreferences(cached.data.webReminderPrefs);
      setViewState("ready");
    } else {
      setSpace(null);
      setMe(null);
      setPrefs(emptyPrefs);
      setViewState("loading");
    }
    setSyncing(true);
    setError(null);
    setQqIdentity(null);
    setInstantEndpoints([]);
    setWechatBound(false);

    const hydrateOptional = <T,>(request: Promise<T>, apply: (value: T) => void) => {
      void request.then((value) => {
        if (!controller.signal.aborted) apply(value);
      }).catch(() => undefined);
    };
    hydrateOptional(api.getWebReminderPrefs(controller.signal), (value) => {
      const next = mapWebReminderPreferences(value);
      setWebReminderPrefs(next);
      setWebReminderPreferences(next);
    });
    hydrateOptional(api.getGestureLockPrefs(controller.signal), setGesturePreference);
    hydrateOptional(api.getQQIdentity(controller.signal), setQqIdentity);
    hydrateOptional(api.getWechatMiniProgramBinding(controller.signal), (value) => setWechatBound(Boolean(value?.bound)));

    Promise.all([api.getSpaceMe(controller.signal), api.getUserMe(controller.signal)])
      .then(([spaceInfo, meInfo]) => {
        if (controller.signal.aborted) return;
        setSpace(spaceInfo);
        setMe(meInfo);
        patchSessionUser({
          has_password: meInfo.has_password,
          verified: meInfo.verified,
          avatar_type: meInfo.avatar_type,
          avatar_uri: meInfo.avatar_uri,
          email: meInfo.email,
          phone: meInfo.phone,
          email_verified_at: meInfo.email_verified_at,
          phone_verified_at: meInfo.phone_verified_at,
          email_unbound_at: meInfo.email_unbound_at,
          phone_unbound_at: meInfo.phone_unbound_at,
          is_private_account: meInfo.is_private_account,
          square_comment_mode: meInfo.square_comment_mode,
          language: meInfo.language,
          last_heartbeat: meInfo.last_heartbeat,
        });
        setViewState("ready");
        if (meInfo.has_password) {
          hydrateOptional(api.getNotificationPrefs(controller.signal), (rows) => setPrefs(mapPrefs(rows)));
          hydrateOptional(api.getInstantNotificationEndpoints(controller.signal), (rows) => {
            if (Array.isArray(rows)) setInstantEndpoints(rows);
          });
        } else {
          setPrefs(emptyPrefs);
          setInstantEndpoints([]);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted && !cached) setViewState("error");
      })
      .finally(() => {
        if (!controller.signal.aborted) setSyncing(false);
      });

    return () => controller.abort();
  }, [cacheScope, currentUserId, menuReload]);

  useEffect(() => {
    if (viewState !== "ready" || !space || !me) return;
    writeTabCache(cacheScope, "menu", { space, me, prefs, gesturePreference, webReminderPrefs });
  }, [cacheScope, gesturePreference, me, prefs, space, viewState, webReminderPrefs]);

  useEffect(() => {
    const drawer = new URLSearchParams(location.search).get("drawer");
    if (drawer === "security") {
      navigate(`${location.pathname}?panel=account-security`, { replace: true });
    }
  }, [location.pathname, location.search, navigate]);

  useEffect(() => {
    const path = drawerPathFromSearch(location.search);
    const channelSegment = path.find((item) => item.startsWith("notification-channel-"));
    const providerSegment = path.find((item) => item.startsWith("instant-provider-"));
    const channel = channelSegment?.replace("notification-channel-", "") as NotificationChannel | undefined;
    const provider = providerSegment?.replace("instant-provider-", "") as InstantNotificationProvider | undefined;
    if (channel && channelRows.some(([value]) => value === channel)) setPrefDrawerChannel(channel);
    if (provider && Object.prototype.hasOwnProperty.call(instantProviderMeta, provider)) setInstantProviderDrawer(provider);
  }, [location.search]);

  useEffect(() => {
    const sheet = new URLSearchParams(location.search).get("sheet");
    const channel = sheet === "email-verification" ? "email" : sheet === "phone-verification" ? "sms" : null;
    if (!channel || authSheetChannel === channel) return;
    if (!hasPassword) {
      showPasswordReminder();
      return;
    }
    setSecurityDrawerOpen(true);
    setAuthSheetChannel(channel);
    setAuthTarget(channelTarget(me, channel));
    setAuthCode("");
    setAuthPending(false);
    setAuthCooldown(0);
    setAuthExpiresIn(0);
  }, [authSheetChannel, hasPassword, location.search, me]);

  useEffect(() => {
    if (!authSheetChannel) return;
    if (authCooldown <= 0 && authExpiresIn <= 0) return;
    const timer = window.setInterval(() => {
      setAuthCooldown((current) => Math.max(0, current - 1));
      setAuthExpiresIn((current) => Math.max(0, current - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [authCooldown, authExpiresIn, authSheetChannel]);

  useEffect(() => {
    if (unbindCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setUnbindCooldown((current) => Math.max(0, current - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [unbindCooldown]);

  useEffect(() => {
    if (!qqIdentityOpen || (qqIdentityCooldown <= 0 && qqIdentityExpiresIn <= 0)) return;
    const timer = window.setInterval(() => {
      setQqIdentityCooldown((current) => Math.max(0, current - 1));
      setQqIdentityExpiresIn((current) => Math.max(0, current - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [qqIdentityCooldown, qqIdentityExpiresIn, qqIdentityOpen]);

  useEffect(() => {
    if (!inviteDrawerOpen || !space?.slug) return;
    let cancelled = false;
    setFriendInviteLoading(true);
    setFriendInviteLink("");
    setFriendInviteQrUri("");
    setFriendInviteExpire(null);

    api
      .createFriendInviteToken(friendInviteMode === "permanent")
      .then(async (payload) => {
        if (cancelled) return;
        const link = buildSpaceHrefForCurrentHost(space.slug, "/friend-invite", "", `token=${encodeURIComponent(payload.token)}`);
        const qrUri = await QRCode.toDataURL(link, {
          errorCorrectionLevel: "H",
          margin: 1,
          width: 520,
          color: {
            dark: "#111827",
            light: "#ffffff",
          },
        });
        if (cancelled) return;
        setFriendInviteLink(link);
        setFriendInviteQrUri(qrUri);
        setFriendInviteExpire(payload.expire);
      })
      .catch((apiError) => {
        if (cancelled) return;
        setError(apiError instanceof ApiError ? apiError.message : t("invite.generateFailed"));
        setInviteDrawerOpen(false);
      })
      .finally(() => {
        if (cancelled) return;
        setFriendInviteLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [friendInviteMode, inviteDrawerOpen, space?.slug]);

  const openAuthSheet = (channel: "email" | "sms") => {
    if (!hasPassword) {
      showPasswordReminder();
      return;
    }
    setAuthSheetChannel(channel);
    setAuthTarget(channelTarget(me, channel));
    setAuthCode("");
    setAuthPending(false);
    setAuthCooldown(0);
    setAuthExpiresIn(0);
  };

  const closeAuthSheet = () => {
    setAuthSheetChannel(null);
    setAuthTarget("");
    setAuthCode("");
    setAuthPending(false);
    setAuthCooldown(0);
    setAuthExpiresIn(0);
    setAuthActionState("idle");
    const oauthReturn = oauthVerificationReturn(location.state, location.search, readOAuthRequest());
    if (oauthReturn) {
      navigate(oauthReturn, { replace: true });
    } else if (["email-verification", "phone-verification"].includes(new URLSearchParams(location.search).get("sheet") || "")) {
      const routeState = location.state as { emailVerificationReturnTo?: string } | null;
      navigate(routeState?.emailVerificationReturnTo || "/app/menu", { replace: true });
    }
  };

  const closePrefDrawers = () => {
    setPrefDrawerChannel(null);
    setPrefSaving(false);
    setPrefEditor(null);
  };

  const openPrefDrawer = (channel: NotificationChannel) => {
    setPrefDrawerChannel(channel);
  };

  const openInstantProvider = (provider: InstantNotificationProvider) => {
    if (!hasPassword) {
      showPasswordReminder();
      return;
    }
    const current = instantEndpoints.find((item) => item.provider === provider);
    setInstantProviderDrawer(provider);
    setInstantTarget(current?.target ?? "");
    setInstantSecret("");
    setInstantVerificationId(null);
    setInstantCode("");
  };

  const openBindingChannel = (kind: BindingChannelKind) => {
    setBindMoreOpen(false);
    if (kind === "email" || kind === "sms") {
      openAuthSheet(kind);
      return;
    }
    if (kind === "qq") {
      openQqIdentity();
      return;
    }
    openInstantProvider(kind);
  };

  const sendInstantCode = async () => {
    if (!instantProviderDrawer || !instantTarget.trim()) return;
    setInstantSaving(true);
    try {
      const result = await api.sendInstantNotificationCode({
        provider: instantProviderDrawer,
        target: instantTarget.trim(),
        secret: instantSecret.trim() || undefined,
      });
      setInstantVerificationId(result.verification_id);
      setInstantCode("");
      showToast(t("notification.instantCodeSent"));
    } catch (apiError) {
      showToast(apiError instanceof ApiError ? apiError.message : t("notification.instantBindFailed"), "error");
    } finally {
      setInstantSaving(false);
    }
  };

  const bindInstantEndpoint = async () => {
    if (!instantVerificationId || instantCode.length !== 6) return;
    setInstantSaving(true);
    try {
      const endpoint = await api.bindInstantNotificationEndpoint({
        verification_id: instantVerificationId,
        code: instantCode,
      });
      setInstantEndpoints((current) => [...current.filter((item) => item.provider !== endpoint.provider), endpoint]);
      setPrefs((current) => ({ ...current, bark: { ...current.bark, enabled: true } }));
      setInstantVerificationId(null);
      setInstantCode("");
      showToast(t("notification.instantBound", { provider: instantProviderMeta[endpoint.provider].name }));
    } catch (apiError) {
      showToast(apiError instanceof ApiError ? apiError.message : t("notification.instantBindFailed"), "error");
    } finally {
      setInstantSaving(false);
    }
  };

  const removeInstantEndpoint = async (endpoint: InstantNotificationEndpointDTO) => {
    setInstantSaving(true);
    try {
      await api.deleteInstantNotificationEndpoint(endpoint.endpoint_id);
      setInstantEndpoints((current) => current.filter((item) => item.endpoint_id !== endpoint.endpoint_id));
      setInstantProviderDrawer(null);
      showToast(t("notification.instantRemoved"));
    } catch (apiError) {
      showToast(apiError instanceof ApiError ? apiError.message : t("contact.unbindFailed"), "error");
    } finally {
      setInstantSaving(false);
    }
  };

  const preferenceFromResponse = (updated: NotificationPreferenceDTO): NotificationPreferences[NotificationChannel] => {
    const channel = updated.channel === 1 ? "email" : updated.channel === 2 ? "sms" : "bark";
    return {
      enabled: updated.enabled,
      threshold: updated.offline_threshold_minutes ?? emptyPrefs[channel].threshold,
      thresholdOptions: updated.offline_threshold_options ?? emptyPrefs[channel].thresholdOptions,
      hideMessageContent: updated.hide_message_content,
      openChatOnTap: updated.open_chat_on_tap ?? true,
      barkIconMode: updated.bark_icon_mode ?? 1,
    };
  };

  const savePreferencePatch = async (
    channel: NotificationChannel,
    patch: Omit<Parameters<typeof api.updateNotificationPref>[0], "channel">
  ) => {
    setPrefSaving(true);
    setError(null);
    try {
      const updated = await api.updateNotificationPref({ ...patch, channel: channelCode(channel) });
      setPrefs((current) => ({ ...current, [channel]: preferenceFromResponse(updated) }));
      return true;
    } catch (apiError) {
      setError(apiError instanceof ApiError ? apiError.message : t("notification.updateFailed"));
      return false;
    } finally {
      setPrefSaving(false);
    }
  };

  const openThresholdEditor = (channel: NotificationChannel) => {
    const options = prefs[channel].thresholdOptions;
    setPrefEditor({ type: "threshold", channel });
    setPrefEditorValue(String(normalizeThreshold(prefs[channel].threshold, options)));
  };

  const savePreferenceEditor = async () => {
    if (!prefEditor || prefEditorSaving) return;
    const options = prefs[prefEditor.channel].thresholdOptions;
    const threshold = Number(prefEditorValue);
    if (!options.includes(threshold)) return;
    setPrefEditorSaving(true);
    const patch = { offline_threshold_minutes: threshold };
    const saved = await savePreferencePatch(prefEditor.channel, patch);
    if (saved) setPrefEditor(null);
    setPrefEditorSaving(false);
  };

  const sendAuthCode = async () => {
    if (!authSheetChannel) return;
    try {
      setAuthActionState("sending");
      const normalizedTarget = normalizeContactTarget(authSheetChannel, authTarget);
      setAuthTarget(normalizedTarget);
      const payload = await api.sendContactCode({ channel: channelCode(authSheetChannel), target: normalizedTarget });
      setAuthPending(true);
      setAuthCooldown(60);
      setAuthExpiresIn(payload.expires_in);
      showToast(t("auth.codeSent"));
    } catch (apiError) {
      if (apiError instanceof ApiError && apiError.identifier === "PASSWORD_NOT_SET") {
        closeAuthSheet();
        setSecurityDrawerOpen(true);
      }
      showToast(apiError instanceof ApiError ? apiError.message : t("auth.codeSendFailed"), "error");
    } finally {
      setAuthActionState("idle");
    }
  };

  const bindAuthChannel = async () => {
    if (!authSheetChannel) return;
    try {
      setAuthActionState("binding");
      const normalizedTarget = normalizeContactTarget(authSheetChannel, authTarget);
      const nextMe = await api.bindContact({
        channel: channelCode(authSheetChannel),
        target: normalizedTarget,
        code: authCode.trim(),
      });
      setMe(nextMe);
      patchSessionUser({
        has_password: nextMe.has_password,
        verified: nextMe.verified,
        avatar_type: nextMe.avatar_type,
        avatar_uri: nextMe.avatar_uri,
        email: nextMe.email,
        phone: nextMe.phone,
        email_verified_at: nextMe.email_verified_at,
        phone_verified_at: nextMe.phone_verified_at,
        language: nextMe.language,
        last_heartbeat: nextMe.last_heartbeat,
      });
      if (oauthVerificationReturn(location.state, location.search, readOAuthRequest())) {
        closeAuthSheet();
        return;
      }
      setAuthPending(false);
      setAuthCode("");
      showToast(authSheetChannel === "email" ? t("contact.emailVerified") : authSheetChannel === "sms" ? t("contact.phoneBound") : t("contact.bound"));
      const boundAccount = webPushAccountRef.current;
      void api.getNotificationPrefs().then((rows) => {
        if (webPushAccountRef.current === boundAccount) setPrefs(mapPrefs(rows));
      }).catch(() => undefined);
      if (space?.qq_binding_available) void api.getQQIdentity().then((identity) => {
        if (identity && webPushAccountRef.current === boundAccount) setQqIdentity(identity);
      }).catch(() => undefined);
    } catch (apiError) {
      if (apiError instanceof ApiError && apiError.identifier === "PASSWORD_NOT_SET") {
        closeAuthSheet();
        setSecurityDrawerOpen(true);
      }
      showToast(
        apiError instanceof ApiError
          ? apiError.message
          : authSheetChannel === "email"
            ? t("contact.emailVerifyFailed")
            : authSheetChannel === "sms"
              ? t("contact.phoneBindFailed")
              : t("contact.bindFailed"),
        "error"
      );
    } finally {
      setAuthActionState("idle");
    }
  };

  const openQqIdentity = () => {
    setQqIdentityOpen(true);
    setQqIdentityValue(qqIdentity?.qq ?? "");
    setQqIdentityCode("");
    setQqIdentityPending(false);
    setQqIdentityCooldown(0);
    setQqIdentityExpiresIn(0);
    if (qqIdentity || qqIdentityLoading) return;
    setQqIdentityLoading(true);
    void api.getQQIdentity()
      .then((identity) => {
        setQqIdentity(identity);
        setQqIdentityValue(identity.qq ?? "");
      })
      .catch((apiError) => {
        showToast(apiError instanceof ApiError ? apiError.message : t("qqIdentity.loadFailed"), "error");
      })
      .finally(() => setQqIdentityLoading(false));
  };

  const sendQqIdentityCode = async () => {
    if (!hasPassword) {
      showPasswordReminder(t("qqIdentity.passwordRequired"));
      return;
    }
    if (!/^\d{5,20}$/.test(qqIdentityValue)) return;
    setQqIdentityAction("sending");
    try {
      const result = await api.sendQQIdentityCode({ qq: qqIdentityValue });
      setQqIdentityPending(true);
      setQqIdentityCode("");
      setQqIdentityCooldown(60);
      setQqIdentityExpiresIn(result.expires_in);
      showToast(t("qqIdentity.codeSent", { target: result.target }));
    } catch (apiError) {
      showToast(apiError instanceof ApiError ? apiError.message : t("qqIdentity.codeSendFailed"), "error");
    } finally {
      setQqIdentityAction("idle");
    }
  };

  const bindQqIdentity = async () => {
    if (!/^\d{5,20}$/.test(qqIdentityValue) || qqIdentityCode.length !== 6) return;
    setQqIdentityAction("binding");
    try {
      const identity = await api.bindQQIdentity({ qq: qqIdentityValue, code: qqIdentityCode });
      setQqIdentity(identity);
      setQqIdentityPending(false);
      setQqIdentityCode("");
      showToast(t("qqIdentity.boundToast", { qq: identity.qq ?? qqIdentityValue }));
    } catch (apiError) {
      showToast(apiError instanceof ApiError ? apiError.message : t("qqIdentity.bindFailed"), "error");
    } finally {
      setQqIdentityAction("idle");
    }
  };

  const bindQqIdentityFromVerifiedEmail = async () => {
    if (!qqIdentity?.email_qq) return;
    setQqIdentityAction("binding");
    try {
      const identity = await api.bindQQIdentityFromVerifiedEmail();
      setQqIdentity(identity);
      setQqIdentityValue(identity.qq ?? "");
      setQqEmailBindConfirmOpen(false);
      showToast(t("qqIdentity.boundToast", { qq: identity.qq ?? qqIdentity.email_qq }));
    } catch (apiError) {
      showToast(apiError instanceof ApiError ? apiError.message : t("qqIdentity.bindFailed"), "error");
    } finally {
      setQqIdentityAction("idle");
    }
  };

  const leave = async () => {
    await logout();
    navigate("/", { replace: true });
  };

  const savePresetAvatar = async (presetId: number) => {
    try {
      setAvatarSaving(true);
      const payload = await api.setPresetAvatar(presetId);
      patchSessionUser({
        avatar_type: payload.avatar_type,
        avatar_uri: payload.avatar_uri,
        avatar_cache_key: payload.avatar_cache_key,
      });
      setMe((current) => (current ? { ...current, avatar_type: payload.avatar_type, avatar_uri: payload.avatar_uri, avatar_cache_key: payload.avatar_cache_key } : current));
      setAvatarDialogOpen(false);
      showToast(t("avatar.updated"));
    } catch (apiError) {
      showToast(apiError instanceof ApiError ? apiError.message : t("avatar.updateFailed"), "error");
    } finally {
      setAvatarSaving(false);
    }
  };

  const requestCustomAvatarUpload = (original = false) => {
    if (!hasPassword) {
      showPasswordReminder(t("avatar.passwordRequired"));
      return;
    }
    if (!me?.growth?.capabilities?.["menu.profile.avatar.custom"]?.available) {
      showToast(t("avatar.levelRequired", { level: 4 }), "error");
      return;
    }
    (original ? avatarOriginalFileInputRef : avatarFileInputRef).current?.click();
  };

  const saveChatPagePersonalization = async () => {
    if (!me || personalizationSaving || chatBackgroundSaving) return;
    const backgroundChanged = chatBackgroundDraft !== (me.chat_background_theme ?? "default");
    const bubbleChanged = chatBubbleChanged;
    if (!backgroundChanged && !bubbleChanged && !glassChanged) return;
    if (backgroundChanged && isWeatherBackgroundStyle(chatBackgroundDraft) && !me.home_city) {
      setHomeCityDialog("weather");
      return;
    }
    if (backgroundChanged && chatBackgroundDraft !== "custom" && !canUseBackgroundStyle(chatBackgroundDraft)) {
      showToast(t("background.levelRequired", { level: rewardLevel("background", chatBackgroundDraft) }), "error");
      return;
    }
    if (recordShopSelectionLocked) {
      showToast(t("recordShop.claimAtShop"), "error");
      return;
    }
    if (bubbleChanged && !recordShopPreviewArtist && personalizationDraft.chat_bubble_style === "vip" && !me.is_permanent_vip) {
      showToast(t("menu.vipBubbleOnly"), "error");
      return;
    }
    if (bubbleChanged && !recordShopPreviewArtist && !canUseBubbleStyle(personalizationDraft.chat_bubble_style)) {
      if (cityBubbleStyles.has(personalizationDraft.chat_bubble_style)) {
        showToast(t("menu.cityBubbleUnlock"), "error");
        return;
      }
      const level = rewardLevel("bubble", personalizationDraft.chat_bubble_style);
      showToast(
        vipOrLevelBubbleStyles.has(personalizationDraft.chat_bubble_style)
          ? t("menu.levelOrVipUnlock", { level })
          : activityBubbleStyles.has(personalizationDraft.chat_bubble_style)
            ? t("menu.activityUnlock")
            : t("menu.levelUnlock", { level }),
        "error",
      );
      return;
    }
    let nextMe = me;
    setChatBackgroundSaving(true);
    setPersonalizationSaving(true);
    try {
      if (backgroundChanged && chatBackgroundDraft !== "custom") {
        nextMe = await api.setChatBackground(chatBackgroundDraft);
      }
      if (bubbleChanged) {
        nextMe = await api.setPersonalization({
          ...personalizationDraft,
          chat_bubble_style: recordShopPreviewArtist ? me.chat_bubble_style ?? "default" : personalizationDraft.chat_bubble_style,
          record_shop_singer: recordShopPreviewArtist ?? "",
        });
      }
      if (glassChanged) transparency.save(glassValue);
      setMe(nextMe);
      patchSessionUser(nextMe);
      showToast(t("personalization.updated"));
      closeChatPagePersonalization();
    } catch (apiError) {
      setMe(nextMe);
      patchSessionUser(nextMe);
      showToast(apiError instanceof ApiError ? apiError.message : t("personalization.updateFailed"), "error");
    } finally {
      setChatBackgroundSaving(false);
      setPersonalizationSaving(false);
    }
  };

  const closeChatPagePersonalization = () => {
    setGlassDraft(undefined);
    setGlassOptionsOpen(false);
    setChatPageDrawerOpen(false);
    setRecordMedalsOpen(false);
    setChatPersonalizationPanel(null);
    setChatPreviewDemoOpen(false);
    setChatWeatherOptionsOpen(false);
    setChatWeatherPreview("live");
  };

  const handleChatBackgroundChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      setChatBackgroundSaving(true);
      const payload = await uploadChatBackground(file);
      setMe(payload);
      patchSessionUser(payload);
      setChatBackgroundDraft("custom");
      showToast(t("background.updated"));
    } catch (uploadError) {
      showToast(
        uploadError instanceof ChatBackgroundUploadError || uploadError instanceof ApiError
          ? uploadError.message
          : t("upload.backgroundFailed"),
        "error"
      );
    } finally {
      setChatBackgroundSaving(false);
    }
  };

  const savePersonalization = async (drawer: "frame" | "profile-card") => {
    if (!me || personalizationSaving) return;
    const bubbleChanged = personalizationDraft.chat_bubble_style !== (me.chat_bubble_style ?? "default");
    const avatarFrameChanged = personalizationDraft.avatar_frame_style !== visibleAvatarFrame(me.avatar_frame_style);
    const profileCardChanged = personalizationDraft.profile_card_theme !== currentProfileTheme;
    if (bubbleChanged && personalizationDraft.chat_bubble_style === "vip" && !me.is_permanent_vip) {
      showToast(t("menu.vipBubbleOnly"), "error");
      return;
    }
    if (bubbleChanged && !canUseBubbleStyle(personalizationDraft.chat_bubble_style)) {
      if (cityBubbleStyles.has(personalizationDraft.chat_bubble_style)) {
        showToast(t("menu.cityBubbleUnlock"), "error");
        return;
      }
      const level = rewardLevel("bubble", personalizationDraft.chat_bubble_style);
      showToast(
        vipOrLevelBubbleStyles.has(personalizationDraft.chat_bubble_style)
          ? t("menu.levelOrVipUnlock", { level })
          : t("menu.levelUnlock", { level }),
        "error"
      );
      return;
    }
    if (avatarFrameChanged && !canUseAvatarFrame(personalizationDraft.avatar_frame_style)) {
      const level = rewardLevel("frame", personalizationDraft.avatar_frame_style);
      showToast(t("menu.levelUnlock", { level }), "error");
      return;
    }
    const profileLock = profileCardChanged && profileThemeLock(personalizationDraft.profile_card_theme);
    if (profileLock) {
      showToast(profileLock, "error");
      return;
    }
    setPersonalizationSaving(true);
    try {
      const nextMe = await api.setPersonalization(personalizationDraft);
      setMe(nextMe);
      patchSessionUser(nextMe);
      showToast(t("personalization.updated"));
      if (drawer === "frame") setAvatarFrameDrawerOpen(false);
      if (drawer === "profile-card") setProfileCardDrawerOpen(false);
    } catch (apiError) {
      showToast(apiError instanceof ApiError ? apiError.message : t("personalization.updateFailed"), "error");
    } finally {
      setPersonalizationSaving(false);
    }
  };

  const saveLanguagePreference = async (nextPreference: LanguagePreference) => {
    try {
      await setLanguagePreference(nextPreference);
      showToast(t("menu.languageUpdated"));
    } catch (apiError) {
      showToast(apiError instanceof ApiError ? apiError.message : t("menu.languageUpdateFailed"), "error");
    }
  };

  const saveSelfAvatarPreference = async (next: boolean) => {
    if (!me || personalizationSaving) return;
    const previous = me.show_self_avatar ?? true;
    setMe((current) => current ? { ...current, show_self_avatar: next } : current);
    setPersonalizationSaving(true);
    try {
      const nextMe = await api.setPersonalization({
        chat_bubble_style: me.chat_bubble_style ?? "default",
        avatar_frame_style: visibleAvatarFrame(me.avatar_frame_style),
        show_self_avatar: next,
        profile_card_theme: currentProfileTheme,
      });
      setMe(nextMe);
      patchSessionUser(nextMe);
      showToast(t("personalization.updated"));
    } catch (apiError) {
      setMe((current) => current ? { ...current, show_self_avatar: previous } : current);
      showToast(apiError instanceof ApiError ? apiError.message : t("personalization.updateFailed"), "error");
      throw apiError;
    } finally {
      setPersonalizationSaving(false);
    }
  };

  const handleCustomAvatarChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const selection = ++avatarSelectionRef.current;
    try { const prepared = await prepareAvatarImageFile(file); if (avatarSelectionRef.current === selection) setAvatarCropFile(prepared); }
    catch (error) { if (avatarSelectionRef.current === selection) showToast(error instanceof Error ? error.message : t('upload.avatarFailed'), 'error'); }
  };

  const saveCroppedAvatar = async (file: File) => {
    try {
      setAvatarSaving(true);
      const payload = await uploadCustomAvatar(file);
      patchSessionUser({
        avatar_type: payload.avatar_type,
        avatar_uri: payload.avatar_uri,
        avatar_cache_key: payload.avatar_cache_key,
      });
      setMe((current) => (current ? { ...current, avatar_type: payload.avatar_type, avatar_uri: payload.avatar_uri, avatar_cache_key: payload.avatar_cache_key } : current));
      setAvatarCropFile(null);
      setAvatarDialogOpen(false);
      showToast(t("avatar.uploaded"));
    } catch (uploadError) {
      showToast(
        uploadError instanceof AvatarUploadError || uploadError instanceof ApiError
          ? uploadError.message
          : t("upload.avatarFailed"),
        "error"
      );
    } finally {
      setAvatarSaving(false);
    }
  };

  const basicEditRestrictionFor = (field: NonNullable<typeof basicEditField>) => {
    if (field === "name" && !canRenameNickname) {
      return { message: t("growth.levelRequired", { level: me?.growth?.capabilities?.["menu.profile.nickname"]?.required_level ?? 5 }) };
    }
    if (field === "welcome" && !canEditWelcome) {
      return { message: t("growth.levelRequired", { level: me?.growth?.capabilities?.["menu.profile.welcome"]?.required_level ?? 6 }) };
    }
    if (field === "welcome" ? !hasPassword : !canEditProfile) {
      const message = field === "name" ? "profile.nicknamePasswordRequired" : field === "welcome" ? "profile.welcomePasswordRequired" : "signature.passwordRequired";
      return { message: t(message), needsPassword: true };
    }
    const availableAt = me?.nickname_change?.available_at;
    if (field === "name" && availableAt && availableAt * 1000 > Date.now()) return { availableAt };
    return null;
  };
  const basicEditRestriction = basicEditField ? basicEditRestrictionFor(basicEditField) : null;
  const nickname = me?.name ?? session?.user.name ?? t("brand.user");
  const signature = me?.signature ?? session?.user.signature ?? "";
  const openBasicEditDialog = (field: NonNullable<typeof basicEditField>) => {
    setBasicEditError("");
    if (!basicEditRestrictionFor(field)) {
      if (field === "welcome") { setWelcomeEditorOpen(true); return; }
      if (field === "signature") { setSignatureOpen(true); return; }
    }
    setBasicEditValue(nickname);
    setBasicEditField(field);
  };

  // Confirm against the current server policy, even if this tab cached an old
  // account level. Keep the terms unchanged until the user finishes or cancels.
  const deletionScope = webPushAccountRef.current;
  const graceDays = deletionPolicy?.days ?? 0;
  useEffect(() => {
    if (!securityDrawerOpen || !accountDeleteStep || (deletionPolicy && deletionPolicy.scope !== deletionScope)) {
      setAccountDeleteStep(null);
      setAccountDeleteInput("");
      setDeletionPolicy(undefined);
      return;
    }
    if (accountDeleteStep !== "loading") return;
    const controller = new AbortController();
    void api.getUserMe(controller.signal).then(user => {
      if (controller.signal.aborted) return;
      const days = user.deletion_grace_days;
      if (user.user_id !== currentUserId || days === undefined || !Number.isInteger(days) || days < 0) {
        throw new Error();
      }
      setDeletionPolicy({ scope: deletionScope, days, password: user.has_password, name: user.name });
      setAccountDeleteStep("intro");
    }).catch(() => {
      if (controller.signal.aborted) return;
      setAccountDeleteStep(null);
      showToast(t("account.deletionLoadFailed"), "error");
    });
    return () => controller.abort();
  }, [accountDeleteStep, currentUserId, deletionPolicy, deletionScope, securityDrawerOpen, t]);

  const confirmAccountDeleteInput = () => {
    const value = accountDeleteInput.trim();
    if (!value) {
      showToast(deletionPolicy?.password ? t("account.enterCurrentPassword") : t("account.enterNicknameToDelete"), "error");
      return;
    }
    setAccountDeleteStep("final");
  };

  const deleteAccount = async () => {
    if (accountDeleteSaving || !deletionPolicy || deletionPolicy.scope !== webPushAccountRef.current) return;
    const value = accountDeleteInput.trim();
    try {
      setAccountDeleteSaving(true);
      const result = await api.deleteAccount({
        ...(deletionPolicy.password ? { password: value } : { name_confirmation: value }),
        expected_grace_days: deletionPolicy.days,
      }, deletionPolicy.scope);
      if (deletionPolicy.scope !== webPushAccountRef.current) return;
      setAccountDeleteStep(null);
      setSecurityDrawerOpen(false);
      await logout();
      navigate("/", { replace: true });
      if (result?.deletion_due_at) {
        const deadline = new Date(result.deletion_due_at * 1000).toLocaleString(getActiveLocale(), {
          dateStyle: "medium", timeStyle: "short",
        });
        showToast(t("account.deletionPending", { deadline }), "info", 6000);
      }
    } catch (apiError) {
      setAccountDeleteStep(null);
      showToast(apiError instanceof ApiError ? apiError.message : t("account.deleteFailed"), "error");
    } finally {
      setAccountDeleteSaving(false);
    }
  };

  const beginWechatUnbind = () => {
    if (!hasPassword) {
      showPasswordReminder(t("wechatBinding.passwordRequired"));
      return;
    }
    setWechatUnbindPassword("");
    setWechatUnbindStep("intro");
  };

  const unbindWechat = async () => {
    if (!wechatUnbindPassword.trim()) return;
    try {
      setWechatUnbindSaving(true);
      await api.unbindWechatMiniProgram(wechatUnbindPassword.trim());
      setWechatBound(false);
      setWechatUnbindStep(null);
      setWechatUnbindPassword("");
      showToast(t("wechatBinding.unbound"));
    } catch (apiError) {
      showToast(apiError instanceof ApiError ? apiError.message : t("wechatBinding.unbindFailed"), "error");
    } finally {
      setWechatUnbindSaving(false);
    }
  };

  const confirmBasicEdit = async () => {
    const value = basicEditValue.trim();
    if (basicEditField !== "name" || basicEditSaving || basicEditRestriction || !value || value === nickname) return;
    if (Array.from(value).length > MAX_NICKNAME_LENGTH) {
      setBasicEditError(t("profile.nicknameTooLong", { count: MAX_NICKNAME_LENGTH }));
      return;
    }

    const account = webPushAccountRef.current;
    try {
      setBasicEditSaving(true);
      setBasicEditError("");
      const payload = await api.updateUserName(value);
      if (account !== webPushAccountRef.current || payload.user_id !== currentUserId) return;
      setMe(current => current ? { ...current, name: payload.name,
        name_pinyin: payload.name_pinyin ?? current.name_pinyin,
        name_changed_at: payload.name_changed_at, nickname_change: payload.nickname_change } : current);
      patchSessionUser({ name: payload.name });
      setBasicEditField(null);
      showToast(t("profile.nicknameUpdated"));
    } catch (cause) {
      if (account !== webPushAccountRef.current) return;
      if (cause instanceof ApiError && cause.identifier.endsWith("NICKNAME_CHANGE_COOLDOWN")) {
        const latest = await api.getUserMe().catch(() => null);
        if (account !== webPushAccountRef.current) return;
        if (latest?.user_id === currentUserId) setMe(latest);
      }
      setBasicEditError(cause instanceof ApiError ? cause.message : t("profile.nicknameUpdateFailed"));
    } finally {
      setBasicEditSaving(false);
    }
  };

  const welcomeSummary = useMemo(() => {
    const count = me?.welcome_message_count ?? 0;
    return count ? t("profile.welcomeMessageCount", { count }) : t("signature.unset");
  }, [me?.welcome_message_count, t]);
  const basicFeatureIndicator = (rewardId: string) => <span className="menu-feature-trailing">
    <FeatureDiscoveryMarker rewardId={rewardId} />
    <span className="material-symbols-outlined setting-row-chevron" aria-hidden="true">chevron_right</span>
  </span>;

  useEffect(() => {
    if (!growthLevelsOpen) return;
    const currentLevel = me?.growth?.level ?? 1;
    setActiveGrowthGuideLevel(currentLevel);
  }, [growthLevelsOpen, me?.growth?.level]);

  const [topicLoad, setTopicLoad] = useState<"busy" | "ready" | "failed">("busy");
  const [topicRetry, setTopicRetry] = useState(0);
  useEffect(() => {
    if (!channelsDrawerOpen || !hasPassword) return;
    let cancelled = false;
    setTopicLoad("busy");
    api.getNotificationTopics().then(rows => {
      if (cancelled) return;
      setNotificationTopics(rows);
      setTopicLoad("ready");
    }).catch(() => { if (!cancelled) setTopicLoad("failed"); });
    return () => { cancelled = true; };
  }, [channelsDrawerOpen, hasPassword, currentUserId, topicRetry]);
  const openChannelsEntry = () => {
    if (!hasPassword) {
      showPasswordReminder();
      return;
    }
    selectMenuPanel("notifications");
  };

  const openBindingFromNotifications = (kind: "email" | "instant") => {
    setChannelsDrawerOpen(false);
    setSecurityDrawerOpen(true);
    if (kind === "email") {
      openAuthSheet("email");
      return;
    }
    setBindMoreOpen(true);
  };

  const topicPreference = (channel: number, topic: number, audience: number) => notificationTopics.find(
    (item) => item.channel === channel && item.topic === topic && item.audience === audience,
  );
  const topicSupported = (channel: number, topic: number, audience: number) => topicPreference(
    channel, topic, audience,
  )?.supported ?? (topic !== 6 || channel === 3);
  const topicEnabled = (channel: number, topic: number, audience: number) => {
    if (!topicSupported(channel, topic, audience)) return false;
    return topicPreference(channel, topic, audience)?.enabled ?? channel !== 2;
  };

  const toggleNotificationTopic = async (channel: 0 | 1 | 2 | 3, topic: NotificationTopic, audience: 0 | 1 | 2) => {
    if (notificationTopicsSaving || channel === 2 || !topicSupported(channel, topic, audience)) return;
    const enabled = !topicEnabled(channel, topic, audience);
    const patch: NotificationTopicPreferenceDTO = { channel, topic, audience, enabled };
    setNotificationTopicsSaving(true);
    setNotificationTopics((current) => [...current.filter((item) => !(item.channel === channel && item.topic === topic && item.audience === audience)), patch]);
    try {
      const saved = await api.updateNotificationTopic(patch);
      setNotificationTopics((current) => [...current.filter((item) => !(item.channel === saved.channel && item.topic === saved.topic && item.audience === saved.audience)), saved]);
    } catch (cause) {
      setNotificationTopics((current) => [...current.filter((item) => !(item.channel === channel && item.topic === topic && item.audience === audience)), { ...patch, enabled: !enabled }]);
      setError(cause instanceof Error ? cause.message : t("notification.updateFailed"));
    } finally {
      setNotificationTopicsSaving(false);
    }
  };

  const setNotificationTopicGroup = async (channel: 0 | 1 | 2 | 3, pairs: Array<[NotificationTopic, 0 | 1 | 2]>) => {
    if (notificationTopicsSaving || channel === 2) return;
    const supportedPairs = pairs.filter(([topic, audience]) => topicSupported(channel, topic, audience));
    if (supportedPairs.length === 0) return;
    const enabled = !supportedPairs.every(([topic, audience]) => topicEnabled(channel, topic, audience));
    const patches = supportedPairs.map(([topic, audience]): NotificationTopicPreferenceDTO => ({ channel, topic, audience, enabled }));
    setNotificationTopicsSaving(true);
    setNotificationTopics((current) => [
      ...current.filter((item) => !patches.some((patch) => patch.channel === item.channel && patch.topic === item.topic && patch.audience === item.audience)),
      ...patches,
    ]);
    try {
      await Promise.all(patches.map((patch) => api.updateNotificationTopic(patch)));
    } catch (cause) {
      void api.getNotificationTopics().then(setNotificationTopics);
      setError(cause instanceof Error ? cause.message : t("notification.updateFailed"));
    } finally {
      setNotificationTopicsSaving(false);
    }
  };

  const openShowcaseBadge = (kind: "password" | NotificationChannel) => {
    if (kind === "password") {
      setSecurityDrawerOpen(true);
      return;
    }
    setSecurityDrawerOpen(true);
    if (kind === "bark") {
      openInstantProvider("bark");
      return;
    }
    openAuthSheet(kind);
  };

  const openGrowthMilestone = (key: string) => {
    if (key === "security:password") return openShowcaseBadge("password");
    if (key === "security:email") return openShowcaseBadge("email");
    if (key === "security:phone") return openShowcaseBadge("sms");
    if (key === "security:bark") return openShowcaseBadge("bark");
    if (key === "explore:install_webapp") setPwaInstallSheetOpen(true);
  };

  const copyFriendInviteLink = async () => {
    if (!friendInviteLink) return;
    try {
      const copied = await copyText(friendInviteLink);
      if (!copied) throw new Error("copy_failed");
      showToast(t("common.linkCopied"));
    } catch {
      showToast(t("common.copyFailed"), "error");
    }
  };

  const friendInviteExpireText = useMemo(() => {
    if (!friendInviteExpire) return "";
    return new Date(friendInviteExpire * 1000).toLocaleString(getActiveLocale(), {
      month: "numeric",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  }, [friendInviteExpire]);

  const friendInviteValidityText = friendInviteMode === "permanent"
    ? t("invite.permanent")
    : friendInviteExpireText
      ? t("invite.validUntil", { date: friendInviteExpireText })
      : t("invite.sevenDays");

  const canUseFriendInvite = Boolean(me?.verified ?? session?.user?.verified);
  const growthExplorationGroups = ([
    ["chat", "growth.exploreChat"],
    ["square", "growth.exploreSquare"],
    ["menu", "growth.exploreMenu"],
  ] as const).map(([area, label]) => ({
    area,
    label: t(label),
    items: (me?.growth?.milestones ?? []).filter(
      (item) => item.category !== "security" && growthMilestoneArea(item.key) === area
    ),
  })).filter(group => group.items.length > 0);
  const pendingExplorationCount = growthExplorationGroups.reduce(
    (total, group) => total + group.items.filter((item) => !item.earned).length,
    0
  );

  const activePref = prefDrawerChannel ? prefs[prefDrawerChannel] : null;

  const openFriendInviteDrawer = () => {
    if (!canUseFriendInvite) {
      setError(t("invite.verificationRequired"));
      return;
    }
    selectMenuPanel("friend-qr");
  };

  const renderChannelTopicControls = (channel: 0 | 1 | 2 | 3) => {
    if (!spaceFeatures.ready) return <ContentLoader label={t('common.loading')} rows={2}/>;
    const groups = visibleNotificationCategories.map(category=>({label:t(category.title as TranslationKey),pairs:category.topics.map(topic=>[topic,0] as [NotificationTopic,0])}));
    return <div className="menu-pref-list notification-channel-topics">
      {groups.map((group) => {
        const supportedPairs = group.pairs.filter(([topic, audience]) => topicSupported(channel, topic, audience));
        return <div className="menu-pref-row" key={group.label}><div className="row-main"><strong>{group.label}</strong></div><button aria-label={group.label} className={`switch ${supportedPairs.length > 0 && supportedPairs.every(([topic, audience]) => topicEnabled(channel, topic, audience)) ? "active" : ""}`} disabled={notificationTopicsSaving || channel === 2 || supportedPairs.length === 0} onClick={() => void setNotificationTopicGroup(channel, group.pairs)} type="button" /></div>;
      })}
    </div>;
  };

  const showChatPreferences = !spaceFeatures.ready || spaceFeatures.chatEnabled || spaceFeatures.submissionEnabled;
  const showSquarePreferences = !spaceFeatures.ready || spaceFeatures.squareEnabled && spaceFeatures.squareExploreEnabled;
  const canOpenSpaceDashboard = Boolean(me?.official ?? session?.user.official);
  const canOpenDiagnostics = Boolean(me?.verified ?? session?.user.verified);
  const recapScope = session && spaceFeatures.annualRecapAvailable
    ? `${session.user.space_id}:${session.user.user_id}` : null;
  const annualRecapOpen = Boolean(recapScope && annualRecapScope === recapScope);
  const menuIcon = (icon: string) => <span className="material-symbols-outlined" aria-hidden="true">{icon}</span>;
  const updateStatus = updateChecking ? t("update.checking")
    : updateCheckResult?.updateAvailable ? t("update.available")
    : updateCheckResult?.sources.every(source => source.status === "error") ? t("update.unavailable")
    : updateCheckResult ? t("update.latest") : t("update.current", { version: CURRENT_RELEASE.id });

  const path = drawerPathFromSearch(location.search);
  const canonical = canonicalMenuPath(path);
  if (canonical.length !== path.length) {
    const params = new URLSearchParams(location.search);
    params.set("panel", canonical.join("/"));
    return <Navigate replace to={{ ...location, search: params.toString() }} />;
  }

  return (
    <AppChrome title={t("menu.title")} hideTopbar shellClassName="desktop-tab-shell menu-tab-shell">
      <section className="page-stack">
        <TabPageHeader
          title={t("menu.title")}
          actions={cacheScope&&<FavoritesButton key={cacheScope} scope={cacheScope}/>}
          syncing={syncing}
          status={!isDesktopViewport ? (
            <button
              aria-label={t("menu.switchAccount")}
              className="menu-header-account-switch"
              onClick={() => setAccountSwitcherOpen(true)}
              title={t("menu.switchAccount")}
              type="button"
            >
              <svg aria-hidden="true" fill="none" viewBox="0 0 24 24">
                <path d="M6.5 7.5h11m0 0-3-3m3 3-3 3M17.5 16.5h-11m0 0 3 3m-3-3 3-3" />
              </svg>
              <span>{space?.name ?? t("menu.currentSpace")}</span>
            </button>
          ) : null}
        />
        <div className="tab-page-body">
        <div className="menu-profile-card">
          <button className="profile-avatar-button menu-profile-avatar" onClick={() => setAvatarDialogOpen(true)} type="button">
            <UserAvatar className="avatar-large" userId={session?.user.user_id} name={session?.user.name ?? t("brand.user")} uri={me?.avatar_uri ?? session?.user.avatar_uri} />
          </button>
          <div className="row-main menu-profile-copy">
            <button className="menu-profile-heading menu-profile-identity-button" onClick={() => selectMenuPanel("basic-info")} type="button"
              title={t("menu.basicInfo")}>
              <strong>{session?.user.name ?? t("brand.user")}</strong>
              {space?.slug ? <span>@{space.slug}</span> : null}
            </button>
            <button className={`menu-growth-entry stage-${currentLevelStage}`} onClick={() => selectMenuPanel("growth")} type="button">
              <GrowthLevelBadge className="menu-growth-level" name={me?.growth_level_name || me?.growth?.name} level={me?.growth?.level ?? 1} />
              <span className="menu-growth-identity">
                <small>{t(`growth.levelStage.${currentLevelStage}` as TranslationKey)}</small>
                <strong>{t("growth.mine")}</strong>
              </span>
              <span className="material-symbols-outlined">chevron_right</span>
            </button>
          </div>
          <button
            aria-disabled={!canUseFriendInvite}
            aria-label={canUseFriendInvite ? t("invite.shareQr") : t("invite.verifyToUseQr")}
            className={`icon-button inline-avatar-icon-button menu-share-qr-button${!canUseFriendInvite ? " is-disabled" : ""}`}
            onClick={openFriendInviteDrawer}
            type="button"
          >
            <QrCodeIcon />
          </button>
        </div>
        {recapScope && <AnnualRecapEntry scope={recapScope} onOpen={() => selectMenuPanel("annual-recap")} />}
        {viewState === "error" && <div className="menu-load-notice" role="status">
          <span>{t("menu.loadFailed")}</span>
          <button className="ghost-button" onClick={() => setMenuReload(value => value + 1)} type="button">{t("common.retry")}</button>
        </div>}
        <nav className="menu-category-list" aria-label={t("menu.title")}>
          <SettingGroup>
            <SettingRow icon={menuIcon("manage_accounts")} onClick={() => selectMenuPanel("account-preferences")}
              title={<span className="menu-update-label">{t("menu.accountAndPrivacy")}{offlineDisplayDot}</span>} />
            {(showChatPreferences || showSquarePreferences) && <SettingRow icon={menuIcon("forum")} onClick={() => selectMenuPanel("chat-preferences")}
              title={<span className="menu-update-label">{t("menu.chatAndSquare")}{showChatPreferences && <CallShortcutDiscoveryMarker />}</span>} />}
            <SettingRow icon={menuIcon("notifications")} title={t("menu.notifications")} onClick={openChannelsEntry} />
            <SettingRow icon={menuIcon("palette")} onClick={() => selectMenuPanel("personalization")}
              title={<span className="menu-update-label">{t("menu.appearanceAndLanguage")}{themeNew ? <ThemeDiscoveryDot /> : newAppearance ? <FeatureDiscoveryMarker rewardId={newAppearance} /> : null}</span>} />
          </SettingGroup>
          <SettingGroup>
            <SettingRow icon={menuIcon("apps")} title={t("menu.appsAndActivities")} onClick={() => selectMenuPanel("more-apps")} />
            <SettingRow icon={menuIcon("settings")} onClick={() => selectMenuPanel("general")}
              title={<span className="menu-update-label">{t("menu.general")}<UpdateAvailableDot /></span>} />
          </SettingGroup>
        </nav>

        </div>
      </section>

      <SideDrawer historyKey="account-preferences" onRouteOpen={() => setAccountMenuOpen(true)}
        open={accountMenuOpen} onClose={() => setAccountMenuOpen(false)} title={t("menu.accountAndPrivacy")} showTitle>
        <div className="detail-list menu-category-details">
          <SettingGroup>
            <SettingRow title={t("menu.basicInfo")} onClick={() => setBasicDrawerOpen(true)} />
            <SettingRow title={t("menu.accountSecurity")} onClick={() => setSecurityDrawerOpen(true)} />
            <SettingRow title={<span className="menu-update-label">{t("menu.privacySettings")}{offlineDisplayDot}</span>}
              onClick={() => setPrivacyMenuOpen(true)} />
            <SettingRow title={t("menu.permissionsQuotas")} onClick={() => setPermissionQuotasOpen(true)} />
          </SettingGroup>
          <SettingGroup>
            <SettingRow title={t("menu.switchAccount")} onClick={() => setAccountSwitcherOpen(true)} />
            <SettingRow title={t("pwa.otherAccount")} onClick={() => setOtherAccountConfirmOpen(true)} />
          </SettingGroup>
          <SettingGroup>
            <SettingRow title={t("auth.logout")} tone="danger" onClick={() => setLeaveConfirmOpen(true)} />
          </SettingGroup>
        </div>
      </SideDrawer>

      <SideDrawer historyKey="chat-preferences" onRouteOpen={() => setConversationPreferencesOpen(true)}
        open={conversationPreferencesOpen} onClose={() => setConversationPreferencesOpen(false)} title={t("menu.chatAndSquare")} showTitle>
        <div className="detail-list menu-category-details">
          <SettingGroup>
            {showChatPreferences && <SettingRow title={<span className="menu-update-label">{t("nav.chats")}<CallShortcutDiscoveryMarker /></span>}
              onClick={() => setChatSettingsOpen(true)} />}
            {showSquarePreferences && <SettingRow title={t("nav.square")} onClick={() => setSquareSettingsOpen(true)} />}
          </SettingGroup>
        </div>
      </SideDrawer>

      <SideDrawer historyKey="general" onRouteOpen={() => setGeneralMenuOpen(true)}
        open={generalMenuOpen} onClose={() => setGeneralMenuOpen(false)} title={t("menu.general")} showTitle>
        <div className="detail-list menu-category-details">
          <SettingGroup>
            {!standalonePwa && <SettingRow title={t("pwa.installDesktop")} onClick={() => setPwaInstallSheetOpen(true)} />}
            {generalMenuOpen&&<StorageSettings/>}
            <SettingRow title={<span className="menu-update-label">{t("update.check")}<UpdateAvailableDot /></span>}
              value={updateStatus} onClick={openUpdateCheck} />
          </SettingGroup>
          {(canOpenSpaceDashboard || canOpenDiagnostics || platformAdminSession) && <SettingGroup>
            {canOpenSpaceDashboard && <SettingRow title={t("menu.dashboard")} disabled={adminDashboardOpening}
              value={adminDashboardOpening ? t("common.loading") : undefined} onClick={() => void openAdminDashboard()} />}
            {platformAdminSession && <SettingRow title={t("oauth.platformManage")} onClick={() => navigate("/admin?section=oauth")} />}
            {canOpenDiagnostics && <SettingRow title={t("diagnostics.developerTools")} onClick={() => setDeveloperDrawerOpen(true)} />}
          </SettingGroup>}
        </div>
      </SideDrawer>

      <PwaInstallSheet
        onClose={() => setPwaInstallSheetOpen(false)}
        onInstalled={() => {
          void api.claimGrowthEvent("install_webapp").then(({ growth, resource_inventory }) => {
            setMe((current) => current ? { ...current, growth, resource_inventory } : current);
          });
        }}
        open={pwaInstallSheetOpen}
      />
      <UpdateCheckDialog
        checking={updateChecking}
        onCheck={() => void runUpdateCheck()}
        onClose={() => setUpdateCheckOpen(false)}
        open={updateCheckOpen}
        result={updateCheckResult}
      />
      <SideDrawer historyKey="more-apps" onRouteOpen={() => setMoreAppsOpen(true)} open={moreAppsOpen} onClose={() => setMoreAppsOpen(false)} title={t("menu.appsAndActivities")} showTitle>
        <div className="more-apps-drawer menu-settings-section">
          <SettingGroup>
            <SettingRow title={t("activity.title")} onClick={() => setActivitiesOpen(true)} />
            {clubEnabled&&<SettingRow title={t('gc.title')} onClick={()=>showClub(true)}/>}
            {cacheScope&&clubEnabled&&clubOpen&&moreAppsOpen&&<ComposerGames key={cacheScope} scope={cacheScope} onClose={()=>showClub(false)} onOpen={openClubGame}/>}
          </SettingGroup>
          <section className="more-apps-group" aria-label={t("apps.externalGroup")}>
            <h2>{t("apps.externalGroup")}</h2>
            <div className="more-apps-section">
            <button className="more-apps-row" type="button" onClick={() => setChronelleDetailsOpen(true)}>
              <span className="more-apps-icon is-chronelle"><img alt="" src={chronelleIcon} /></span>
              <span><strong>{t("chronelle.title")}</strong><small>{t(chronelleStatus === 'connected' ? "chronelle.bound" : "apps.chronelleSummary")}</small></span>
              <span className="material-symbols-outlined">chevron_right</span>
            </button>
            <button className="more-apps-row" type="button" onClick={()=>setDropOpen(true)}><span className="more-apps-icon is-drop"><img src={DROP_ICON} alt=""/></span><span><strong>{t('drop.name')}</strong><small>{t('drop.hint')}</small></span><span className="material-symbols-outlined">chevron_right</span></button>
            <button className="more-apps-row" type="button" onClick={() => setPockloOpen(true)}>
              <span className="more-apps-icon is-pocklo"><img alt="" src={pockloIcon} /></span>
              <span><strong>{t("pocklo.name")}</strong><small>{t("pocklo.menuHint")}</small></span>
              <span className="material-symbols-outlined" aria-hidden="true">chevron_right</span>
            </button>
            <button className="more-apps-row" onClick={() => setStillfolioInfoOpen(true)} type="button">
              <span className="more-apps-icon is-stillfolio"><img alt="" src={stillfolioMark} /></span>
              <span><strong>{t("apps.stillfolio")}</strong><small>{t("apps.stillfolioSubtitle")}</small></span>
              <span className="material-symbols-outlined">chevron_right</span>
            </button>
            </div>
          </section>
          <section className="more-apps-group" aria-label={t("apps.builtinGroup")}>
            <h2>{t("apps.builtinGroup")}</h2>
            <div className="more-apps-section">
            <button className="more-apps-row" onClick={() => setTravelMapOpen(true)} type="button">
              <span className="more-apps-icon material-symbols-outlined">explore</span>
              <span><strong>{t("travelMap.myTitle")}</strong><small>{t("apps.travelHint")}</small></span>
              <span className="material-symbols-outlined">chevron_right</span>
            </button>
            <button className="more-apps-row" onClick={() => setCloudResourcesOpen(true)} type="button">
              <span className="more-apps-icon material-symbols-outlined">cloud</span>
              <span><strong>{t("cloudResources.title")}</strong><small>{t("apps.cloudHint")}</small></span>
              <span className="material-symbols-outlined">chevron_right</span>
            </button>
            </div>
          </section>
        </div>
      </SideDrawer>
      <CloudResourceDrawer onRouteOpen={() => setCloudResourcesOpen(true)} onClose={() => setCloudResourcesOpen(false)} open={cloudResourcesOpen} />
      <TravelMapDrawer historyKey="travel-map" onRouteOpen={() => setTravelMapOpen(true)} open={travelMapOpen} onClose={() => setTravelMapOpen(false)} />
      <SideDrawer historyKey="activities" onRouteOpen={() => setActivitiesOpen(true)} open={activitiesOpen}
        onClose={() => setActivitiesOpen(false)} title={t("activity.title")} showTitle>
        {activitiesOpen ? <ActivityDirectory vip={me?.permanent_vip_campaign} /> : null}
      </SideDrawer>
      {letterToken && <SharedLetterDrawer token={letterToken} onClose={() => setLetterToken(undefined)} />}
      {recapScope && session && <AnnualRecapDrawer scope={recapScope} name={session.user.name} spaceName={space?.name}
        open={annualRecapOpen} onRouteOpen={() => setAnnualRecapScope(recapScope)} onClose={() => setAnnualRecapScope(null)} />}
      <PockloDrawer key={`pocklo:${pockloScope}`} open={pockloOpen} onClose={() => setPockloOpen(false)} scope={pockloScope} returnError={pockloReturnError} />
      <DropDrawer key={'drop:'+pockloScope} open={dropOpen} onClose={()=>setDropOpen(false)} scope={pockloScope} returnError={dropReturnError}/>
      <SideDrawer historyKey="chronelle" open={chronelleDetailsOpen} onRouteOpen={() => setChronelleDetailsOpen(true)}
        onClose={() => setChronelleDetailsOpen(false)} title={t("chronelle.title")}>
        <div className="external-app-panel">
          <ExternalAppIdentity logo={chronelleIcon} title={t("chronelle.title")}
            description={t("apps.chronelleSummary")} connection={chronelleStatus} />
          <ExternalAppActions>
            <ExternalAppAction icon="open_in_new" label={t("apps.openChronelle")} href={chronelleOrigin() + "/"} />
            <ExternalAppAction icon="calendar_month"
              label={t(chronelleStatus === 'disconnected' ? "chronelle.bind" : "apps.chronelleDisplay")}
              onClick={() => setChronelleInfoOpen(true)} />
          </ExternalAppActions>
          {chronelleDetailsOpen && <ChronelleFriendExceptions key={pockloScope} onConnect={() => setChronelleInfoOpen(true)} />}
        </div>
      </SideDrawer>
      <StillfolioDrawer
        key={`stillfolio:${pockloScope}`}
        open={stillfolioInfoOpen}
        onClose={() => setStillfolioInfoOpen(false)}
        scope={pockloScope}
        returnError={stillfolioReturnError}
        openAppUrl={buildStillfolioLoginUrl(space?.slug || getDetectedSpaceSlug() || "", session?.user.user_id)}
      />

      <SideDrawer historyKey="growth" onRouteOpen={() => setGrowthDrawerOpen(true)} open={growthDrawerOpen} onClose={() => setGrowthDrawerOpen(false)} title={t("growth.mine")}>
        <div className={`growth-drawer growth-workspace is-level-${me?.growth?.level ?? 1} growth-stage-${growthStageForLevel(me?.growth?.level ?? 1)}`}>
          <GrowthSummary growth={me?.growth} onAtlas={() => setGrowthLevelsOpen(true)} onReport={() => setGrowthReportOpen(true)} />
          <details className="growth-disclosure" open>
            <summary><span><strong>{t("growth.nextSteps")}</strong><small>{t("growth.nextStepsHint")}</small></span><b>{pendingExplorationCount}</b><span className="material-symbols-outlined">expand_more</span></summary>
            <div className="growth-milestone-sections">
              {growthExplorationGroups.map((group, index) => (
                <section className={`growth-milestone-section is-${group.area}`} key={group.area}>
                  <header>
                    <span>{String(index + 1).padStart(2, "0")}</span>
                    <strong>{group.label}</strong>
                    <small>{group.items.filter((item) => !item.earned).length}</small>
                  </header>
                  <div className="growth-milestone-grid">
                    {group.items.map((item) => (
                      <button className={`growth-milestone ${item.earned ? "is-earned" : ""}`} disabled={!item.key.includes("install_webapp")} key={item.key} onClick={() => openGrowthMilestone(item.key)} type="button">
                        <span>{item.earned ? "✓" : "+"}</span><strong>{item.title}</strong><small>+{item.points}</small>
                      </button>
                    ))}
                  </div>
                </section>
              ))}
            </div>
          </details>
          <details className="growth-disclosure">
            <summary><span><strong>{t("growth.securitySteps")}</strong><small>{t("growth.securityStepsHint")}</small></span><b>{(me?.growth?.milestones ?? []).filter((item) => item.category === "security" && !item.earned).length}</b><span className="material-symbols-outlined">expand_more</span></summary>
            <div className="growth-milestone-grid">
              {(me?.growth?.milestones ?? []).filter((item) => item.category === "security" && (item.key !== "security:bark" || deviceFamily !== "android")).map((item) => (
                <button className={`growth-milestone ${item.earned ? "is-earned" : ""}`} key={item.key} onClick={() => openGrowthMilestone(item.key)} type="button">
                  <span>{item.earned ? "✓" : "+"}</span><strong>{item.title}</strong><small>+{item.points}</small>
                </button>
              ))}
            </div>
          </details>
          {me?.growth?.recent_events?.length ? (
            <details className="growth-disclosure is-history">
              <summary><span><strong>{t("growth.journey")}</strong><small>{t("growth.journeyHint")}</small></span><span className="material-symbols-outlined">expand_more</span></summary>
              {me?.growth?.recent_events?.length ? <div className="growth-event-list">{me.growth.recent_events.map((event) => <div key={`${event.key}-${event.created_at}`}><span>{growthEventTitle(event, t)}</span><strong>{signedGrowthPoints(event.points)}</strong></div>)}</div> : null}
            </details>
          ) : null}
        </div>
      </SideDrawer>

      <SideDrawer className="growth-level-atlas-drawer" historyKey="growth-levels" onRouteOpen={() => setGrowthLevelsOpen(true)} open={growthLevelsOpen} onClose={() => setGrowthLevelsOpen(false)} title={t("growth.levelGuide")}>
        <GrowthAtlas growth={me?.growth} selected={activeGrowthGuideLevel} onSelect={setActiveGrowthGuideLevel} name={session?.user.name ?? t("brand.user")} uri={me?.avatar_uri ?? session?.user.avatar_uri} onReport={() => setGrowthReportOpen(true)} />
      </SideDrawer>
      <SideDrawer historyKey="growth-report" onRouteOpen={() => setGrowthReportOpen(true)} open={growthReportOpen} onClose={() => setGrowthReportOpen(false)} title={t("growth.openReport")}>
        {growthReportOpen ? <GrowthReport /> : null}
      </SideDrawer>

      <SideDrawer historyKey="basic-info" onRouteOpen={() => setBasicDrawerOpen(true)} open={basicDrawerOpen} onClose={() => setBasicDrawerOpen(false)} title={t("menu.basicInfo")} showTitle>
        <div className="detail-list basic-info-settings">
          <SettingGroup>
            <SettingRow title={t("profile.avatar")}
              value={<UserAvatar className="basic-info-avatar" name={nickname} uri={me?.avatar_uri ?? session?.user.avatar_uri} />}
              trailing={basicFeatureIndicator("capability.avatar")}
              onClick={() => discoverThen("capability.avatar", () => setAvatarDialogOpen(true))} />
            <SettingRow title={t("profile.nickname")} value={nickname} trailing={basicFeatureIndicator(nicknameReward)}
              onClick={() => discoverThen(nicknameReward, () => openBasicEditDialog("name"))} />
            <SettingRow title={t("signature.title")} value={signature || t("signature.unset")} onClick={() => openBasicEditDialog("signature")} />
          </SettingGroup>
          <SettingGroup>
            <BirthdayProfileRow />
            <SettingRow title={t("weather.myCity")} value={me?.home_city ? homeCityLabel(me.home_city, language) : t("weather.unset")} onClick={() => setHomeCityDialog("profile")} />
            {weatherSharing && <SettingToggleSelect label={t("weather.shareWithFriends")}
              checked={weatherSharing} disabled={!interfacePreferencesLoaded}
              enabledDescription={t("weather.shareWithFriendsHint")}
              disabledDescription={t("weather.shareDisabledHint")}
              onChange={async value => { await saveInterfacePreferences({ share_home_weather: value }); }} />}
          </SettingGroup>
          <SettingGroup>
            <SettingRow title={t("profile.myCard")} onClick={() => setMyCardOpen(true)} />
            <SettingRow title={t("profile.welcomeMessages")} value={welcomeSummary} trailing={basicFeatureIndicator("capability.welcome")}
              onClick={() => discoverThen("capability.welcome", () => openBasicEditDialog("welcome"))} />
          </SettingGroup>
        </div>
      </SideDrawer>
      {homeCityDialog ? <HomeCityDialog
        key={`home-city:${currentUserId}`}
        city={me?.home_city}
        forWeather={homeCityDialog === "weather"}
        willResetWeather={isWeatherBackgroundStyle(me?.chat_background_theme)}
        onClose={() => setHomeCityDialog(null)}
        onSave={next => {
          setMe(next);
          patchSessionUser(next);
          setHomeCityDialog(null);
        }}
      /> : null}

      {session ? <ChronellePluginDialog key={`chronelle:${session.user.user_id}`} userId={session.user.user_id} open={chronelleInfoOpen} onClose={() => setChronelleInfoOpen(false)} onChange={()=>setChronelleInfoOpen(false)} /> : null}
      {session ? <MyProfileCardDrawer onRouteOpen={() => setMyCardOpen(true)} open={myCardOpen} onClose={() => setMyCardOpen(false)} user={{ ...me, user_id: session.user.user_id, name: me?.name ?? session.user.name, avatar_uri: me?.avatar_uri ?? session.user.avatar_uri, growth_level: growthLevel, is_permanent_vip: permanentVip }} /> : null}

      {bgmSettingsAvailable ? <SideDrawer historyKey="bgm-settings" onRouteOpen={() => setBgmSettingsOpen(true)} open={bgmSettingsOpen} onClose={() => setBgmSettingsOpen(false)} title={t("bgm.entranceSetting")} showTitle>
        {bgmCollection?.scope === `${session?.user.space_id}:${session?.user.user_id}` ? <BgmEntranceSettings key={bgmCollection.scope + bgmCollection.key} activity={bgmCollection.activity} onUpdate={(activity) => setBgmCollection((current) => current?.scope === bgmCollection.scope ? { ...current, activity } : current)} /> : null}
      </SideDrawer> : null}
      <SideDrawer historyKey="chat-actions" onRouteOpen={() => setQuickActionsSettingsOpen(true)} open={quickActionsSettingsOpen} onClose={() => {acknowledgeCallShortcut();setQuickActionsSettingsOpen(false)}} title={t("quickActions.title")} showTitle><ChatQuickActionSettings /></SideDrawer>
      <SettingsDialog className="personal-theme-dialog" open={themeDialogOpen} onClose={()=>setThemeDialogOpen(false)} title={t('menu.siteTheme')}>{themeDialogOpen?<PersonalThemeSettings/>:null}</SettingsDialog>
      <SideDrawer historyKey="personalization" onRouteOpen={() => setPersonalizationDrawerOpen(true)} open={personalizationDrawerOpen} onClose={() => setPersonalizationDrawerOpen(false)} title={t("menu.appearanceAndLanguage")} showTitle>
        <div className="personalization-drawer">
          <SettingGroup>
            <SettingSelect<ThemePreference>
              label={t("menu.appearance")}
              onChange={setThemePreference}
              options={[
                { value: "system", label: t("common.system") },
                { value: "light", label: t("menu.themeLight") },
                { value: "dark", label: t("menu.themeDark") },
              ]}
              value={themePreference}
            />
            <SettingDialogRow label={<span className="menu-update-label">{t('menu.siteTheme')}<ThemeDiscoveryDot/></span>} value={t(personalThemeLabels[personalTheme])} open={themeDialogOpen} onClick={()=>setThemeDialogOpen(true)}/>
            <SettingSelect<LanguagePreference>
              disabled={languageSaving}
              label={t("menu.language")}
              onChange={saveLanguagePreference}
              options={[
                { value: "system", label: t("common.system") },
                { value: "zh-CN", label: t("common.chinese") },
                { value: "zh-TW", label: t("common.traditionalChinese") },
                { value: "en", label: t("common.english") },
                { value: "ja", label: t("common.japanese") },
                { value: "ko", label: t("common.korean") },
                { value: "es", label: t("common.spanish") },
              ]}
              value={languagePreference}
            />
          </SettingGroup>
          <SettingGroup>
            <SettingRow
              title={<span className="menu-update-label">{t("menu.chatPage")}
                <FeatureDiscoveryMarker rewardId={newBubble || "capability.custom_background"} />
              </span>}
              onClick={() => discoverThen("capability.custom_background", () => {
                setChatPersonalizationPanel(null);
                setChatPageDrawerOpen(true);
              })}
            />
            <SettingRow
              title={t("menu.avatarFrame")}
              onClick={() => setAvatarFrameDrawerOpen(true)}
            />
            <SettingRow
              title={<span className="menu-update-label">{t("menu.profileCard")}{newProfile && <FeatureDiscoveryMarker rewardId={newProfile} />}</span>}
              onClick={() => setProfileCardDrawerOpen(true)}
            />
          </SettingGroup>
        </div>
      </SideDrawer>
      <SideDrawer historyKey="chat-settings" onRouteOpen={() => setChatSettingsOpen(true)} open={chatSettingsOpen} onClose={() => setChatSettingsOpen(false)} title={t("nav.chats")} showTitle>
        <div className="personalization-drawer">
          <SettingGroup>
            <SettingToggleSelect
              label={t("menu.showSelfAvatar")}
              checked={me?.show_self_avatar ?? true}
              disabled={!me || personalizationSaving}
              enabledDescription={t("menu.showSelfAvatarHint")}
              disabledDescription={t("menu.hideSelfAvatarHint")}
              onChange={saveSelfAvatarPreference}
            />
          </SettingGroup>
          <SettingGroup>
            <MobileVoiceInputSettings/>
            <SettingRow title={<span className="menu-update-label">{t("quickActions.title")}<CallShortcutDiscoveryMarker/></span>} onClick={() => setQuickActionsSettingsOpen(true)} />
          </SettingGroup>
          {bgmSettingsAvailable && bgmCollection ? <SettingGroup>
            <SettingRow title={t("bgm.entranceSetting")} value={t(`bgm.mode.${bgmCollection.activity.bgm?.mode ?? "off"}`)} onClick={() => setBgmSettingsOpen(true)} />
          </SettingGroup> : null}
        </div>
      </SideDrawer>
      <SideDrawer historyKey="square-settings" onRouteOpen={() => setSquareSettingsOpen(true)} open={squareSettingsOpen && spaceFeatures.squareExploreEnabled} onClose={() => setSquareSettingsOpen(false)} title={t("nav.square")} showTitle>
        <SettingGroup>
          <SettingDialogRow label={t("square.entry")}
            value={t(squareEntry === "explore" ? "square.feedAll" : squareEntry === "friends" ? "square.feedFriends" : "square.entryUnset")}
            open={squareEntryDialogOpen} onClick={() => setSquareEntryDialogOpen(true)} />
        </SettingGroup>
      </SideDrawer>
      <SquareEntryDialog open={squareSettingsOpen && squareEntryDialogOpen && spaceFeatures.squareExploreEnabled} value={squareEntry}
        onClose={() => setSquareEntryDialogOpen(false)}
        onChoose={async channel => { await setSquareEntry(channel); setSquareEntryDialogOpen(false); }} />

      <SideDrawer
        actionBusy={personalizationSaving}
        actionDisabled={personalizationDraft.profile_card_theme === currentProfileTheme || Boolean(profileThemeLock(personalizationDraft.profile_card_theme))}
        actionLabel={t("common.save")}
        onAction={() => void savePersonalization("profile-card")}
        historyKey="profile-card"
        onRouteOpen={() => setProfileCardDrawerOpen(true)}
        open={profileCardDrawerOpen}
        onClose={() => setProfileCardDrawerOpen(false)}
        title={t("menu.profileCard")}
      >
        <div className="profile-card-personalization">
          <div className="profile-card-preview-viewport">
            <div className={`user-profile-panel profile-card-preview-scale profile-theme-${personalizationDraft.profile_card_theme}`}>
              <MusicProfilePresentation compact theme={personalizationDraft.profile_card_theme}>
              <UserProfileCard
                profileTheme={personalizationDraft.profile_card_theme}
                avatarUri={me?.avatar_uri ?? session?.user.avatar_uri}
                explorerBadgeYears={me?.explorer_badge_years}
                growthLevel={growthLevel}
                isOnline
                isPermanentVip={permanentVip}
                name={session?.user.name ?? t("brand.user")}
                official={me?.official}
                permanentVipLabel={me?.permanent_vip_slot
                  ? t("profile.permanentVipRank", { slot: String(me.permanent_vip_slot).padStart(3, "0") })
                  : t("profile.permanentVip")}
                presence={t("profile.onlineNow")}
                signature={me?.signature ?? session?.user.signature}
              />
              </MusicProfilePresentation>
            </div>
          </div>
          <div className="personalization-library">
            <PersonalizationCatalogControls onOwnershipChange={setPersonalizationOwnershipFilter} ownership={personalizationOwnershipFilter} />
            {buildPersonalizationSections(profileThemeCatalog, "profile", key => !profileThemeLock(key as ProfileCardTheme)).map(section => (
              <section className={`personalization-library-section rarity-${section.key}`} key={section.key}>
                <header><h3>{section.label}</h3><span>{section.items.length}</span></header>
                <div className="profile-card-theme-list">
                  {section.items.map(([key, label]) => {
                    const theme = key as ProfileCardTheme;
                    const lock = profileThemeLock(theme);
                    return <button aria-pressed={personalizationDraft.profile_card_theme === theme} className={`profile-card-theme-option theme-${theme}${personalizationDraft.profile_card_theme === theme ? " is-selected" : ""}${lock ? " is-locked" : ""}`} key={theme}
                      onClick={() => discoverThen(`profile.${theme}`, () => setPersonalizationDraft(current => ({ ...current, profile_card_theme: theme })))} type="button">
                      <span>{isMusicProfileCard(theme) ? <MusicProfileScene theme={theme} still /> : <><i /><b /></>}</span>
                      <strong>{t(label)}</strong>
                      {lock && <small>{lock}</small>}
                      <FeatureDiscoveryMarker className="appearance-catalog-new" rewardId={`profile.${theme}`} />
                    </button>;
                  })}
                </div>
              </section>
            ))}
          </div>
        </div>
      </SideDrawer>

      <SideDrawer
        className="chat-personalization-drawer"
        contentUnderToolbar
        headerAction={(
          <>
            {chatPersonalizationPanel === "bubble" && spaceFeatures.squareEnabled && (
              <OverlayIconButton className="record-medals-trigger" aria-haspopup="dialog"
                aria-label={t("recordShop.medals")} title={t("recordShop.medals")}
                onClick={() => {
                  setGlassOptionsOpen(false);
                  setChatWeatherOptionsOpen(false);
                  setChatPreviewDemoOpen(false);
                  setRecordMedalsOpen(true);
                }}>
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                  strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9" aria-hidden="true">
                  <circle cx="12" cy="9" r="6.75" />
                  <circle cx="12" cy="9" r="1.7" />
                  <path d="M7.5 14 6 21.5l6-3 6 3-1.5-7.5" />
                </svg>
              </OverlayIconButton>
            )}
            <OverlayIconButton icon="tune" aria-label={t("menu.previewScene")} title={t("menu.previewScene")}
              aria-expanded={chatPreviewDemoOpen} onClick={() => {
                setGlassOptionsOpen(false);
                setChatWeatherOptionsOpen(false);
                setChatPreviewDemoOpen(current => !current);
              }} />
            {weatherBackgroundSelected && <OverlayIconButton icon="partly_cloudy_day"
              aria-label={t("weather.options")} title={t("weather.options")} aria-expanded={chatWeatherOptionsOpen}
              onClick={(event) => {
                chatWeatherOptionsTrigger.current = event.currentTarget;
                setGlassOptionsOpen(false);
                setChatPreviewDemoOpen(false);
                setChatWeatherOptionsOpen(current => !current);
              }} />}
            {glassSelected && <OverlayIconButton icon="opacity" aria-label={t("menu.glassTransparency")} title={t("menu.glassTransparency")}
              aria-expanded={glassOptionsOpen} onClick={() => {
                setChatPreviewDemoOpen(false);
                setChatWeatherOptionsOpen(false);
                setGlassOptionsOpen(open => !open);
              }} />}
            <OverlayIconButton icon={chatBackgroundSaving || personalizationSaving ? "hourglass_top" : "check"}
              aria-label={t("common.save")} title={t("common.save")}
              disabled={chatBackgroundSaving || personalizationSaving || recordShopSelectionLocked || (
                chatBackgroundDraft === (me?.chat_background_theme ?? "default") && !chatBubbleChanged && !glassChanged
              )}
              onClick={() => void saveChatPagePersonalization()} />
          </>
        )}
        historyKey="chat-page"
        onRouteOpen={() => setChatPageDrawerOpen(true)}
        open={chatPageDrawerOpen}
        onClose={closeChatPagePersonalization}
        title={space?.official_user?.name ?? t("brand.user")}
        titleLeading={<UserAvatar className="chat-personalization-header-avatar" name={space?.official_user?.name ?? t("brand.user")} uri={space?.official_user?.avatar_uri} />}
      >
        <div className={`chat-personalization-workspace${chatPersonalizationPanel ? " is-editing" : " is-overview"}`}>
          {chatPreviewDemoOpen && <div className="chat-personalization-options">
            <section aria-label={t("menu.previewScene")}>
              <div className="chat-personalization-demo-kinds" role="listbox">
                {chatPreviewDemoKinds.map((item) => (
                  <button
                    aria-selected={chatPreviewDemoKind === item.kind}
                    className={chatPreviewDemoKind === item.kind ? "is-active" : ""}
                    key={item.kind}
                    onClick={() => setChatPreviewDemoKind(item.kind)}
                    role="option"
                    type="button"
                  >
                    <span className="material-symbols-outlined" aria-hidden="true">{item.icon}</span>
                    <span>{t(item.label)}</span>
                  </button>
                ))}
              </div>
            </section>
          </div>}
          {weatherBackgroundSelected && chatWeatherOptionsOpen && <div className="chat-personalization-options">
            <ChatWeatherOptions sample={chatWeatherPreview}
              onSample={(sample) => {
                setChatWeatherPreview(sample);
                setChatWeatherOptionsOpen(false);
                chatWeatherOptionsTrigger.current?.focus();
              }} />
          </div>}
          {glassSelected && glassOptionsOpen && <div className="chat-personalization-options glass-transparency-options">
            <label htmlFor="glass-bubble-range">{t("menu.glassTransparency")} <output>{Math.round(glassValue * 100)}%</output></label>
            <input id="glass-bubble-range" type="range" min="0" max="100" step="1" value={Math.round(glassValue * 100)}
              aria-valuetext={Math.round(glassValue * 100) + "%"} onChange={e => setGlassDraft(e.currentTarget.valueAsNumber / 100)} />
            <button type="button" onClick={() => setGlassDraft(DEFAULT_GLASS_TRANSPARENCY)}>{t("menu.glassReset")}</button>
          </div>}
          <div className="chat-personalization-preview-viewport" style={{"--glass-transparency": glassValue} as React.CSSProperties}>
            <div className="chat-personalization-preview-scale">
              <ChatsPage key={`chat-preview-${chatPreviewDemoKind}`} preview={{
                avatarName: space?.official_user?.name ?? t("brand.user"),
                avatarUri: space?.official_user?.avatar_uri,
                backgroundTheme: chatBackgroundDraft,
                backgroundUri: chatBackgroundDraft === "custom" ? me?.chat_background_uri : undefined,
                weather: chatWeatherSample(chatWeatherPreview) ?? homeWeather,
                weatherCity: weatherBackgroundSelected && chatWeatherPreview === "live" && me?.home_city ? homeCityLabel(me.home_city, language) : undefined,
                bubbleStyle: visibleBubbleStyle(personalizationDraft.chat_bubble_style),
                recordShop: recordShopStage,
                demo: { kind: chatPreviewDemoKind },
                selfOnly: true,
              }} />
            </div>
          </div>
          <div className="chat-personalization-dock">
            <div className="chat-personalization-controls">
              <div aria-label={t("menu.chatPageEditMode")} className="chat-personalization-tabs" role="tablist">
                {(["background", "bubble"] as const).map((panel) => (
                  <button
                    aria-selected={chatPersonalizationPanel === panel}
                    className={chatPersonalizationPanel === panel ? "is-active" : ""}
                    key={panel}
                    onClick={() => {
                      if (panel === "bubble" && initialBubbleRarity) setChatBubbleRarity(initialBubbleRarity);
                      setChatPersonalizationPanel((current) => current === panel ? null : panel);
                    }}
                    role="tab"
                    type="button"
                  >
                    <span className="material-symbols-outlined" aria-hidden="true">{panel === "background" ? "wallpaper" : "chat_bubble"}</span>
                    <span className="menu-update-label">{t(panel === "background" ? "menu.chatBackground" : "menu.chatBubble")}{panel === "bubble" && newBubble && <FeatureDiscoveryMarker rewardId={newBubble}/>}</span>
                  </button>
                ))}
              </div>
            </div>
          <div className={`chat-personalization-library-shell${chatPersonalizationPanel ? " is-visible" : ""}`}>
            <div className="chat-personalization-library">
              {chatPersonalizationPanel === "background" ? (
                <>
                  <div className="chat-personalization-rarity-tabs" role="tablist" aria-label={t("menu.chatBackground")}>
                    {[...backgroundRarityTabs, "custom" as const].map((rarity) => (
                      <button aria-selected={chatBackgroundRarity === rarity} className={`rarity-${rarity}${chatBackgroundRarity === rarity ? " is-active" : ""}`} key={rarity} onClick={() => setChatBackgroundRarity(rarity)} role="tab" type="button">
                        <span>{rarity === "custom" ? t("common.custom") : t(`growth.rarity.${rarity}` as TranslationKey)}</span>
                      </button>
                    ))}
                  </div>
                  <div className="chat-personalization-card-track" ref={chatBackgroundTrackRef}>
                    {chatBackgroundRarity === "custom" ? (
                      <button
                        aria-pressed={chatBackgroundDraft === "custom"}
                        className={`chat-personalization-card chat-background-choice theme-custom is-stage-focus${chatBackgroundDraft === "custom" ? " is-selected" : ""}${!canCustomizeChatBackground ? " is-preview-only" : ""}`}
                        disabled={chatBackgroundSaving || !canCustomizeChatBackground}
                        onClick={() => chatBackgroundFileInputRef.current?.click()}
                        type="button"
                      >
                        <span>{me?.chat_background_uri ? <img alt="" src={me.chat_background_uri} /> : <span className="material-symbols-outlined">add_photo_alternate</span>}</span>
                        <div className="chat-personalization-card-copy"><strong>{chatBackgroundSaving ? t("common.processing") : t("common.custom")}</strong>{!canCustomizeChatBackground ? <small>{t("menu.levelUnlock", { level: 8 })}</small> : null}</div>
                      </button>
                    ) : visibleBackgroundCatalog.map(([theme, label]) => {
                      const owned = canUseBackgroundStyle(theme as ChatBackgroundTheme);
                      return (
                        <button
                          aria-pressed={chatBackgroundDraft === theme}
                          className={`chat-personalization-card chat-background-choice theme-${theme} rarity-${rewardRarity("background", theme)}${backgroundStageKey === theme ? " is-stage-focus" : ""}${chatBackgroundDraft === theme ? " is-selected" : ""}${!owned ? " is-preview-only" : ""}`}
                          disabled={chatBackgroundSaving}
                          key={theme}
                          onClick={() => {
                            setChatBackgroundDraft(theme);
                            if (isWeatherBackgroundStyle(theme) && !me?.home_city) setHomeCityDialog("weather");
                          }}
                          type="button"
                        >
                          {isWeatherBackgroundStyle(theme) ? <span className="weather-thumbnail"><CityWeatherWallpaper theme={theme} weather={homeWeather} sample animate={false} /></span> : <span />}
                          <div className="chat-personalization-card-copy"><strong>{t(label)}</strong>{!owned ? <small>{isWeatherBackgroundStyle(theme) ? t("weather.chooseCity") : t("menu.levelUnlock", { level: rewardLevel("background", theme) })}</small> : null}</div>
                        </button>
                      );
                    })}
                  </div>
                </>
              ) : chatPersonalizationPanel === "bubble" ? (
                <>
                  <div className="chat-personalization-rarity-tabs" role="tablist" aria-label={t("menu.chatBubble")}>
                    {bubbleRarityTabs.map((rarity) => (
                      <button aria-selected={chatBubbleRarity === rarity} className={`rarity-${rarity}${chatBubbleRarity === rarity ? " is-active" : ""}`} key={rarity} onClick={() => setChatBubbleRarity(rarity)} role="tab" type="button">
                        <span>{t(`growth.rarity.${rarity}` as TranslationKey)}</span>
                      </button>
                    ))}
                  </div>
                  <div className="chat-personalization-card-track field-chat_bubble_style" ref={chatBubbleTrackRef}>
                    {chatBubbleRarity === "legendary" ? recordShopArtists.map((artist) => {
                      const name = t(`recordShop.singer.${artist}`);
                      const focused = recordShopStage?.artist === artist;
                      const owned = ownsRecordShopBubble(artist);
                      const selected = recordShopPreviewArtist === artist;
                      return (
                        <button
                          aria-pressed={selected}
                          className={`chat-personalization-card personalization-option record-shop-option rarity-legendary${!owned ? " is-preview-only" : ""}${focused ? " is-stage-focus" : ""}${selected && owned ? " is-selected" : ""}`}
                          disabled={personalizationSaving}
                          key={artist}
                          onClick={() => setRecordShopPreviewArtist(artist)}
                          type="button"
                        >
                          <i aria-hidden="true" className="record-shop-option-swatch self" data-record-shop-artist={artist}>
                            {isRecordShopReferenceArtist(artist) ? <span className="reference-bubble-swatch" data-record-reference-artist={artist}>
                              <RecordShopReferenceBubbleArt artist={artist} position="first" compact />
                            </span> : <>
                              <span className="message-bubble self record-shop-text-bubble">
                                <RecordShopBubbleArt artist={artist} />
                              </span>
                              <img alt="" src={recordShopPortraitPoster(artist, recordShopPreviews[artist].portrait)} loading="lazy" />
                            </>}
                          </i>
                          <div className="chat-personalization-card-copy"><strong>{t("recordShop.bubbleTitle", { artist: name })}</strong><small>{t(!owned ? "recordShop.claimAtShop" : artist === savedRecordShopSinger ? "recordShop.inUse" : "recordShop.claimed")}</small></div>
                        </button>
                      );
                    }) : null}
                    {visibleBubbleCatalog.map(([value, label]) => {
                      const style = value as ChatBubbleStyle;
                      const owned = canUseBubbleStyle(style);
                      const selected = !recordShopPreviewArtist && personalizationDraft.chat_bubble_style === value;
                      return (
                        <button
                          aria-pressed={selected}
                          className={`chat-personalization-card personalization-option preview-${value} rarity-${rewardRarity("bubble", value)}${!recordShopStage && bubbleStageKey === value ? " is-stage-focus" : ""}${selected ? " is-selected" : ""}${!owned ? " is-preview-only" : ""}`}
                          disabled={personalizationSaving}
                          key={value}
                          onClick={() => {
                            if (value === "liquid-glass" && newBubble) void discoverFeature(newBubble);
                            setRecordShopPreviewArtist(null);
                            setPersonalizationDraft((current) => ({ ...current, chat_bubble_style: style }));
                          }}
                          type="button"
                        >
                          <i aria-hidden="true"><span /></i>
                          <div className="chat-personalization-card-copy"><strong className={value === "liquid-glass" && newBubble ? "menu-update-label" : undefined}>{t(label)}{value === "liquid-glass" && newBubble && <FeatureDiscoveryMarker rewardId={newBubble}/>}</strong>{!owned ? <small>{bubbleUnlockLabel(style)}</small> : null}</div>
                        </button>
                      );
                    })}
                  </div>
                </>
              ) : null}
            </div>
          </div>
          </div>
          <input ref={chatBackgroundFileInputRef} accept="image/*" hidden onChange={(event) => void handleChatBackgroundChange(event)} type="file" />
        </div>
      </SideDrawer>

      <SideDrawer
        actionBusy={personalizationSaving}
        actionDisabled={personalizationDraft.avatar_frame_style === visibleAvatarFrame(me?.avatar_frame_style)}
        actionLabel={t("common.save")}
        onAction={() => void savePersonalization("frame")}
        historyKey="avatar-frames"
        onRouteOpen={() => setAvatarFrameDrawerOpen(true)}
        open={avatarFrameDrawerOpen}
        onClose={() => setAvatarFrameDrawerOpen(false)}
        title={t("menu.avatarFrame")}
      >
        <div className="personalization-editor">
          <div className="personalization-avatar-stage personalization-sticky-preview">
            <div className="personalization-avatar-orbit" aria-hidden="true" />
            <UserAvatar
              className="personalization-avatar-stage-image"
              frame={personalizationDraft.avatar_frame_style}
              name={session?.user.name ?? t("brand.user")}
              uri={me?.avatar_uri ?? session?.user.avatar_uri}
            />
            <strong>{session?.user.name ?? t("brand.user")}</strong>
            <span>{t("menu.avatarFramePreviewHint")}</span>
          </div>
          <div className="personalization-library">
            <PersonalizationCatalogControls
              onOwnershipChange={setPersonalizationOwnershipFilter}
              ownership={personalizationOwnershipFilter}
            />
            {buildPersonalizationSections(personalizationOptions.avatar_frame_style, "frame", (frame) => canUseAvatarFrame(frame as PersonalizationDTO["avatar_frame_style"])).map((section) => (
              <section className={`personalization-library-section rarity-${section.key}`} key={section.label}>
                <header><h3>{section.label}</h3><span>{section.items.length}</span></header>
                <div className="personalization-option-grid field-avatar_frame_style">
                  {section.items.map(([value, label]) => (
                    <button
                      aria-pressed={personalizationDraft.avatar_frame_style === value}
                      className={`personalization-option preview-${value} rarity-${rewardRarity("frame", value)}${personalizationDraft.avatar_frame_style === value ? " is-selected" : ""}${!canUseAvatarFrame(value as PersonalizationDTO["avatar_frame_style"]) ? " is-locked" : ""}`}
                      disabled={personalizationSaving}
                      key={value}
                      onClick={() => discoverThen(`frame.${value}`, () => {
                        setPersonalizationDraft(current => ({ ...current, avatar_frame_style: value as PersonalizationDTO["avatar_frame_style"] }));
                      })}
                      type="button"
                    >
                      <i aria-hidden="true">
                        <UserAvatar
                          className="mini-avatar personalization-option-avatar"
                          frame={value as PersonalizationDTO["avatar_frame_style"]}
                          name={session?.user.name ?? t("brand.user")}
                          uri={me?.avatar_uri ?? session?.user.avatar_uri}
                        />
                      </i>
                      <div className="personalization-item-name"><RarityIcon rarity={rewardRarity("frame", value)} /><strong>{t(label)}</strong></div>
                      <FeatureDiscoveryMarker className="appearance-catalog-new" rewardId={`frame.${value}`} />
                      {!canUseAvatarFrame(value as PersonalizationDTO["avatar_frame_style"]) ? (
                        <small>{activityAvatarFrameStyles.has(value as PersonalizationDTO["avatar_frame_style"])
                          ? t("menu.activityUnlock")
                          : t("menu.levelUnlock", { level: rewardLevel("frame", value) })}</small>
                      ) : null}
                    </button>
                  ))}
                </div>
              </section>
            ))}
          </div>
        </div>
      </SideDrawer>

      <PermissionQuotaDrawer open={permissionQuotasOpen} onOpen={() => setPermissionQuotasOpen(true)}
        onClose={() => setPermissionQuotasOpen(false)} userId={currentUserId} spaceId={session?.user.space_id} />

      {spaceFeatures.squareEnabled && <RecordMedalsDrawer open={recordMedalsOpen}
        onRouteOpen={() => { setChatPersonalizationPanel("bubble"); setRecordMedalsOpen(true); }}
        onClose={() => setRecordMedalsOpen(false)} />}
      <SideDrawer historyKey="privacy-settings" onRouteOpen={() => setPrivacyMenuOpen(true)}
        open={privacyMenuOpen} onClose={() => setPrivacyMenuOpen(false)} title={t("menu.privacySettings")} showTitle>
        <div className="detail-list menu-category-details">
          <SettingGroup>
            <SettingSelect
              key={webPushAccountRef.current}
              label={t("account.private")}
              value={me?.is_private_account ? "private" : "discoverable"}
              disabled={!me || privateAccountSaving}
              options={[
                {
                  value: "discoverable",
                  label: t("account.discoverable"),
                  description: me?.is_private_account && !phoneVerified ? t("account.bindPhoneFirst") : t("account.discoverableHint"),
                  disabled: Boolean(me?.is_private_account) && !phoneVerified,
                },
                {
                  value: "private",
                  label: t("account.privateMode"),
                  description: !me?.is_private_account && !phoneVerified
                    ? `${t("account.privateHint")} · ${t("account.bindPhoneFirst")}`
                    : t("account.privateHint"),
                  disabled: !me?.is_private_account && !phoneVerified,
                },
              ]}
              onChange={value => savePrivateAccount(value === "private")}
            />
          </SettingGroup>
          <SettingGroup>
            <SettingSelect<SquareCommentMode>
              key={webPushAccountRef.current}
              label={t("account.squareCommentMode")}
              options={[
                { value: "public", label: t("account.squareCommentPublic"), description: t("account.squareCommentPublicHint") },
                { value: "friends", label: t("account.squareCommentFriends"), description: t("account.squareCommentFriendsHint") },
              ]}
              value={squareCommentMode}
              disabled={!me || syncing}
              onChange={saveSquareCommentMode}
            />
            <SettingSelect
              label={offlineDisplay.label}
              labelAdornment={offlineDisplayDot}
              options={offlineDisplay.options}
              value={offlineDisplay.value}
              disabled={!interfacePreferencesLoaded}
              onOpen={offlineDisplay.onOpen}
              onChange={offlineDisplay.onChange}
            />
            <ActivityVisibilitySettings/>
          </SettingGroup>
        </div>
      </SideDrawer>

      <SideDrawer
        historyKey="account-security"
        onRouteOpen={() => setSecurityDrawerOpen(true)}
        open={securityDrawerOpen}
        onClose={() => {
          setSecurityDrawerOpen(false);
          if (new URLSearchParams(location.search).get("drawer") === "security") {
            navigate("/app/menu", { replace: true });
          }
        }}
        title={t("menu.accountSecurity")}
        showTitle
      >
        <div className="detail-list account-security-sections">
          <SettingGroup>
            <SettingRow onClick={() => setPasswordSheetOpen(true)} title={hasPassword ? t("password.change") : t("password.setup")} />
            <SettingRow title={t("devices.title")} onClick={() => setDevicesOpen(true)} />
            <SettingRow
              value={gestureEnabled ? t("gesture.lockAfter", { count: gestureLockAfterMinutes }) : t("common.notEnabled")}
              onClick={() => setGestureSheetOpen(true)}
              title={t("gesture.title")}
            />
          </SettingGroup>
          <SettingGroup className="account-binding-group">
            {boundBindingChannels.map((kind) => (
              <SettingRow
                className="account-binding-row"
                icon={<ContactChannelIcon kind={kind} size="compact" />}
                key={kind}
                onClick={() => openBindingChannel(kind)}
                title={bindingChannelName(kind)}
                value={bindingChannelValue(kind) || (kind === "qq" ? t("qqIdentity.boundStatus") : t("contact.boundState"))}
              />
            ))}
            {availableBindingChannels.length ? (
              <SettingRow
                className="account-bind-more-row"
                icon={<span className="material-symbols-outlined">add_link</span>}
                onClick={() => setBindMoreOpen(true)}
                title={t("contact.bindMore")}
              />
            ) : null}
          </SettingGroup>
          <SettingGroup>
            {wechatBound ? (
              <SettingRow
                onClick={beginWechatUnbind}
                title={t("wechatBinding.unbind")}
              />
            ) : null}
            <SettingRow
              disabled={accountDeleteStep === "loading"}
              onClick={() => setAccountDeleteStep("loading")}
              value={accountDeleteStep === "loading" ? t("common.loading") : undefined}
              title={t("account.delete")}
              tone="danger"
            />
          </SettingGroup>
        </div>
      </SideDrawer>

      {session && <LoginDevicesDrawer key={`devices:${session.user.user_id}`} scope={`${session.user.space_id}:${session.user.user_id}`}
        open={devicesOpen} onOpen={() => setDevicesOpen(true)} onClose={() => setDevicesOpen(false)} />}

      {canOpenDiagnostics && <SideDrawer historyKey="developer-tools" onRouteOpen={() => setDeveloperDrawerOpen(true)} onClose={() => setDeveloperDrawerOpen(false)}
        open={developerDrawerOpen} title={t("diagnostics.developerTools")} showTitle>
        <div className="detail-list account-security-sections">
          <SettingGroup>
            <SettingToggleSelect
              label={t("diagnostics.persistent")}
              checked={chatDiagnostics.debuggerVisible}
              enabledDescription={t("diagnostics.persistentHint")}
              onChange={setDebuggerVisible}
            />
          </SettingGroup>
          <p className="chat-diagnostics-section-label">{t("diagnostics.events")}</p>
          <SettingGroup>
            <SettingToggleSelect
              label={t("diagnostics.keyboard")}
              checked={chatDiagnostics.enabled}
              enabledDescription={t("diagnostics.toggleHint")}
              onChange={setChatLayoutDiagnosticsEnabled}
            />
          </SettingGroup>
          <p className="chat-diagnostics-settings-note">{t("diagnostics.privacy")}</p>
        </div>
      </SideDrawer>}

      <ActionSheet
        open={bindMoreOpen}
        title={t("contact.bindMore")}
        onClose={() => setBindMoreOpen(false)}
        actions={availableBindingChannels.map((kind) => ({ key: kind, label: bindingChannelName(kind), description: bindingChannelPurpose(kind), icon: <ContactChannelIcon kind={kind} />, onSelect: () => openBindingChannel(kind) }))}
      />

      {space?.qq_binding_available ? (
        <SideDrawer
          className="qq-identity-drawer"
          historyKey="qq-identity"
          onRouteOpen={openQqIdentity}
          open={qqIdentityOpen}
          onClose={() => {
            if (qqIdentityAction !== "idle") return;
            setQqIdentityOpen(false);
            setQqIdentityCode("");
            setQqIdentityPending(false);
          }}
          title={t("qqIdentity.title")}
        >
          <div className="binding-flow-drawer qq-identity-panel">
            {qqIdentityLoading ? (
              <ContentLoader label={t("qqIdentity.loading")} rows={2} />
            ) : (
              <>
                <section className="binding-flow-heading">
                  <ContactChannelIcon kind="qq" size="large" />
                  <div>
                    <strong>{qqIdentity?.bound ? t("qqIdentity.boundLabel") : t("qqIdentity.claimTitle")}</strong>
                    <small>{qqIdentity?.bound ? t("qqIdentity.boundHint") : t("qqIdentity.claimHint")}</small>
                  </div>
                </section>
                {!qqIdentity?.bound && qqIdentity?.email_qq ? (
                  <button className="qq-email-claim" disabled={qqIdentityAction !== "idle"} onClick={() => setQqEmailBindConfirmOpen(true)} type="button">
                    <ContactChannelIcon kind="qq" size="compact" />
                    <span><strong>{t("qqIdentity.bindFromEmail")}</strong></span>
                    <span className="material-symbols-outlined">chevron_right</span>
                  </button>
                ) : null}
                {qqIdentity?.bound && qqIdentity.qq ? (
                  <BindingSpine steps={[
                    { state: "complete", title: t("contact.step.prepareIdentity"), description: `QQ ${qqIdentity.qq}` },
                    { state: "complete", title: t("contact.step.verifyChannel"), description: t("qqIdentity.boundLabel") },
                    {
                      state: "active",
                      title: t("contact.step.bindingComplete"),
                      description: qqIdentity.verified_at ? t("qqIdentity.boundAt", { date: formatContactDate(qqIdentity.verified_at) }) : t("qqIdentity.boundHint"),
                      body: <div className="binding-flow-receipt"><span>QQ {qqIdentity.qq}</span><strong>{t("qqIdentity.boundStatus")}</strong></div>,
                    },
                  ]} />
                ) : (
                  <BindingSpine steps={[
                    {
                      state: qqIdentityPending ? "complete" : "active",
                      title: t("contact.step.prepareIdentity"),
                      description: qqIdentityPending ? `${qqIdentityValue}@qq.com` : t("qqIdentity.mailboxHint"),
                      body: (
                        <div className="binding-spine-form">
                          <label className="field-label" htmlFor="qq-identity-number">{t("qqIdentity.number")}</label>
                          <div className="qq-mailbox-field">
                            <input
                              autoComplete="off"
                              className="input"
                              id="qq-identity-number"
                              inputMode="numeric"
                              maxLength={20}
                              onChange={(event) => {
                                setQqIdentityValue(event.target.value.replace(/\D/g, "").slice(0, 20));
                                setQqIdentityCode("");
                                setQqIdentityPending(false);
                                setQqIdentityExpiresIn(0);
                              }}
                              placeholder="123456789"
                              value={qqIdentityValue}
                            />
                            <span>@qq.com</span>
                          </div>
                          <button className="button" disabled={qqIdentityAction !== "idle" || !/^\d{5,20}$/.test(qqIdentityValue) || qqIdentityCooldown > 0} onClick={() => void sendQqIdentityCode()} type="button">
                            {qqIdentityAction === "sending" ? t("common.sending") : qqIdentityCooldown > 0 ? t("auth.retryIn", { seconds: qqIdentityCooldown }) : t("qqIdentity.sendCode")}
                          </button>
                        </div>
                      ),
                    },
                    {
                      state: qqIdentityPending ? "active" : "upcoming",
                      title: t("contact.step.verifyChannel"),
                      description: qqIdentityPending && qqIdentityExpiresIn > 0 ? t("auth.validFor", { seconds: qqIdentityExpiresIn }) : t("contact.step.verifyChannelHint"),
                      body: (
                        <div className="binding-spine-form">
                          <VerificationCodeInput ariaLabel={t("recovery.code")} value={qqIdentityCode} onChange={setQqIdentityCode} />
                          <button className="button" disabled={qqIdentityAction !== "idle" || qqIdentityCode.length !== 6} onClick={() => void bindQqIdentity()} type="button">
                            {qqIdentityAction === "binding" ? t("common.processing") : t("qqIdentity.confirm")}
                          </button>
                        </div>
                      ),
                    },
                    { state: "upcoming", title: t("contact.step.bindingComplete"), description: t("qqIdentity.boundHint") },
                  ]} />
                )}
                <p className="binding-flow-note">
                  <span className="material-symbols-outlined" aria-hidden="true">info</span>
                  {t("qqIdentity.permanence")}
                </p>
              </>
            )}
          </div>
        </SideDrawer>
      ) : null}

      <AccountSwitchSheet
        key={`account-switch:${webPushAccountRef.current}`}
        open={accountSwitcherOpen}
        onClose={() => setAccountSwitcherOpen(false)}
        onSelect={(account) => void switchAccount(account)}
        switchingUserId={switchingUserId}
      />

      <SignatureSettings key={`signature:${webPushAccountRef.current}`} open={signatureOpen} onOpen={()=>setSignatureOpen(true)} value={me?.signature??session?.user.signature??''} onClose={()=>setSignatureOpen(false)} onSave={async signature=>{const account=webPushAccountRef.current;const payload=await api.updateUserSignature(signature);if(account!==webPushAccountRef.current||payload.user_id!==currentUserId)throw new Error(t('webPush.accountChanged'));setMe(current=>current?{...current,signature:payload.signature}:current);patchSessionUser({signature:payload.signature});showToast(t('signature.saved'));}}/>
      <SideDrawer historyKey="notifications" onRouteOpen={() => setChannelsDrawerOpen(true)} open={channelsDrawerOpen} onClose={() => setChannelsDrawerOpen(false)} title={t("menu.notifications")} showTitle>
        <div className="notification-routing-drawer menu-settings-section">
          {channelsDrawerOpen&&cacheScope&&<QuietHours key={cacheScope} scope={cacheScope}/>}
          <DrawerTabs label={t("menu.notifications")} value={notificationSettingsMode} onChange={setNotificationSettingsMode} items={[{ value: "type", label: t("notification.byType") }, { value: "channel", label: t("notification.byChannel") }]} />
          {!hasPassword ? <p>{t("menu.passwordReminder")}</p> : topicLoad === "failed" ? <button type="button" className="ghost-button" onClick={() => setTopicRetry(count => count + 1)}>{t("common.retry")}</button>
            : !spaceFeatures.ready || topicLoad === "busy" ? <ContentLoader label={t('common.loading')} rows={2}/> : notificationSettingsMode === "channel" ? (
            <div className="notification-routing-grid" role="tabpanel" aria-label={t("notification.byChannel")}>
              <button className="notification-channel-card is-web" onClick={openWebReminderDrawer} type="button"><span className="material-symbols-outlined">{standalonePwa ? "desktop_windows" : "language"}</span><div><strong>{standalonePwa ? t("channel.system") : t("channel.web")}</strong><small>{webReminderSummary}</small></div><span className="material-symbols-outlined">chevron_right</span></button>
              <button className="notification-channel-card is-email" onClick={() => emailVerified ? openPrefDrawer("email") : openBindingFromNotifications("email")} type="button">
                <span className="material-symbols-outlined">mail</span>
                <div><strong>{t("channel.email")}</strong><small>{emailVerified ? t("contact.boundState") : t("notification.bindInAccountSecurity")}</small></div>
                <span className="material-symbols-outlined">chevron_right</span>
              </button>
              <button className="notification-channel-card is-bark" onClick={() => instantEndpoints.length ? openPrefDrawer("bark") : openBindingFromNotifications("instant")} type="button">
                <span className="material-symbols-outlined">notifications_active</span>
                <div><strong>{t("channel.instant")}</strong><small>{instantEndpoints.length ? t("notification.instantEndpointCount", { count: instantEndpoints.length }) : t("notification.bindInAccountSecurity")}</small></div>
                <span className="material-symbols-outlined">chevron_right</span>
              </button>
            </div>
          ) : (
            <div className="notification-type-stack" role="tabpanel" aria-label={t("notification.byType")}>
              <div className="notification-channel-legend" aria-hidden="true"><span>{standalonePwa ? t("channel.system") : t("channel.web")}</span><span>{t("channel.email")}</span><span>{t("channel.instant")}</span></div>
              {orderedNotificationCategories.map(category=>({id:category.id,title:t(category.title as TranslationKey),hint:t(category.hint as TranslationKey),icon:category.icon,topics:category.topics.map(topic=>[topic,0] as [NotificationTopic,0])})).map((section) => (
                <section className="notification-type-card" key={section.title}>
                  <header><strong><span className="material-symbols-outlined" aria-hidden="true">{section.icon}</span>{section.title}</strong><small>{section.id==="research" && fromResearch ? t("lab.researchOptions") : section.hint}</small></header>
                  {section.topics.map(([topic, audience]) => {
                    const labels = Object.fromEntries(Object.entries(notificationTopicLabels).map(([key,value])=>[key,t(value as TranslationKey)]));
                    return <div className="notification-topic-row" key={`${topic}:${audience}`}><div><strong>{labels[topic]}</strong>{topic===6?<small>{t('notification.onlineChannelHint')}</small>:null}
                      {section.id==="research" && fromResearch && <small>{t(topic===8?"lab.topicTasks":topic===9?"lab.topicReports":"lab.topicProject")}</small>}
                    </div><div className="notification-topic-channels">
                      {([0, 1, 3] as Array<0 | 1 | 3>).map((channel) => <button aria-label={`${labels[topic]} · ${channel === 0 ? (standalonePwa ? t("channel.system") : t("channel.web")) : channel === 1 ? t("channel.email") : t("channel.instant")}`} aria-pressed={topicEnabled(channel, topic, audience)} className={`notification-mini-toggle${topicEnabled(channel, topic, audience) ? " is-active" : ""}`} disabled={notificationTopicsSaving || (channel === 1 && !emailVerified) || (channel === 3 && instantEndpoints.length === 0) || !topicSupported(channel, topic, audience)} key={channel} onClick={() => void toggleNotificationTopic(channel, topic, audience)} type="button"><span className="material-symbols-outlined">{channel === 0 ? (standalonePwa ? "desktop_windows" : "language") : channel === 1 ? "mail" : "notifications_active"}</span></button>)}
                    </div></div>;
                  })}
                  {section.id==="research" && fromResearch && <div className="research-channel-options">
                    <button type="button" onClick={() => emailVerified ? openPrefDrawer("email") : openBindingFromNotifications("email")}>
                      <span>{t("channel.email")}</span>
                      <small>{!emailVerified ? t("lab.setupEmail") : prefs.email.enabled ? t("lab.mailAfter", {count:prefs.email.threshold}) : t("lab.setupOff")}</small>
                      <span className="material-symbols-outlined" aria-hidden="true">chevron_right</span>
                    </button>
                    <button type="button" onClick={() => instantEndpoints.length ? openPrefDrawer("bark") : openBindingFromNotifications("instant")}>
                      <span>{t("channel.instant")}</span>
                      <small>{!instantEndpoints.length ? t("lab.setupPush") : prefs.bark.enabled ? t("lab.pushWhileAway") : t("lab.setupOff")}</small>
                      <span className="material-symbols-outlined" aria-hidden="true">chevron_right</span>
                    </button>
                  </div>}
                </section>
              ))}
            </div>
          )}
        </div>
      </SideDrawer>

      <SideDrawer
        historyKey="web-notifications"
        onRouteOpen={() => {setWebPushState('checking');setWebReminderDrawerOpen(true)}}
        open={webReminderDrawerOpen}
        onClose={() => setWebReminderDrawerOpen(false)}
        title={standalonePwa ? t("webReminder.systemTitle") : t("webReminder.title")}
      >
        <div className="detail-list">
          <div className="menu-pref-list">
            {standalonePwa && (webPushState === "checking" || webPushState === "error" || webPushState === "needs-repair") ? (
              <div className="menu-pref-row">
                <div className="row-main">
                  <strong>{t("webReminder.systemNotifications")}</strong>
                  {webPushDescription ? <div className="row-subtle">{webPushDescription}</div> : null}
                </div>
                {webPushState==='checking'||webPushSaving?<span className="web-push-checking" role="status"><span className="media-wait-spinner"/>{t(webPushSaving?'common.saving':'common.checking')}</span>:webPushState==='error'?<button className="web-push-repair" type="button" onClick={()=>{const account=webPushAccountRef.current;setWebPushState('checking');void getWebPushState(account).then(state=>{if(account===webPushAccountRef.current)setWebPushState(state)}).catch(()=>{if(account===webPushAccountRef.current)setWebPushState('error')})}}>{t('common.retry')}</button>:<div className="web-push-actions"><button className="web-push-disable" type="button" onClick={()=>void toggleWebPush(false)}>{t('webPush.disable')}</button><button className="web-push-repair" type="button" onClick={()=>void toggleWebPush()}>{t('webPush.reconnect')}</button></div>}
              </div>
            ) : standalonePwa ? (
              <SettingSelect
                label={t("webReminder.systemNotifications")}
                value={webPushState === "on" ? "on" : "off"}
                disabled={webPushSaving}
                options={[
                  { value: "on", label: t("common.enabled"), description: webPushDescription, disabled: webPushState === "unsupported" || webPushState === "denied" || webPushState === "needs-install" },
                  { value: "off", label: t("common.notEnabled") },
                ]}
                onChange={value => toggleWebPush(value === "on")}
              />
            ) : null}
            <div className="menu-pref-row">
              <div className="row-main">
                <strong>{t("webReminder.messageSound")}</strong>
              </div>
              <button
                aria-label={t("webReminder.toggleSound")}
                className={`switch ${webReminderPrefs.soundEnabled ? "active" : ""}`}
                onClick={() => void updateWebReminderPrefs({ soundEnabled: !webReminderPrefs.soundEnabled })}
                type="button"
              />
            </div>
            <div className="menu-pref-row">
              <div className="row-main">
                <strong>{t("webReminder.titleAlert")}</strong>
              </div>
              <button
                aria-label={t("webReminder.toggleTitle")}
                className={`switch ${webReminderPrefs.titleEnabled ? "active" : ""}`}
                onClick={() => void updateWebReminderPrefs({ titleEnabled: !webReminderPrefs.titleEnabled })}
                type="button"
              />
            </div>
          </div>
          {renderChannelTopicControls(0)}
        </div>
      </SideDrawer>

      <SideDrawer
        historyKey="friend-qr"
        onRouteOpen={() => setInviteDrawerOpen(true)}
        open={inviteDrawerOpen}
        onClose={() => setInviteDrawerOpen(false)}
        title={t("invite.friendQr")}
        titleAccessory={<HeaderSyncIndicator syncing={friendInviteLoading} />}
      >
        <div className="detail-list menu-share-drawer">
          {!friendInviteLoading && friendInviteQrUri ? (
            <div className="menu-share-card">
              <div className="menu-share-meta">
                <strong>{t("invite.fromUser", { name: session?.user.name ?? t("brand.user") })}</strong>
                <div className="row-subtle">{t("invite.spaceOnly", { validity: friendInviteValidityText })}</div>
              </div>
              <div className="menu-share-qr-shell">
                <div className="menu-share-qr-frame">
                  <img alt={t("invite.qrAlt")} className="menu-share-qr-image" src={friendInviteQrUri} />
                  <div className="menu-share-qr-avatar">
                    <UserAvatar className="avatar-large" name={session?.user.name ?? t("brand.user")} uri={me?.avatar_uri ?? session?.user.avatar_uri} />
                  </div>
                </div>
              </div>

              <div className="mode-switch menu-share-mode-switch">
                <button
                  className={`mode-pill ${friendInviteMode === "limited" ? "active" : ""}`}
                  aria-pressed={friendInviteMode === "limited"}
                  onClick={() => setFriendInviteMode("limited")}
                  type="button"
                >
                  {t("invite.sevenDaysCompact")}
                </button>
                <button
                  className={`mode-pill ${friendInviteMode === "permanent" ? "active" : ""}`}
                  aria-pressed={friendInviteMode === "permanent"}
                  onClick={() => setFriendInviteMode("permanent")}
                  type="button"
                >
                  {t("invite.permanentCompact")}
                </button>
              </div>
              <div className="menu-share-link-box">
                <div className="menu-share-link-text">{friendInviteLink}</div>
              </div>
              <div className="menu-share-actions">
                <button className="button" disabled={friendInviteDownloading} onClick={async () => {
                  setFriendInviteDownloading(true);
                  try {
                    await downloadFriendInviteImage({
                      link: friendInviteLink,
                      title: t("invite.fromUser", { name: session?.user.name ?? t("brand.user") }),
                      space: space?.name ?? "",
                      validity: t("invite.spaceOnly", { validity: friendInviteValidityText }),
                      label: t("invite.friendQr"),
                    });
                  } catch {
                    showToast(t("media.downloadFailed"), "error");
                  } finally {
                    setFriendInviteDownloading(false);
                  }
                }} type="button">
                  {t(friendInviteDownloading ? "common.loading" : "invite.downloadImage")}
                </button>
                <button className="button secondary" onClick={() => void copyFriendInviteLink()} type="button">
                  {t("common.copyLink")}
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </SideDrawer>

      <SideDrawer
        historyKey={`notification-channel-${prefDrawerChannel ?? "settings"}`}
        open={Boolean(prefDrawerChannel)}
        onClose={closePrefDrawers}
        title={prefDrawerChannel ? t("notification.channelSettings", { channel: channelLabel(prefDrawerChannel) }) : t("notification.settings")}
      >
        {prefDrawerChannel && activePref ? (
          <div className="menu-pref-settings-stack">
            {prefDrawerChannel === "bark" ? (
              <section className="instant-receiver-summary">
                <strong>{t("notification.instantReceivers")}</strong>
                <div className="instant-receiver-chips">
                  {instantEndpoints.map((endpoint) => (
                    <span className="instant-receiver-chip" key={endpoint.endpoint_id}>
                      <ContactChannelIcon kind={endpoint.provider} size="compact" />
                      <span><strong>{instantProviderMeta[endpoint.provider].name}</strong><small>{endpoint.masked_target}</small></span>
                    </span>
                  ))}
                </div>
              </section>
            ) : null}
            <div className="menu-pref-list">
              <div className="menu-pref-row">
                <div className="row-main">
                  <strong>{t("notification.enable")}</strong>
                  {prefDrawerChannel === "sms" ? <div className="row-subtle">{t("common.unsupported")}</div> : null}
                </div>
                <button
                  aria-label={`toggle-${prefDrawerChannel}`}
                  className={`switch ${prefDrawerChannel !== "sms" && activePref.enabled ? "active" : ""}`}
                  disabled={prefSaving || prefDrawerChannel === "sms"}
                  onClick={() => void savePreferencePatch(prefDrawerChannel, { enabled: activePref.enabled ? 0 : 1 })}
                  type="button"
                />
              </div>
              {prefDrawerChannel === "email" ? (
                <button
                  className="menu-pref-row menu-pref-row-button"
                  disabled={!activePref.enabled}
                  onClick={() => openThresholdEditor(prefDrawerChannel)}
                  type="button"
                >
                  <div className="row-main">
                    <strong>{t("notification.offlineThreshold")}</strong>
                  </div>
                  <div className="menu-pref-row-value">
                    <span>{formatThreshold(activePref.threshold)}</span>
                    <span className="material-symbols-outlined">chevron_right</span>
                  </div>
                </button>
              ) : null}
              {prefDrawerChannel === "email" || prefDrawerChannel === "bark" ? (
                <>
                  <div className={`menu-pref-row ${!activePref.enabled ? "is-disabled" : ""}`}>
                    <div className="row-main">
                      <strong>{t("notification.hideContent")}</strong>
                    </div>
                    <button
                      aria-label={`toggle-hide-content-${prefDrawerChannel}`}
                      className={`switch ${activePref.hideMessageContent ? "active" : ""}`}
                      disabled={prefSaving || !activePref.enabled}
                      onClick={() => void savePreferencePatch(prefDrawerChannel, { hide_message_content: activePref.hideMessageContent ? 0 : 1 })}
                      type="button"
                    />
                  </div>
                </>
              ) : null}
              {prefDrawerChannel === "bark" ? (
                <>
                  <div className={`menu-pref-row ${!activePref.enabled ? "is-disabled" : ""}`}>
                    <div className="row-main"><strong>{t("notification.openChatOnTap")}</strong></div>
                    <button aria-label={t("notification.toggleOpenChat")} className={`switch ${activePref.openChatOnTap ? "active" : ""}`} disabled={prefSaving || !activePref.enabled} onClick={() => void savePreferencePatch("bark", { open_chat_on_tap: activePref.openChatOnTap ? 0 : 1 })} type="button" />
                  </div>
                  <div className={`menu-pref-row ${!activePref.enabled ? "is-disabled" : ""}`}>
                    <div className="row-main"><strong>{t("notification.useSpaceLogo")}</strong></div>
                    <button aria-label={t("notification.toggleSpaceLogo")} className={`switch ${activePref.barkIconMode === 1 ? "active" : ""}`} disabled={prefSaving || !activePref.enabled} onClick={() => void savePreferencePatch("bark", { bark_icon_mode: activePref.barkIconMode === 1 ? 0 : 1 })} type="button" />
                  </div>
                  <div className={`menu-pref-row ${!activePref.enabled ? "is-disabled" : ""}`}>
                    <div className="row-main"><strong>{t("notification.useUserAvatar")}</strong></div>
                    <button aria-label={t("notification.toggleUserAvatar")} className={`switch ${activePref.barkIconMode === 2 ? "active" : ""}`} disabled={prefSaving || !activePref.enabled} onClick={() => void savePreferencePatch("bark", { bark_icon_mode: activePref.barkIconMode === 2 ? 0 : 2 })} type="button" />
                  </div>
                </>
              ) : null}
            </div>
            {renderChannelTopicControls(channelCode(prefDrawerChannel) as 1 | 2 | 3)}
          </div>
        ) : null}
      </SideDrawer>
      <SideDrawer
        historyKey={`instant-provider-${instantProviderDrawer ?? "settings"}`}
        open={Boolean(instantProviderDrawer)}
        onClose={() => !instantSaving && setInstantProviderDrawer(null)}
        title={instantProviderDrawer ? instantProviderMeta[instantProviderDrawer].name : t("channel.instant")}
      >
        {instantProviderDrawer ? (() => {
          const endpoint = instantEndpoints.find((item) => item.provider === instantProviderDrawer);
          const providerName = instantProviderMeta[instantProviderDrawer].name;
          const providerInstallLinks = instantProviderMeta[instantProviderDrawer].installLinks.filter(
            (item) => item.platforms.includes(deviceFamily),
          );
          const providerSteps: BindingSpineStep[] = endpoint ? [
            { state: "complete", title: t(`notification.guide.${instantProviderDrawer}.1.title` as TranslationKey), description: t("contact.step.credentialsSaved") },
            { state: "complete", title: t(`notification.guide.${instantProviderDrawer}.3.title` as TranslationKey), description: t("contact.step.channelVerified") },
            {
              state: "active",
              title: t("contact.step.channelConnected", { channel: providerName }),
              description: t("contact.step.instantReady"),
              body: <div className="binding-flow-receipt"><span>{endpoint.masked_target}</span><strong>{t("contact.boundState")}</strong></div>,
            },
          ] : [
            {
              state: instantVerificationId ? "complete" : "active",
              title: t(`notification.guide.${instantProviderDrawer}.1.title` as TranslationKey),
              description: instantVerificationId ? instantTarget : t(`notification.guide.${instantProviderDrawer}.1.body` as TranslationKey),
              body: (
                <div className="binding-spine-form">
                  {providerInstallLinks.length ? (
                    <div className="instant-provider-install-links">
                      {providerInstallLinks.map((link) => (
                        <a href={link.href} key={link.href} rel="noreferrer" target="_blank"><span>{t(link.labelKey)}</span><span className="material-symbols-outlined">open_in_new</span></a>
                      ))}
                    </div>
                  ) : null}
                  <label className="menu-pref-field">
                    <span>{t(`notification.providerTarget.${instantProviderDrawer}` as TranslationKey)}</span>
                    <input className="input" disabled={instantSaving} inputMode={instantProviderDrawer === "pushdeer" ? "text" : "url"} onChange={(event) => setInstantTarget(event.target.value)} placeholder={instantProviderDrawer === "bark" ? "https://api.day.app/..." : instantProviderDrawer === "ntfy" ? "https://ntfy.sh/topic" : instantProviderDrawer === "pushdeer" ? "PDU..." : "https://push.example.com"} value={instantTarget} />
                  </label>
                  {instantProviderDrawer !== "bark" ? (
                    <label className="menu-pref-field">
                      <span>{instantProviderDrawer === "gotify" ? t("notification.appToken") : instantProviderDrawer === "pushdeer" ? t("notification.pushdeerServerOptional") : t("notification.accessTokenOptional")}</span>
                      <input className="input" disabled={instantSaving} inputMode={instantProviderDrawer === "pushdeer" ? "url" : "text"} onChange={(event) => setInstantSecret(event.target.value)} placeholder={instantProviderDrawer === "pushdeer" ? "https://push.example.com" : undefined} type={instantProviderDrawer === "pushdeer" ? "url" : "password"} value={instantSecret} />
                    </label>
                  ) : null}
                  {instantProviderDrawer === "pushdeer" ? <p className="instant-provider-caution">{t("notification.pushdeerMaintenanceNote")}</p> : null}
                  <button className="button" disabled={instantSaving || !instantTarget.trim() || (instantProviderDrawer === "gotify" && !instantSecret.trim())} onClick={() => void sendInstantCode()} type="button">{t("notification.sendTestCode")}</button>
                </div>
              ),
            },
            {
              state: instantVerificationId ? "active" : "upcoming",
              title: t("contact.step.verifyReceiver"),
              description: instantVerificationId ? t("notification.enterReceiverCode") : t(`notification.guide.${instantProviderDrawer}.3.body` as TranslationKey),
              body: (
                <div className="binding-spine-form">
                  <VerificationCodeInput ariaLabel={t("notification.enterReceiverCode")} disabled={instantSaving} onChange={setInstantCode} value={instantCode} />
                  <button className="button" disabled={instantSaving || instantCode.length !== 6} onClick={() => void bindInstantEndpoint()} type="button">{t("common.done")}</button>
                </div>
              ),
            },
            { state: "upcoming", title: t("contact.step.channelConnected", { channel: providerName }), description: t("contact.step.instantReady") },
          ];
          return (
            <div className="binding-flow-drawer instant-provider-drawer">
              <section className="binding-flow-heading">
                <ContactChannelIcon kind={instantProviderDrawer} size="large" />
                <div><strong>{endpoint ? t("contact.manageChannel", { channel: providerName }) : t("notification.connectProvider", { provider: providerName })}</strong><small>{t(`notification.providerHint.${instantProviderDrawer}` as TranslationKey)}</small></div>
              </section>
              <BindingSpine steps={providerSteps} />
              {endpoint ? (
                <div className="binding-management-footer">
                  <button className="danger-button" disabled={instantSaving} onClick={() => void removeInstantEndpoint(endpoint)} type="button">{t("contact.removeReceiver")}</button>
                </div>
              ) : null}
            </div>
          );
        })() : null}
      </SideDrawer>

      <SideDrawer
        historyKey={`contact-binding-${authSheetChannel ?? "channel"}`}
        open={Boolean(authSheetChannel && authSheetChannel !== "bark")}
        title={authSheetChannel && authSheetChannel !== "bark" ? (channelVerified(me, authSheetChannel) ? t("contact.manageChannel", { channel: bindingChannelName(authSheetChannel) }) : authSheetChannel === "email" ? t("contact.verifyEmail") : t("contact.bindPhone")) : t("contact.bindContact")}
        onClose={closeAuthSheet}
      >
        {authSheetChannel && authSheetChannel !== "bark" ? (() => {
          const contactChannel = authSheetChannel;
          const bound = channelVerified(me, contactChannel);
          const channelName = bindingChannelName(contactChannel);
          const contactSteps: BindingSpineStep[] = bound ? [
            { state: "complete", title: t("contact.step.addContact", { channel: channelName }), description: maskContactValue(contactChannel, contactValue(contactChannel)) },
            { state: "complete", title: t("contact.step.verifyChannel"), description: t("contact.step.channelVerified") },
            {
              state: "active",
              title: t("contact.step.bindingComplete"),
              description: bindingChannelPurpose(contactChannel),
              body: <div className="binding-flow-receipt"><span>{maskContactValue(contactChannel, contactValue(contactChannel))}</span><strong>{t("contact.boundState")}</strong></div>,
            },
          ] : [
            {
              state: authPending ? "complete" : "active",
              title: t("contact.step.addContact", { channel: channelName }),
              description: authPending ? authTarget : bindingChannelPurpose(contactChannel),
              body: (
                <div className="binding-spine-form">
                  <label className="field-label">{contactChannel === "email" ? t("contact.emailAddress") : t("contact.phoneNumber")}</label>
                  <input
                    className="input"
                    autoComplete={contactChannel === "email" ? "email" : "tel"}
                    inputMode={contactChannel === "email" ? "email" : "tel"}
                    maxLength={contactChannel === "sms" ? 24 : undefined}
                    placeholder={contactChannel === "email" ? "you@sermo.space" : "+86 138 0000 0000"}
                    value={authTarget}
                    onChange={(event) => { setAuthTarget(event.target.value); setAuthCode(""); setAuthPending(false); setAuthExpiresIn(0); }}
                  />
                  <button className="button" disabled={authActionState === "sending" || !authTarget.trim() || authCooldown > 0} onClick={() => void sendAuthCode()} type="button">
                    {authActionState === "sending" ? t("common.sending") : authCooldown > 0 ? t("auth.retryIn", { seconds: authCooldown }) : t("auth.sendCode")}
                  </button>
                </div>
              ),
            },
            {
              state: authPending ? "active" : "upcoming",
              title: t("contact.step.verifyChannel"),
              description: authPending && authExpiresIn > 0 ? t("auth.codeValidFor", { seconds: authExpiresIn }) : t("contact.step.verifyChannelHint"),
              body: (
                <div className="binding-spine-form">
                  <VerificationCodeInput ariaLabel={t("recovery.code")} value={authCode} onChange={setAuthCode} />
                  <button className="button" disabled={authActionState === "binding" || authCode.length !== 6} onClick={() => void bindAuthChannel()} type="button">
                    {authActionState === "binding" ? t("common.processing") : contactChannel === "email" ? t("contact.confirmVerify") : t("contact.confirmBind")}
                  </button>
                </div>
              ),
            },
            { state: "upcoming", title: t("contact.step.bindingComplete"), description: bindingChannelPurpose(contactChannel) },
          ];
          return (
            <div className="binding-flow-drawer">
              <section className="binding-flow-heading">
                <ContactChannelIcon kind={contactChannel} size="large" />
                <div><strong>{bound ? t("contact.manageChannel", { channel: channelName }) : t("contact.connectChannel", { channel: channelName })}</strong><small>{bindingChannelPurpose(contactChannel)}</small></div>
              </section>
              <BindingSpine steps={contactSteps} />
              {bound && contactChannel === "email" && qqIdentity?.email_qq && !qqIdentity.bound && space?.qq_binding_available ? (
                <button className="qq-email-claim" disabled={qqIdentityAction !== "idle"} onClick={() => setQqEmailBindConfirmOpen(true)} type="button">
                  <ContactChannelIcon kind="qq" size="compact" />
                  <span><strong>{t("qqIdentity.bindFromEmail")}</strong></span>
                  <span className="material-symbols-outlined">chevron_right</span>
                </button>
              ) : null}
              {bound ? (
                <div className="binding-management-footer">
                  <div className="binding-contact-history">
                    <span>{t("contact.lastUnbound")}</span>
                    <strong>{formatContactDate(contactUnboundAt(contactChannel))}</strong>
                    {contactUnbindAvailableAt(contactChannel) && contactUnbindAvailableAt(contactChannel)! > Date.now() ? <small>{t("contact.canUnbindAfter", { date: formatContactDate(contactUnbindAvailableAt(contactChannel)! / 1000) })}</small> : null}
                  </div>
                  <button className="danger-button" disabled={Boolean(contactUnbindAvailableAt(contactChannel) && contactUnbindAvailableAt(contactChannel)! > Date.now())} onClick={() => openUnbindConfirm(contactChannel)} type="button">{t("contact.unbind")}</button>
                </div>
              ) : null}
            </div>
          );
        })() : null}
      </SideDrawer>
      <BottomSheet
        bodyClassName="contact-sheet-body"
        className="contact-bottom-sheet"
        open={unbindVerifyOpen}
        title={t("contact.verifyCurrent", { channel: unbindChannel ? contactLabel(unbindChannel) : t("contact.method") })}
        onClose={() => {
          if (unbindState !== "idle") return;
          setUnbindVerifyOpen(false);
          setUnbindChannel(null);
        }}
      >
        {unbindChannel && unbindChannel !== "bark" ? (
          <div className="simple-form contact-sheet-form">
            <div className="menu-unbind-current">
              <span>{t("contact.currentBinding")}</span>
              <strong>{maskContactValue(unbindChannel, contactValue(unbindChannel))}</strong>
            </div>
            <button
              className="secondary-button contact-flow-primary"
              disabled={unbindState !== "idle" || unbindCooldown > 0}
              onClick={() => void sendUnbindCode()}
              type="button"
            >
              {unbindState === "sending" ? t("common.sending") : unbindCooldown > 0 ? t("auth.retryIn", { seconds: unbindCooldown }) : t("auth.sendCode")}
            </button>
            <label className="field-label">{t("recovery.code")}</label>
            <VerificationCodeInput ariaLabel={t("recovery.code")} value={unbindCode} onChange={setUnbindCode} />
            <button
              className="danger-button contact-flow-primary"
              disabled={unbindState !== "idle" || unbindCode.length !== 6}
              onClick={() => void submitUnbind()}
              type="button"
            >
              {unbindState === "removing" ? t("contact.unbinding") : t("contact.confirmUnbind")}
            </button>
          </div>
        ) : null}
      </BottomSheet>
      <BottomSheet
        bodyClassName="menu-security-sheet-body"
        className="contact-bottom-sheet password-change-sheet"
        open={passwordSheetOpen}
        title={hasPassword ? t("password.change") : t("password.setup")}
        onClose={() => {
          if (passwordSaving) return;
          setPasswordSheetOpen(false);
        }}
      >
        {passwordSheetOpen ? <PasswordChangeForm onBusy={setPasswordSaving} onChanged={(payload) => {
          if (payload.auth && session) {
            setSession({ accessToken: payload.auth.auth, refreshToken: payload.auth.refresh,
              user: { ...session.user, ...payload.auth.data, has_password: payload.has_password } });
          } else patchSessionUser({ has_password: payload.has_password });
          setMe((current) => current ? { ...current, has_password: payload.has_password } : current);
          setPasswordSaving(false);
          setPasswordSheetOpen(false);
          setSecurityDrawerOpen(false);
          showToast(hasPassword ? t("password.updated") : t("password.set"));
          void api.getNotificationPrefs().then((rows) => setPrefs(mapPrefs(rows))).catch(() => {});
        }} /> : null}
      </BottomSheet>
      {gestureSheetOpen ? (
        <GestureSetupPanel
          scope={gestureScope}
          canEnable={emailVerified}
          preference={gesturePreference}
          autoLockMinutes={gestureLockAfterMinutes}
          onClose={() => setGestureSheetOpen(false)}
          onChanged={setGesturePreference}
        />
      ) : null}
      <AvatarPresetDialog
        currentAvatarUri={me?.avatar_uri ?? session?.user.avatar_uri}
        displayName={session?.user.name ?? t("brand.user")}
        onClose={() => setAvatarDialogOpen(false)}
        onRouteOpen={() => setAvatarDialogOpen(true)}
        customUploadEnabled={canUploadCustomAvatar && hasPassword}
        customUploadHint={!canUploadCustomAvatar ? t("avatar.unlockAtLevel", { level: 4 }) : t("avatar.setPasswordToUpload")}
        onRequestCustomUpload={() => requestCustomAvatarUpload()}
        onRequestOriginalUpload={avatarOriginalFileAccept(navigator.userAgent, navigator.platform, navigator.maxTouchPoints) === 'application/octet-stream' ? () => requestCustomAvatarUpload(true) : undefined}
        onSave={savePresetAvatar}
        open={avatarDialogOpen}
        saving={avatarSaving}
      />
      <input
        ref={avatarFileInputRef}
        accept={AVATAR_IMAGE_ACCEPT}
        hidden
        onChange={(event) => void handleCustomAvatarChange(event)}
        type="file"
      />
      <input ref={avatarOriginalFileInputRef} accept={avatarOriginalFileAccept(navigator.userAgent, navigator.platform, navigator.maxTouchPoints)} hidden onChange={(event) => void handleCustomAvatarChange(event)} type="file" />
      <AvatarCropDialog file={avatarCropFile} busy={avatarSaving} onClose={() => { avatarSelectionRef.current++; setAvatarCropFile(null); }} onConfirm={saveCroppedAvatar} onRequestOriginal={() => avatarOriginalFileInputRef.current?.click()} />
      <InputDialog
        busy={basicEditSaving}
        confirmDisabled={!basicEditValue.trim() || basicEditValue.trim() === nickname}
        confirmLabel={t("profile.saveNickname")}
        maxLength={MAX_NICKNAME_LENGTH}
        description={t("profile.nicknameLengthHint", { count: MAX_NICKNAME_LENGTH })}
        beforeInput={basicEditError ? <p className="profile-setting-error" role="alert">{basicEditError}</p> : undefined}
        onChange={value => { setBasicEditValue(value); setBasicEditError(""); }}
        onClose={() => setBasicEditField(null)}
        onConfirm={() => void confirmBasicEdit()}
        open={basicEditField === "name" && !basicEditRestriction}
        placeholder={t("profile.nicknamePlaceholder")}
        title={t("profile.editNickname")}
        value={basicEditValue}
      />
      {basicEditField && basicEditRestriction && <ConfirmDialog open
        title={t(basicEditField === "name" ? "profile.nickname" : basicEditField === "signature" ? "signature.title" : "profile.welcomeMessages")}
        confirmLabel={t(basicEditRestriction.needsPassword ? "password.setupNow" : "common.done")}
        showCancelButton={Boolean(basicEditRestriction.needsPassword)}
        onClose={() => setBasicEditField(null)}
        onConfirm={() => {
          setBasicEditField(null);
          if (basicEditRestriction.needsPassword) setSecurityDrawerOpen(true);
        }}>
        <div className="profile-setting-overview">
          <p className="profile-setting-current">{basicEditField === "name" ? nickname : basicEditField === "signature" ? signature || t("signature.unset") : welcomeSummary}</p>
          <ProfileChangeNotice availableAt={basicEditRestriction.availableAt}>{basicEditRestriction.message}</ProfileChangeNotice>
        </div>
      </ConfirmDialog>}
      <WelcomeMessageEditor
        avatarCacheKey={me?.avatar_cache_key}
        avatarFrameStyle={me?.avatar_frame_style ?? session?.user.avatar_frame_style}
        avatarUri={me?.avatar_uri ?? session?.user.avatar_uri}
        backgroundTheme={me?.chat_background_theme ?? session?.user.chat_background_theme}
        backgroundUri={me?.chat_background_uri ?? session?.user.chat_background_uri}
        bubbleStyle={me?.chat_bubble_style ?? session?.user.chat_bubble_style}
        isPermanentVip={me?.is_permanent_vip ?? session?.user.is_permanent_vip}
        name={session?.user.name ?? t("brand.user")}
        onClose={() => setWelcomeEditorOpen(false)}
        onSaved={(payload) => {
          setMe((current) => current ? { ...current, welcome_message_count: payload.messages.length } : current);
        }}
        open={welcomeEditorOpen}
        userId={session?.user.user_id ?? -1}
      />
      <ConfirmDialog
        danger
        open={wechatUnbindStep === "intro"}
        title={t("wechatBinding.confirmTitle")}
        description={t("wechatBinding.confirmHint")}
        confirmLabel={t("wechatBinding.continue")}
        onClose={() => setWechatUnbindStep(null)}
        onConfirm={() => setWechatUnbindStep("verify")}
      />
      <InputDialog
        busy={wechatUnbindSaving}
        confirmLabel={t("wechatBinding.confirm")}
        onChange={setWechatUnbindPassword}
        onClose={() => setWechatUnbindStep(null)}
        onConfirm={() => void unbindWechat()}
        open={wechatUnbindStep === "verify"}
        placeholder={t("password.currentPlaceholder")}
        title={t("password.verifyCurrent")}
        type="password"
        value={wechatUnbindPassword}
      />
      <ConfirmDialog
        danger
        open={accountDeleteStep === "intro"}
        title={t("account.deleteConfirmTitle")}
        description={graceDays ? t("account.deletionProtection", { days: graceDays }) : t("account.deleteConfirmHint")}
        confirmLabel={t("account.continueDelete")}
        onClose={() => setAccountDeleteStep(null)}
        onConfirm={() => {
          setAccountDeleteInput("");
          setAccountDeleteStep("verify");
        }}
      />
      <InputDialog
        busy={accountDeleteSaving}
        confirmLabel={t("common.next")}
        onChange={setAccountDeleteInput}
        onClose={() => setAccountDeleteStep(null)}
        onConfirm={confirmAccountDeleteInput}
        open={accountDeleteStep === "verify"}
        placeholder={deletionPolicy?.password ? t("password.currentPlaceholder") : t("account.nicknameConfirmPlaceholder", { name: deletionPolicy?.name ?? "" })}
        title={deletionPolicy?.password ? t("password.verifyCurrent") : t("account.nicknameConfirm")}
        type={deletionPolicy?.password ? "password" : "text"}
        value={accountDeleteInput}
      />
      <AlertDialog
        danger
        busy={accountDeleteSaving}
        open={accountDeleteStep === "final"}
        title={t("account.finalConfirm")}
        description={graceDays ? t("account.deletionFinal", { days: graceDays }) : t("account.finalDeleteHint")}
        confirmLabel={graceDays ? t("account.requestDeletion") : t("account.confirmDelete")}
        onClose={() => {
          if (!accountDeleteSaving) setAccountDeleteStep(null);
        }}
        onConfirm={() => void deleteAccount()}
      />
      {prefEditor ? (
        <div
          className="dialog-backdrop notification-editor-backdrop"
          onClick={() => {
            if (!prefEditorSaving) setPrefEditor(null);
          }}
          role="presentation"
        >
          <section
            aria-modal="true"
            className="notification-editor-dialog"
            onClick={(event) => event.stopPropagation()}
            role="dialog"
          >
            <div className="notification-editor-heading">
              <div>
                <h2>{t("notification.offlineThreshold")}</h2>
                <p>{t("notification.thresholdHint")}</p>
              </div>
              <OverlayIconButton icon="close" disabled={prefEditorSaving} onClick={() => setPrefEditor(null)} aria-label={t("common.close")} />
            </div>
            <div className="notification-threshold-editor">
              <strong>{formatThreshold(Number(prefEditorValue))}</strong>
              <div className="notification-threshold-options" role="group" aria-label={t("notification.offlineThreshold")}>
                {prefs[prefEditor.channel].thresholdOptions.map((threshold) => (
                  <button
                    aria-pressed={Number(prefEditorValue) === threshold}
                    className={Number(prefEditorValue) === threshold ? "is-selected" : ""}
                    disabled={prefEditorSaving}
                    key={threshold}
                    onClick={() => setPrefEditorValue(String(threshold))}
                    type="button"
                  >
                    {formatThreshold(threshold)}
                  </button>
                ))}
              </div>
            </div>
            <div className="notification-editor-actions">
              <button className="ghost-button" disabled={prefEditorSaving} onClick={() => setPrefEditor(null)} type="button">{t("common.cancel")}</button>
              <button className="button" disabled={prefEditorSaving} onClick={() => void savePreferenceEditor()} type="button">
                {prefEditorSaving ? t("common.savingPlain") : t("common.save")}
              </button>
            </div>
          </section>
        </div>
      ) : null}
      <ConfirmDialog
        busy={qqIdentityAction === "binding"}
        open={qqEmailBindConfirmOpen}
        title={t("qqIdentity.bindFromEmailConfirmTitle")}
        description={t("qqIdentity.bindFromEmailConfirmHint", { qq: qqIdentity?.email_qq ?? "" })}
        confirmLabel={t("qqIdentity.bindFromEmailConfirm")}
        onClose={() => {
          if (qqIdentityAction === "binding") return;
          setQqEmailBindConfirmOpen(false);
        }}
        onConfirm={() => void bindQqIdentityFromVerifiedEmail()}
      />
      <ConfirmDialog
        busy={unbindState === "removing"}
        danger
        open={unbindConfirmOpen}
        title={t("contact.unbindConfirmTitle", { channel: unbindChannel ? contactLabel(unbindChannel) : t("contact.method") })}
        description={
          unbindChannel === "sms"
            ? t("contact.phoneUnbindConfirm")
            : unbindChannel === "email"
              ? t("contact.emailUnbindConfirm")
              : t("contact.barkUnbindConfirm")
        }
        confirmLabel={unbindChannel === "bark" ? t("contact.confirmUnbind") : t("contact.continueVerify")}
        onClose={() => {
          if (unbindState === "removing") return;
          setUnbindConfirmOpen(false);
          setUnbindChannel(null);
        }}
        onConfirm={() => void confirmUnbind()}
      />
      <ConfirmDialog
        open={passwordReminderOpen}
        title={t("password.setupFirstTitle")}
        description={passwordReminderDescription}
        confirmLabel={t("password.setupNow")}
        onClose={() => setPasswordReminderOpen(false)}
        onConfirm={() => {
          setPasswordReminderOpen(false);
          setSecurityDrawerOpen(true);
        }}
      />
      <ConfirmDialog
        danger
        open={leaveConfirmOpen}
        title={t("space.leaveConfirmTitle")}
        description={t("space.leaveConfirmHint")}
        confirmLabel={t("space.confirmLeave")}
        onClose={() => setLeaveConfirmOpen(false)}
        onConfirm={() => {
          setLeaveConfirmOpen(false);
          void leave();
        }}
      />
      <ConfirmDialog open={otherAccountConfirmOpen} title={t('pwa.otherAccount')} description={t('pwa.otherAccountConfirm')} confirmLabel={t('pwa.otherAccountContinue')} onClose={()=>setOtherAccountConfirmOpen(false)} onConfirm={()=>{setOtherAccountConfirmOpen(false);window.location.assign(new URL('/pwa?choose=1',window.location.origin).toString())}}/>
      <AsyncErrorDialog message={error ?? ""} onClose={() => setError(null)} open={Boolean(error)} />
    </AppChrome>
  );
}
