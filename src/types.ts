import type { MusicProfileCardTheme } from "./lib/musicProfileCards";

export type NotificationChannel = "email" | "sms" | "bark";
export type FriendTab = "incoming" | "outgoing" | "accepted";
export type AppViewState = "idle" | "loading" | "ready" | "error";
export type MessageMediaKind = "image" | "video" | "audio" | "file";
export type ChatMuteDuration = "10s" | "2m" | "10m" | "1h" | "6h" | "1d" | "7d" | "permanent";

export interface ChatMuteState {
  active: boolean;
  permanent: boolean;
  muted_until: number | null;
  scope?: "group" | "global" | null;
}
export type MessageKind = "text" | "image" | "flash_image" | "video" | "audio" | "file" | "location" | "map_access" | "statement" | "sticker" | "system" | "official_notice" | "submission_invite" | "chronelle_invite" | "weather_city_request" | "forward_bundle" | "activity" | "voice_call" | "profile" | "research_task" | "research_comment" | "research_reply" | "unsupported";
export type LinkPreviewStatus = "none" | "pending" | "ready" | "failed";

export interface ApiEnvelope<T> {
  identifier: string;
  message: string;
  user_message?: string;
  body: T;
}

export interface AnonymousPersona {
  id: string;
  nickname: string;
  nickname_en: string;
  hue: number;
}

export interface AnonymousPersonaLease {
  persona: AnonymousPersona;
  token: string;
  expires_at: number;
}

export interface TinyUserDTO {
  birthday_until?: number | null;
  signature?: string;
  growth_honor?: GrowthHonorDTO | null;
  growth_level_name?: string;
  founder_medal_years?: number[];
  explorer_badge_years?: number[];
  user_id: number;
  name: string;
  official?: boolean;
  operator?: boolean;
  avatar_type?: "preset" | "custom";
  avatar_uri?: string;
  avatar_cache_key?: string;
  is_permanent_vip?: boolean;
  permanent_vip_slot?: number | null;
  show_self_avatar?: boolean;
  chat_bubble_style?: ChatBubbleStyle;
  chat_background_theme?: ChatBackgroundTheme;
  chat_background_uri?: string;
  avatar_frame_style?: AvatarFrameStyle;
  profile_card_theme?: ProfileCardTheme;
  growth_level?: number;
  anonymous?: boolean;
  anonymous_persona?: AnonymousPersona;
  external_identity?: {
    provider: "qq";
    identifier: string;
  };
  group_chat_mute?: ChatMuteState;
}

export type PublicPresence = "online" | "offline" | "busy" | "gaming";

export interface UserDTO extends TinyUserDTO {
  joined_at?: number;
  submission_role?: SubmissionRole | null;
  is_alive: boolean;
  verified: boolean;
  last_heartbeat: number;
  last_active_bucket?: "day";
  presence_status?: PublicPresence;
  plaza_greeting?: string;
  growth_level?: number;
  growth_level_name?: string;
  is_deleted?: boolean;
  has_removal_residue?: boolean;
  responded_at?: number | null;
  name_pinyin?: string | null;
  email_verified_at: number | null;
  phone_verified_at: number | null;
}

export type SpaceJoinMode = "open" | "invite" | "approval";
export type SpaceJoinStatus = "pending" | "approved" | "rejected" | "joined";
export interface SpaceJoinReceipt {
  name: string;
  status: SpaceJoinStatus;
  created_at: number;
}
export interface SpaceJoinApplication extends SpaceJoinReceipt {
  id: number;
  note: string;
  reviewed_at: number | null;
}
export interface SpaceAdmissionSettings {
  mode: SpaceJoinMode;
  invite_code: string | null;
}

export interface SpaceDTO {
  join_mode?: SpaceJoinMode;
  site_theme?: 'default' | 'qixi-2026' | 'christmas-2026';
  qixi_theme_granted?: boolean;
  christmas_theme_granted?: boolean;
  christmas_theme_enabled?: boolean;
  annual_recap_available?: boolean;
  annual_recap_granted?: boolean;
  annual_recap_enabled?: boolean;
  qixi_theme_enabled?: boolean;
  space_id: number;
  name: string;
  slug: string;
  email: string;
  email_verified_at: number | null;
  official_user?: TinyUserDTO | null;
  group_square_enabled?: boolean;
  chat_enabled?: boolean;
  space_group_enabled?: boolean;
  square_free_post_enabled?: boolean;
  submission_enabled?: boolean;
  research_enabled?: boolean;
  square_explore_enabled?: boolean;
  qq_binding_granted?: boolean;
  qq_binding_enabled?: boolean;
  qq_binding_available?: boolean;
  oauth_developer_available?: boolean;
  oauth_developer_eligible?: boolean;
  oauth_developer_granted?: boolean;
  oauth_developer_enabled?: boolean;
  unverified_group_policy?: 0 | 1 | 2;
  member_limit?: number | null;
  verification_tier?: "email" | "phone" | "identity";
  tier_member_limit?: number;
  effective_member_limit?: number;
  admin_phone?: string;
  admin_phone_verified_at?: number | null;
  identity_submitted_at?: number | null;
  identity_verified_at?: number | null;
  level_names?: string[];
  created_at?: number;
}

export interface UserGrowthDTO {
  score: number;
  score_level?: number;
  effective_level?: number;
  level: number;
  acknowledged_level?: number;
  pending_level?: number | null;
  report_available?: boolean;
  pending_founder_medal_years?: number[];
  founder_medal_points?: number;
  name: string;
  next_score: number | null;
  progress: number;
  privileges: string[];
  level_cap?: number;
  level_cap_reason?: string;
  recent_events?: Array<{
    key: string;
    category: "daily" | "weekly" | "explore" | "social" | "security" | "achievement" | "vip";
    title: string;
    points: number;
    created_at: number;
  }>;
  daily?: {
    earned: number;
    limit: number;
  };
  weekly?: {
    earned: number;
    limit: number;
  };
  milestones?: Array<{
    key: string;
    category: "explore" | "social" | "security";
    title: string;
    points: number;
    earned: boolean;
  }>;
  levels?: Array<{
    level: number;
    name: string;
    score: number;
    unlocks: string[];
    rewards: GrowthRewardDTO[];
    unlocked: boolean;
  }>;
  capabilities?: Record<string, {
    required_level: number;
    available: boolean;
  }>;
}

export interface GrowthHonorDTO {
  level: number;
  name: string;
  earned_at?: number;
}

export interface GrowthReportDTO {
  level: number; name: string; score: number; joined_at: number; days_together: number; record_count: number;
  categories: Array<{ category: string; points: number; count: number }>;
  activity: Array<{ date: string; count: number }>;
  milestones: Array<{ key: string; title: string; points: number; earned: boolean }>;
  recent_events: Array<{ key: string; title: string; points: number; created_at: number }>;
}

export interface FeatureDiscoveryDTO {
  reward_id: string;
  capability_key: string;
  required_level: number;
  title: string;
  destination: string;
  is_new: boolean;
}

export interface FeatureDiscoveryStatusDTO {
  features: FeatureDiscoveryDTO[];
  pending_count: number;
}

export interface GrowthRewardDTO {
  id: string;
  level: number;
  category: "capability" | "background" | "bubble" | "frame" | "identity" | "profile";
  title: string;
  title_key?: string;
  description_key?: string;
  rarity: "common" | "uncommon" | "rare" | "epic" | "legendary";
  asset_key?: string | null;
  capability_key?: string | null;
  implementation_status: "live" | "partial" | "planned" | "available";
  preview_kind?: "live" | "image" | "before_after" | "collection";
  destination?: string;
  vip_exclusive?: boolean;
  vip_access?: "exclusive" | "early_preview" | "level_or_vip" | null;
}

export type SquareCommentMode = "public" | "friends";

export interface AccessPayload {
  signature?: string;
  avatar_cache_key?: string;
  user_id: number;
  name: string;
  space_id: number;
  has_password?: boolean;
  official?: boolean;
  operator?: boolean;
  verified?: boolean;
  avatar_type?: "preset" | "custom";
  avatar_uri?: string;
  growth_level?: number;
  email?: string | null;
  phone?: string | null;
  last_heartbeat?: number;
  email_verified_at?: number | null;
  phone_verified_at?: number | null;
  email_unbound_at?: number | null;
  phone_unbound_at?: number | null;
  is_private_account?: boolean;
  square_comment_mode?: SquareCommentMode;
  is_permanent_vip?: boolean;
  show_self_avatar?: boolean;
  chat_bubble_style?: ChatBubbleStyle;
  chat_background_theme?: ChatBackgroundTheme;
  chat_background_uri?: string;
  avatar_frame_style?: AvatarFrameStyle;
  expire?: number;
  time?: number;
  type?: string;
  language?: string;
  language_preference?: import("./lib/i18n").SupportedLanguage | "system";
}

export interface UserMeDTO extends UserDTO {
  deletion_grace_days?: number;
  home_city?: import("./lib/cityWeather").HomeCity | null;
  has_password: boolean;
  square_comment_mode?: SquareCommentMode;
  official?: boolean;
  language?: string;
  language_preference?: import("./lib/i18n").SupportedLanguage | "system";
  welcome_message_count?: number;
  email?: string | null;
  phone?: string | null;
  email_unbound_at?: number | null;
  phone_unbound_at?: number | null;
  is_private_account: boolean;
  is_permanent_vip?: boolean;
  permanent_vip_campaign?: PermanentVipCampaignDTO;
  resource_inventory?: UserResourceInventoryDTO[];
  record_shop_bubbles?: { claimed: RecordShopDecoration["artist"][]; equipped: RecordShopDecoration["artist"] | "" };
  growth?: UserGrowthDTO;
  plaza_greeting?: string;
  name_changed_at?: number | null;
  nickname_change?: {
    interval_days: number | null;
    available_at: number | null;
  };
  chat_background_theme?: ChatBackgroundTheme;
  chat_background_uri?: string;
  city_bubble_styles?: ChatBubbleStyle[];
}

export interface QQIdentityDTO {
  available: boolean;
  bound: boolean;
  qq: string | null;
  verified_at: number | null;
  email_qq: string | null;
}

export interface UserResourceInventoryDTO {
  resource_type: "background" | "bubble" | "frame" | "identity" | "vip" | "profile";
  reward_id: string;
  resource_key: string;
  source: "growth" | "vip_campaign" | "system";
  source_reference: string;
  metadata: Record<string, unknown>;
  acquired_at: number;
}

export type ChatBubbleStyle = "default" | "comic" | "vip" | "niko" | "fufu" | "baxian-lv" | "baxian-zhongli" | "baxian-he" | "zen" | "hero" | "dragon" | "bauhaus" | "mosaic" | "typewriter" | "newspaper" | "receipt" | "city-jdz" | "city-shanghai" | "city-nyc" | "city-beijing" | "explorer-ai" | "liquid-glass";
export type ChatBackgroundTheme = "default" | "paper" | "mint" | "comic" | "bauhaus" | "dragon" | "zen" | "mosaic" | "newsprint" | "aurora-sky" | "hologram" | "frienden-night" | "frienden-garden" | "starry-night" | "noir-film" | "explorer-duality" | "custom"
  | import("./lib/cityWeather").WeatherStyle | import("./lib/cityWeather").WeatherBackgroundStyle;
export type AvatarFrameStyle = "none" | "orbit" | "aurora" | "polaroid" | "papercut" | "mechanical" | "niko-run" | "fufu-wave" | "spider-web" | "explorer-conan";
export type ProfileCardTheme = "default" | "classic" | "level-12" | "vip" | "spider-city" | "explorer-romance" | MusicProfileCardTheme;
export interface PersonalizationDTO {
  chat_bubble_style: ChatBubbleStyle;
  avatar_frame_style: AvatarFrameStyle;
  show_self_avatar: boolean;
  profile_card_theme?: ProfileCardTheme;
  record_shop_singer?: RecordShopDecoration["artist"] | "";
}

export interface PermanentVipCampaignDTO {
  participation?:ActivityCampaignDTO['participation'];
  limit: number;
  claimed: number;
  remaining: number;
  eligible: boolean;
  required_level: number;
  level_thresholds?: Array<{
    last_slot: number;
    required_level: number;
  }>;
  claimed_by_user: boolean;
  slot: number | null;
  active: boolean;
  space_activity_active: boolean;
  resource_inventory?: UserResourceInventoryDTO[];
  requirements: {
    email: boolean;
    phone: boolean;
    level: boolean;
    phone_claim_available?: boolean;
  };
}

export interface PermanentVipActivityDTO extends PermanentVipCampaignDTO {
  privileges?: {
    recall_days: number;
    pinned_messages: number;
    history_recoveries: number;
    welcome_messages: number;
    voice_seconds: number;
    social_parses: number;
    square: {
      statement_daily: number;
      statement_weekly: number;
      anonymous_weekly: number;
      comment_daily: number;
      comment_weekly: number;
    };
    growth_points: number;
  };
}

export interface SwitchAccountDTO {
  user: TinyUserDTO;
  space: SpaceDTO;
}

export interface AccountSwitchTicketDTO {
  token: string;
  expires_in: number;
  space: SpaceDTO;
}

export interface LoginAuthDTO {
  deletion_cancelled?: boolean;
  auth: string;
  refresh: string;
  data: AccessPayload;
}

export interface SpaceAuthDTO {
  auth: string;
  data: Record<string, unknown>;
}

export interface SpaceEmailCodeDTO {
  expires_in: number;
  masked_email: string;
}

export interface OfficialLoginTicketDTO {
  token: string;
  expires_in: number;
}

export interface SpaceAdminSession {
  accessToken: string;
  space: SpaceDTO;
}

export interface PlatformAdminSession {
  accessToken: string;
  email: string;
  mfaEnabled: boolean;
}

export interface PlatformAdminSpaceDTO {
  qixi_theme_granted: boolean;
  christmas_theme_granted?: boolean;
  christmas_theme_enabled?: boolean;
  annual_recap_granted?: boolean;
  annual_recap_enabled?: boolean;
  qixi_theme_enabled: boolean;
  space_id: number;
  name: string;
  slug: string;
  email: string;
  official_user: TinyUserDTO | null;
  verification_tier: "email" | "phone" | "identity";
  member_limit: number;
  member_count: number;
  chat_enabled: boolean;
  square_enabled: boolean;
  qq_binding_granted: boolean;
  qq_binding_enabled: boolean;
  oauth_developer_granted: boolean;
  oauth_developer_enabled: boolean;
  identity_submitted_at: number | null;
  identity_verified_at: number | null;
  created_at: number;
}

export interface PlatformAdminMemberDTO extends UserDTO {
  founder_award_years?: number[];
  friend_count: number;
  chat_count: number;
  statement_count: number;
  contacts: { email: boolean; phone: boolean; bark: boolean };
  notifications_enabled: number;
}

export interface PlatformAuditDTO {
  audit_id: number;
  action: string;
  target_type: string;
  target_id: number | null;
  summary: string;
  metadata: Record<string, unknown>;
  ip_address: string | null;
  created_at: number;
}

export interface PlatformEmailDeliveryDTO {
  delivery_id: number;
  event_id: number;
  event_type: number;
  event_kind: string;
  user: TinyUserDTO;
  recipient: string;
  space: { space_id: number; name: string; slug: string };
  status: "pending" | "processing" | "sent" | "failed" | "skipped";
  detail: string;
  created_at: number;
  attempted_at: number | null;
}

export interface PlatformEmailDeliveryPageDTO {
  items: PlatformEmailDeliveryDTO[];
  has_more: boolean;
  next_before: number | null;
}

export interface PlatformEmailReviewRecordDTO {
  record_id: number;
  sequence: number;
  recipient: string;
  title: string;
  mail_format: string;
  locale: string;
  status: "processing" | "sent" | "failed";
  detail: string;
  created_at: number;
  completed_at: number | null;
}

export interface PlatformEmailReviewDetailDTO extends PlatformEmailReviewRecordDTO {
  body: unknown;
  body_text: string;
  recipient_name: string;
  action_url: string;
  footer_note: string;
  request_id: string;
  provider_response: unknown;
}

export interface PlatformEmailReviewStateDTO {
  enabled: boolean;
  captured_count: number;
  limit: number;
  remaining: number;
  started_at: number | null;
  completed_at: number | null;
  items: PlatformEmailReviewRecordDTO[];
}

export interface PlatformDashboardDTO {
  spaces: number;
  members: number;
  pending_identity_reviews: number;
  pending_sticker_reviews?: number;
  mfa_enabled: boolean;
  recent_audit: PlatformAuditDTO[];
}

export type PolicyExpression =
  | Record<string, never>
  | { all: PolicyExpression[] }
  | { any: PolicyExpression[] }
  | { not: PolicyExpression }
  | { field: string; op: string; value: boolean | number | string | Array<boolean | number | string> };

export interface CapabilityPolicyDTO {
  enabled?: boolean;
  requirement: PolicyExpression;
  denial: PolicyExpression;
  limits: Record<string, number>;
  version: number;
  updated_at: number;
}

export type CapabilityDraftDTO = Pick<CapabilityPolicyDTO, "enabled" | "requirement" | "denial" | "limits">;

export interface CapabilityNodeDTO {
  key: string;
  title: string;
  title_en: string;
  parent: string | null;
  icon: string;
  requirement: PolicyExpression;
  space_configurable: boolean;
  kind: "gate" | "limit";
  asset_key: string | null;
  platform_policy: CapabilityPolicyDTO | null;
  space_policy: CapabilityPolicyDTO | null;
  children: CapabilityNodeDTO[];
}

export interface CapabilityCatalogDTO {
  catalog: CapabilityNodeDTO[];
  fields?: string[];
  space_context?: CapabilitySpaceContext;
}

export interface CapabilitySpaceContext {
  chat_enabled: boolean;
  square_enabled: boolean;
  square_free_post_enabled: boolean;
  square_explore_enabled: boolean;
  unverified_group_policy: 0 | 1 | 2;
}

export type CapabilityPreviewOptions = Partial<CapabilitySpaceContext> & {
  space_verification?: "email" | "phone" | "identity";
  has_password?: boolean;
  official?: boolean;
  qr_invite?: boolean;
  wechat_miniprogram?: boolean;
  flash_forward?: boolean;
};

export interface CapabilityRestrictionDTO {
  key: string;
  source: "default" | "platform" | "space" | "module";
  reason?: string;
  expression?: PolicyExpression;
}

export interface CapabilitySimulationRowDTO {
  growth_level: number;
  verification: "none" | "email" | "phone" | "dual";
  permanent_vip: boolean;
  allowed: boolean;
  failed?: CapabilityRestrictionDTO[];
  denied_by?: CapabilityRestrictionDTO[];
  limits?: { daily?: number; weekly?: number };
}

export interface CapabilitySimulationDTO {
  capability_key: string;
  space_verification: "email" | "phone" | "identity";
  rows: CapabilitySimulationRowDTO[];
}

export interface PlatformMessageDeliveryDTO {
  client_received_at?: number|null;
  notification_submitted_at?: number|null;
  client_error?: string;
  delivery_id: number;
  channel: "web" | "email" | "sms" | "bark" | "unknown";
  status: "pending" | "sent" | "failed" | "skipped" | "unknown";
  detail: string;
  created_at: number;
  attempted_at: number | null;
  subscription?: {
    digest: string;
    origin: string;
    user_agent: string;
    enabled: boolean;
    last_seen_at: number;
  };
}

export interface PlatformMessageDeliveryAuditDTO {
  trace?:{accepted_at:number;client_reference?:string;events:Array<{id:number;event:string;at:number}>;members:number;read_cursors:number};
  message: {
    message_id: number;
    chat_id: number;
    sender: TinyUserDTO;
    created_at: number;
    type: number;
    preview: string;
  };
  recipients: Array<{
    event_id: number;
    user: TinyUserDTO;
    event_created_at: number;
    deliveries: PlatformMessageDeliveryDTO[];
  }>;
  totals: {
    recipients: number;
    deliveries: number;
    sent: number;
    pending: number;
    failed: number;
    skipped: number;
  };
}

export interface SpaceAdminDashboardDTO {
  space: SpaceDTO;
  operators: SpaceOperatorDTO[];
  stats: {
    members_count: number;
    online_count: number;
  };
}

export interface SpaceOperatorDTO {
  operator_id: number;
  user: UserDTO;
  created_at: number;
}

export interface FriendOperatorDTO {
  user: UserDTO;
  relationship: "self" | "none" | "pending" | "friend";
}

export interface AdminActivityDTO {
  edition?: number;
  original_key?: string;
  rerun?: { status: "waiting" | "eligible" | "pending" | "rejected" | "ready"; next_edition: number; apply_at: number; auto_at: number } | null;
  eligible?: boolean;
  missing_requirements?: string[];
  key: string;
  title: string;
  title_en: string;
  summary: string;
  summary_en: string;
  theme: string;
  assignment_mode: "automatic" | "manual";
  mandatory: boolean;
  duration_seconds: number | null;
  status: "unclaimed" | "active" | "ended";
  claimed: boolean;
  claimed_at: number | null;
  ends_at: number | null;
}

export interface PlatformActivityRerunDTO {
  id: number;
  space_name: string;
  title: string;
  title_en: string;
  next_edition: number;
  ended_at: number | null;
  submitted_at: number;
  reviewed_at: number | null;
  auto_at: number | null;
  status: "pending" | "approved" | "rejected" | "closed";
  revision: string;
}

export interface AdminMemberContactDTO {
  bound: boolean;
  verified: boolean;
}

export interface AdminMemberDTO extends UserDTO {
  friend_count: number;
  statement_count: number;
  contacts: {
    email: AdminMemberContactDTO;
    sms: AdminMemberContactDTO;
    bark: AdminMemberContactDTO;
  };
  notification_preferences: Array<{
    channel: number;
    enabled: boolean;
    offline_threshold_minutes: number | null;
  }>;
  chat_mute: ChatMuteState;
}

export interface SpaceAdminBroadcastResultDTO {
  recipients_count: number;
  sent_count: number;
  duplicate_count: number;
}

export interface JoinResponseDTO {
  space: SpaceDTO;
  auth: LoginAuthDTO;
}

export interface ManagedResourceDTO extends StickerAssetDTO {
  resource_id: number;
  slug: string;
  title: string;
  title_en: string;
  thumbnail_uri: string;
  original_uri: string;
  enabled?: boolean;
  position: number;
  storage_key?: string;
}
export interface ResourceCollectionDTO {
  collection_id: number;
  slug: string;
  title: string;
  title_en: string;
  version: string;
  category: 'emoji' | 'avatar-frame' | 'background' | 'profile-card' | 'bubble' | 'illustration' | 'activity';
  directory?: string;
  published: boolean;
  updated_at: number;
  assets: ManagedResourceDTO[];
}

export interface PasswordChangeOptionsDTO {
  has_password: boolean;
  channels: Array<{ channel: number; type: "email" | "sms"; masked: string }>;
  policy: { min_length: number; max_length: number; required_classes: number; official: boolean };
}

export interface PasswordChangeResultDTO {
  has_password: boolean;
  auth?: LoginAuthDTO;
}

export interface NotificationPreferenceDTO {
  channel: number;
  enabled: boolean;
  offline_threshold_minutes: number | null;
  offline_threshold_options?: number[];
  hide_message_content: boolean;
  open_chat_on_tap: boolean;
  bark_icon_mode: 0 | 1 | 2;
}

export type InstantNotificationProvider = "bark" | "ntfy" | "gotify" | "pushdeer";

export interface InstantNotificationEndpointDTO {
  endpoint_id: number;
  provider: InstantNotificationProvider;
  target: string;
  masked_target: string;
  enabled: boolean;
  verified_at: string;
}

export interface NotificationTopicPreferenceDTO {
  channel: 0 | 1 | 2 | 3;
  topic: import('./lib/notificationCategories').NotificationTopic;
  audience: 0 | 1 | 2;
  supported?: boolean;
  enabled: boolean;
}

export interface NotificationEventDTO {
  notification_event_id: number;
  event_type: number;
  topic: number | null;
  audience: number;
  actor: TinyUserDTO | null;
  payload: { statement_id?: number; comment_id?: number; statement_excerpt?: string; removed_by_admin?: boolean; anonymous_actor?: boolean };
  is_read: boolean;
  created_at: number;
}

export interface NotificationEventListDTO {
  events: NotificationEventDTO[];
  unread_count: number;
  has_more: boolean;
}

export interface SquareStatusDTO {
  notification_unread: number;
  explore_unread: boolean;
  friends_unread: boolean;
  activity_claimable: boolean;
  claimable_activity_keys: string[];
}

export interface WebReminderPreferenceDTO {
  sound_enabled: boolean;
  title_enabled: boolean;
}

export interface EmojiUsageDTO {
  emoji: string;
  use_count: number;
  last_used_at: number;
}

export interface StickerAssetDTO {
  description?: string;
  description_en?: string;
  sticker_asset_id: number;
  content_hash: string;
  uri: string;
  mime_type: string;
  file_size: number;
  pixel_width?: number | null;
  pixel_height?: number | null;
  source_scope?: "local" | "external";
  source_user?: {
    name: string;
    avatar_uri?: string | null;
  };
}

export interface StickerDTO extends StickerAssetDTO {
  is_uploaded?: boolean;
  in_home?: boolean;
  series_id?: number | null;
  sticker_id: number;
  created_at: number;
}

export interface StickerListDTO<T extends StickerAssetDTO = StickerDTO> {
  items: T[];
  frequent_items?: T[];
  has_more: boolean;
  next_offset: number;
}

export interface StickerPrepareDTO {
  upload_required: boolean;
  sticker?: StickerDTO;
  upload?: MessageUploadDTO;
}

export interface WebPushSubscriptionDTO {
  invalidated_at?: number|null;
  opted_in?: boolean;
  endpoint: string;
  origin: string;
  enabled: boolean;
  last_seen_at: string;
}

export interface WebPushInfoDTO {
  bindings?: WebPushSubscriptionDTO[];
  public_key: string;
  subscriptions: WebPushSubscriptionDTO[];
}

export interface GestureLockPreferenceDTO {
  enabled: boolean;
  pattern_hash: string;
  salt: string;
  lock_after_minutes: number;
}

export interface AvatarUploadDTO {
  upload_token: string;
  upload_url: string;
  key: string;
  avatar_uri: string;
  expires_in: number;
  max_file_size: number;
}

export interface MessageUploadDTO {
  resumable?: boolean;
  kind: MessageMediaKind;
  upload_token: string;
  upload_url: string;
  key: string;
  resource_uri: string;
  expires_in: number;
  max_file_size: number;
  edit_upload_grant?: string;
  instant?: boolean;
  resource?: CloudResourceDTO;
  quota?: CloudResourceQuotaDTO;
}

export interface CloudResourceQuotaDTO {
  limit: number;
  used: number;
  remaining: number;
}

export interface CloudResourceDTO {
  resource_id: number;
  kind: "image" | "video" | "audio" | "file";
  uri: string;
  thumbnail_uri?: string | null;
  mime_type: string;
  file_name: string;
  file_size: number;
  duration_seconds?: number | null;
  pixel_width?: number | null;
  pixel_height?: number | null;
  metadata?: ImageMetadataDTO | VideoMetadataDTO | null;
  reference_count: number;
  status: number;
  created_at: number;
}

export interface CloudResourceListDTO {
  items: CloudResourceDTO[];
  quota: CloudResourceQuotaDTO;
  total_count: number;
  has_more: boolean;
  next_offset: number;
}

export interface SpaceIdentityUploadDTO {
  upload_token: string;
  upload_url: string;
  key: string;
  expires_in: number;
  max_file_size: number;
}

export interface SquareStatementMediaDTO {
  media_id: number;
  kind: "image" | "audio" | "video";
  uri: string;
  thumbnail_uri?: string | null;
  mime_type?: string;
  duration_seconds?: number | null;
  location?: {
    latitude: number;
    longitude: number;
    address?: string;
  } | null;
  metadata_status?: number;
  metadata?: ImageMetadataDTO | VideoMetadataDTO | null;
}

export interface InlineEmoticonDTO {
  code: string;
  token: string;
  uri: string;
}

export interface SquareStatementDTO {
  statement_id: number;
  user: TinyUserDTO;
  text: string;
  inline_emoticons?: InlineEmoticonDTO[];
  visibility: "public" | "friends";
  is_anonymous?: boolean;
  is_mine?: boolean;
  location?: {
    latitude: number;
    longitude: number;
    address: string;
    geocoding_provider?: string;
  } | null;
  media: SquareStatementMediaDTO[];
  external_media?: LinkPreviewDTO | null;
  chat_record?: ChatMessagePayloadDTO | null;
  comment_count: number;
  like_count: number;
  liked: boolean;
  can_delete: boolean;
  can_edit?: boolean;
  edit_revision?: number;
  edited_at?: number | null;
  can_pin?: boolean;
  can_mute?: boolean;
  is_pinned?: boolean;
  created_at: number;
}

export type SquareRevisionField = "visibility" | "location" | "media" | "external_media" | "chat_record";

export interface SquareStatementRevision extends Partial<Pick<SquareStatementDTO, SquareRevisionField | "inline_emoticons">> {
  revision: number;
  text: string;
  published_at: number;
  changes?: Array<"text" | SquareRevisionField>;
  unavailable_fields?: SquareRevisionField[];
}

export interface SquareCalendarDTO {
  year: number;
  month: number;
  days: Array<{ date: string; statement_count: number }>;
  range?: { earliest_date: string | null; latest_date: string | null };
}

export interface SquareMuteDTO {
  mute_id: number;
  user: TinyUserDTO;
  reason: string;
  muted_until: number | null;
  permanent: boolean;
  created_by: TinyUserDTO | null;
  created_at: number;
  updated_at: number;
}

export interface SquareStatementCommentDTO {
  comment_id: number;
  statement_id: number;
  user: TinyUserDTO;
  kind?: "text" | "sticker";
  text: string;
  inline_emoticons?: InlineEmoticonDTO[];
  sticker?: StickerAssetDTO | null;
  mentions?: TinyUserDTO[];
  parent_id?: number | null;
  root_id?: number | null;
  reply_to_user?: TinyUserDTO | null;
  like_count: number;
  reply_count: number;
  liked: boolean;
  can_delete: boolean;
  is_anonymous?: boolean;
  is_author?: boolean;
  replies?: SquareStatementCommentDTO[];
  created_at: number;
  can_edit?: boolean;
  edit_revision?: number;
  edited_at?: number | null;
}

export interface SquareStatementDraftMedia {
  kind: "image" | "audio" | "video";
  key: string;
  mime_type?: string;
  duration_seconds?: number;
  edit_upload_grant?: string;
  location?: {
    latitude: number;
    longitude: number;
    address?: string;
  };
}

export type SquareStatementEditMedia = SquareStatementDraftMedia | { media_id: number };

export interface SquareStatementEditContent {
  visibility: SquareStatementDTO["visibility"];
  media: SquareStatementEditMedia[];
  external_media_url: string | null;
  location: SquareStatementDTO["location"];
  keep_chat_record: boolean;
}

export interface SquareStatementLocationDTO {
  latitude: number;
  longitude: number;
  address: string;
  geocoding_provider?: string;
}

export interface SquareQuotaDTO {
  level: number;
  vip: boolean;
  verified: boolean;
  unlimited: boolean;
  statements: {
    daily_used: number;
    daily_limit: number | null;
    weekly_used: number;
    weekly_limit: number | null;
    anonymous_weekly_used: number;
    anonymous_weekly_limit: number | null;
    anonymous_available: boolean;
  };
  comments: {
    daily_used: number;
    daily_limit: number | null;
    weekly_used: number;
    weekly_limit: number | null;
  };
  likes: {
    daily_used: number;
    unlimited: boolean;
  };
  media: {
    text: boolean;
    image: boolean;
    audio: boolean;
    audio_level: number;
    video: boolean;
    video_level: number;
  };
}

export interface ActivityMilestoneDTO {
  threshold: number;
  unlocked: boolean;
  claimable: boolean;
  resource_key: string;
  reward_id: string;
  reward_label: string;
}

export interface RecordShopAlbum {
  id:string;
  name:string;
  title:string;
  tier:'gold'|'platinum'|'diamond'|'obsidian';
  cover:string;
  clip?:string;
}

export interface RecordShopDecoration {
  artist:'jay'|'leehom'|'david'|'jj'|'jolin'|'stefanie'|'elva'|'fish';
  portrait:string;
  album?:RecordShopAlbum;
  series_start_id?:number;
  first?:boolean;
}

export interface SquareMedalDTO {
  album: Omit<RecordShopAlbum, "clip" | "tier"> & { tier: "diamond" | "obsidian" };
  artist: RecordShopDecoration["artist"];
  user: TinyUserDTO;
  discovered_at: number;
}

export interface ActivityCampaignDTO {
  edition?: number;
  original_key?: string;
  rerun_growth?: number;
  record_shop?: {points:number;thresholds:[number,number];singers:string[];equipped:string;choices:number;portraits:Record<string,string>;albums:Record<string,RecordShopAlbum[]>;rerun_growth?:number};
  participation?:{count:number;users:Array<{user_id:number;name:string;avatar_uri?:string}>}|null;
  explorer?: {
    year: number;
    completed_count: number;
    themes: Array<{ key: "basic" | "security" | "apps" | "square" | "activity"; completed: boolean; checks: Array<{ key: string; completed: boolean }> }>;
    rewards: Array<{ tier: number; resource_type: string; reward_id: string; resource_key: string; rarity: string; claimed: boolean; unlocked: boolean; claimable: boolean }>;
  };
  presentation?: import("./lib/activityPresentation").ActivityPresentation;
  experience?: import("./lib/activityPage").ActivityPageManifest;
  bgm?: {
    joined: boolean; style: "blue" | "pink" | null; slots: string[];
    mode: "off" | "auto" | "manual"; track: string; receive_audio: boolean;
    entrance?: { allowed: boolean; reason: string | null; retry_after_seconds: number };
    points: number; active_days: number; today_points: number; ready: boolean;
    tasks: Array<{ kind: "publish" | "comment" | "like"; count: number; limit: number; points: number }>;
    tracks: Array<{ key: string; title: string; author: string; days: number; points: number; owned: boolean; duration: number; uri: string | null }>;
  };
  key: string;
  title: string;
  title_en: string;
  summary: string;
  summary_en: string;
  starts_at: number;
  ends_at: number | null;
  active: boolean;
  assignment_mode: "automatic" | "manual";
  duration_seconds: number | null;
  theme: string;
  newly_claimed: boolean;
  verified: boolean;
  today_earned: boolean;
  claimable_points: number;
  available_points: number;
  contributed_points: number;
  personal_event_count: number;
  personal_event_target: number;
  personal_reward_claimable: boolean;
  personal_reward: null | { resource_key: string; reward_id: string };
  space_reward_claimable: null | { threshold: number; reward_label: string };
  official_user: null | { user_id: number; name: string; avatar_uri?: string; avatar_frame_style?: string };
  space_total: number;
  target: number;
  milestones: ActivityMilestoneDTO[];
  awakenings: Array<{
    step: number;
    threshold: number;
    user: null | { user_id: number; name: string; avatar_uri?: string; avatar_frame_style?: string; is_permanent_vip?: boolean };
  }>;
  friendly_neighbor?: {
    web_points: number;
    today_points: number;
    today_reply_count: number;
    daily_limit: number;
    next_reply_points: number;
    rewards: Array<{ key: string; threshold: number; resource_type: "frame" | "profile"; resource_key: string; claimed: boolean; claimable: boolean }>;
  };
  starry_night?: {
    streak_days: number;
    target_days: number;
    window_start: string;
    window_end: string;
    reward_key: string;
    reward_owned: boolean;
    reward_claimable: boolean;
  };
}

export type ActivityCardSummary = Pick<ActivityCampaignDTO,
  "key" | "original_key" | "edition" | "title" | "title_en" | "summary" | "summary_en" |
  "theme" | "presentation" | "starts_at" | "ends_at" | "active"
>;

export type ActivityCatalogItem = Omit<ActivityCardSummary, "active"> & Pick<ActivityCampaignDTO,
  "newly_claimed" | "space_total" | "target" | "participation"
> & {
  record_shop?: Pick<NonNullable<ActivityCampaignDTO["record_shop"]>, "points" | "thresholds">;
  explorer?: { completed_count: number; rewards: { claimable: boolean }[] };
  bgm?: { tracks: { owned: boolean }[] };
  friendly_neighbor?: { web_points: number; rewards: Pick<NonNullable<ActivityCampaignDTO["friendly_neighbor"]>["rewards"][number], "key" | "threshold" | "resource_type">[] };
  starry_night?: Pick<NonNullable<ActivityCampaignDTO["starry_night"]>, "streak_days" | "target_days" | "window_start" | "window_end">;
};

export interface LinkPreviewDTO {
  parse_state?: 'unparsed' | 'parsing' | 'expired' | 'refreshing' | 'ready';
  parse_revision?: string;
  media_expires_at?: number | null;
  parsing?: boolean;
  parse_error?: 'vip_required' | 'weekly_limit' | 'provider_unavailable' | 'unavailable' | 'confirmation_required';
  requires_parse?:boolean;
  preview_id?: number;
  url?: string;
  status: LinkPreviewStatus;
  title?: string;
  description?: string;
  image_url?: string;
  site_name?: string;
  favicon_url?: string;
  provider_data?: MusicProviderDataDTO | DouyinVideoDataDTO | SocialMediaDataDTO | StillfolioCollectionDTO | Record<string, unknown>;
  min_client_version?: string;
}

export interface SocialMediaDataDTO {
  width?: number;
  height?: number;
  provider: "douyin_gallery" | "xiaohongshu_gallery" | "xiaohongshu_video";
  title: string;
  author?: string;
  canonical_url: string;
  cover_url?: string;
  images?: string[];
  description?: string;
  video_url?: string;
  duration_ms?: number;
}

export interface StillfolioCollectionDTO {
  provider: "stillfolio_collection";
  collection_id: string;
  canonical_url: string;
  title: string;
  author: string;
  description: string;
  cover_url: string;
  images: string[];
  image_metadata?: Array<ImageMetadataDTO | null>;
  photo_count: number;
}

export interface DouyinVideoDataDTO {
  provider: "douyin_video";
  cover_url?: string;
  video_id: string;
  title: string;
  author?: string;
  video_url?: string;
  canonical_url: string;
  duration_ms?: number;
  width: number;
  height: number;
  qualities?: Array<{
    label: string;
    height: number;
    width: number;
    bitrate: number;
    url: string;
  }>;
}

export interface FriendActivities {
  game?: {key: string; title: string; title_en: string};
  music?: Pick<MusicProviderDataDTO, "provider" | "title" | "artists" | "share_url" | "cover_url" | "album" | "duration_ms">
    & {url: string; song_id?: string; audio_url?: string};
}

export interface MusicProviderDataDTO {
  provider: "netease_music" | "qq_music" | "kugou_music" | "qishui_music" | "apple_music" | "kuwo_music" | "pocklo_music" | "frienden_music";
  schema?: 'pocklo.song.v1';
  version?: number;
  available?: boolean;
  song_id: number | string;
  title: string;
  artists: string[];
  album?: string;
  cover_url?: string;
  duration_ms?: number;
  audio_url: string;
  canonical_url: string;
  share_url?: string;
  lyrics?: {
    cues?: {time_ms:number;text:string}[];
    original?: string;
    translation?: string;
    romanization?: string;
    word?: string;
    yrc?: string;
  };
}

export type AudioTranscriptStatus = "none" | "processing" | "ready" | "failed";

export interface AudioTranscriptDTO {
  status: AudioTranscriptStatus;
  text: string;
  cached: boolean;
}

export interface ChatMessagePayloadDTO {
  flash_audit_available?: boolean;
  flash_thumbnail?: string | null;
  flash_available?: boolean;
  flash_expires_at?: number;
  flash_sender?: boolean;
  flash_viewed?: boolean;
  flash_viewed_count?: number;
  flash_recipient_count?: number;
  flash_message_id?: number;
  flash_position?: number;
  profile_user_id?: number;
  profile?: TinyUserDTO & {signature?:string} | null;
  project_id?: number;
  project_title?: string;
  task_id?: string;
  progress_id?: string;
  author_name?: string;
  call?: import('./lib/voiceCalls').VoiceCallRecord;
  call_id?: string;
  chat_id?: number;
  caller_id?: number;
  callee_id?: number | null;
  group?: boolean;
  state?: import('./lib/voiceCalls').VoiceState;
  reason?: string;
  max_seconds?: number;
  connected_at?: number | null;
  deadline_at?: number | null;
  bgm_entrance?: boolean;
  song_title?: string;
  song_author?: string;
  system_message_id?: number;
  kind: MessageKind;
  event?: string;
  actor_user_id?: number;
  actor_name?: string;
  anniversary_title?: string;
  anniversary_day?: string;
  reference_text?: string;
  reference_users?: Array<{user_id:number;name:string}>;
  target_message_id?: number;
  invitation_kind?: "city" | "calendar" | "open_calendar" | "research" | "submission";
  invitation_outcome?: "shared" | "declined" | "accepted" | "joined";
  weather_city_recipient_id?: number;
  weather_city_status?: "pending" | "shared" | "declined";
  weather_city_name?: string;
  invitation?: SubmissionInviteDTO | null;
  calendar_invitation?: import("./lib/chronelleProfile").ChronelleChatInvitation;
  old_title?: string;
  new_title?: string;
  member_names?: string[];
  member_count?: number;
  text?: string;
  uri?: string;
  thumbnail_uri?: string;
  mime_type?: string;
  duration_seconds?: number;
  audio_transcript?: AudioTranscriptDTO;
  file_name?: string;
  file_size?: number;
  link_preview?: LinkPreviewDTO | null;
  image_metadata?: ImageMetadataDTO | null;
  video_metadata?: VideoMetadataDTO | null;
  latitude?: number;
  longitude?: number;
  address?: string;
  geocoding_provider?: string;
  obscured?: boolean;
  obscure_radius_km?: number;
  owner?: TinyUserDTO;
  target_user_id?: number;
  access?: TravelMapAccessDTO;
  chat_grant?: boolean;
  chat_access?: ChatTravelMapAccessDTO;
  statement_id?: number;
  submission_chat_id?: number;
  url?: string;
  statement?: SquareStatementDTO | null;
  activity_key?: string;
  room_code?: string;
  landlord_room_code?: string;
  table_room_code?: string;
  duel_room?: import("./lib/numberDuel").DuelRoomSummary;
  activity?: ActivityCardSummary | null;
  sticker_asset_id?: number;
  content_hash?: string;
  pixel_width?: number | null;
  pixel_height?: number | null;
  unavailable?: boolean;
  bundle_id?: number;
  delivery_message_id?: number | null;
  title?: string;
  summary?: string;
  item_count?: number;
  items?: ForwardBundleItemDTO[];
  first_person_user_id?: number | null;
  redacted_identity?: boolean;
}

export interface ForwardBundleItemDTO {
  position: number;
  type: number;
  author: TinyUserDTO;
  content: string;
  payload: ChatMessagePayloadDTO;
  sent_at: number;
}

export interface ForwardMessagesResultDTO {
  messages: Array<{ chat_id: number; message: ChatMessageDTO }>;
}

export interface TravelMapRegionDTO {
  region_code: string;
  region_name: string;
  country_code: string;
  country_name: string;
  checked_at: number;
}
export interface TravelMapHistoryDTO extends TravelMapRegionDTO {check_in_id:number;user_id:number}

export interface TravelMapAccessDTO {
  can_view_theirs: boolean;
  they_can_view_mine: boolean;
}

export interface MyTravelMapDTO {
  owner: TinyUserDTO;
  regions: TravelMapRegionDTO[];
}

export interface TravelMapCheckInDTO extends MyTravelMapDTO {
  checked_region: TravelMapRegionDTO;
}

export interface ChatTravelMapAccessDTO {
  authorized_by_me: boolean;
  shared_members: TinyUserDTO[];
  invitation_message?: ChatMessageDTO;
}

export interface ChatTravelMapDTO {
  chat_id: number;
  authorized_by_me: boolean;
  maps: Array<{
    owner: TinyUserDTO;
    regions: TravelMapRegionDTO[];
  }>;
}

export interface TravelMapAccessOverviewEntryDTO {
  chat_id: number;
  chat_type: "direct" | "group";
  title: string;
  users: TinyUserDTO[];
}

export interface TravelMapAccessOverviewDTO {
  shared_by_me: TravelMapAccessOverviewEntryDTO[];
  shared_with_me: TravelMapAccessOverviewEntryDTO[];
}

export interface TravelMapComparisonDTO {
  me: TinyUserDTO;
  other: TinyUserDTO;
  my_regions: TravelMapRegionDTO[];
  other_regions: TravelMapRegionDTO[];
  access: TravelMapAccessDTO;
}

export interface ImageMetadataDTO {
  status: number;
  focal_length_mm?: number | null;
  aperture?: number | null;
  exposure_seconds?: number | null;
  iso?: number | null;
  make?: string;
  model?: string;
  lens_model?: string;
  software?: string;
  taken_at?: number | null;
  file_size?: number | null;
  pixel_width?: number | null;
  pixel_height?: number | null;
  latitude?: number | null;
  longitude?: number | null;
  address?: string;
  geocoding_provider?: "amap" | "opencage" | "nominatim" | string;
  geocoding_status?: number;
}

export interface VideoMetadataDTO {
  status: number;
  duration_seconds?: number | null;
  file_size?: number | null;
  pixel_width?: number | null;
  pixel_height?: number | null;
  frame_rate?: number | null;
  bit_rate?: number | null;
  video_codec?: string;
  audio_codec?: string;
  make?: string;
  model?: string;
  lens_model?: string;
  software?: string;
  taken_at?: number | null;
  latitude?: number | null;
  longitude?: number | null;
  address?: string;
  geocoding_provider?: "amap" | "opencage" | "nominatim" | string;
  geocoding_status?: number;
}

export interface NearbyPlaceDTO {
  id: string;
  name: string;
  address: string;
  latitude: number;
  longitude: number;
  distance: number | null;
  type: string;
  business_area?: string;
}

export interface FriendshipRequestDTO {
  request_id: number;
  status: number;
  is_system_locked: boolean;
  from_user: TinyUserDTO;
  to_user: TinyUserDTO;
  created_at: number;
  updated_at: number;
  responded_at: number | null;
  source: "direct" | "qr" | "square" | "search" | string;
}

export interface FriendshipStatusDTO {
  is_friend: boolean;
  friendship?: FriendshipRequestDTO;
}

export interface FriendInvitePreviewDTO {
  inviter: TinyUserDTO;
  space: SpaceDTO;
  expire: number | null;
  permanent: boolean;
}

export interface ChatMessageDTO {
  message_id: number;
  is_mine?: boolean;
  record_shop?: RecordShopDecoration;
  client_message_id?: string | null;
  user: TinyUserDTO;
  type: number;
  content: string;
  min_client_version?: string;
  payload?: ChatMessagePayloadDTO | null;
  reply_to?: QuotedMessageDTO | null;
  mentions?: TinyUserDTO[];
  created_at: number;
  mentioned_me?: boolean;
  is_deleted?: boolean;
  submission_round?: number | null;
  submission_visible?: boolean;
}

export interface WelcomeTemplateMessageDTO {
  template_message_id: number;
  type: number;
  content: string;
  payload?: ChatMessagePayloadDTO | null;
  resource_id?: number | null;
  position: number;
}

export interface WelcomeTemplateDTO {
  messages: WelcomeTemplateMessageDTO[];
  max_messages: number;
  can_add: boolean;
  delete_to_limit: number;
}

export interface PinnedMessageDTO {
  pin_id: number;
  message: ChatMessageDTO;
  pinned_by_users: TinyUserDTO[];
  pinned_at: number;
}

export interface MessageSearchResponseDTO {
  items: ChatMessageDTO[];
  total_count: number;
  has_more: boolean;
  next_before: number | null;
}

export interface ManagedMessageDTO extends ChatMessageDTO { retained: boolean; }
export interface HistoryManagementPageDTO {
  items: ManagedMessageDTO[]; total_count: number; retained_count: number;
  has_more: boolean; next_before: number | null; snapshot_id: number;
}
export interface HistoryManagementResultDTO {
  changed_ids?: number[]; remaining?: number; count?: number; deletable_count?: number; retained_count?: number;
}

export interface MessageSearchCalendarDTO {
  year: number;
  month: number;
  days: Array<{ date: string; first_message_id: number }>;
  range?: { earliest_date: string | null; latest_date: string | null };
}

export interface ChatHistoryRecoveryStatusDTO {
  eligible: boolean;
  has_password: boolean;
  limit: number;
  used: number;
  remaining: number;
  hidden_count: number;
  can_restore: boolean;
  restored_count?: number;
}

export interface MessageExcerpt { offset: number; text: string }

export interface QuotedMessageDTO {
  excerpt?: { offset: number; before: string; after: string };
  message_id: number;
  user: TinyUserDTO;
  type: number;
  content: string;
  is_deleted: boolean;
}

export interface MessageSyncEventDTO {
  event_id: number;
  type: "message.created" | "message.hidden" | "message.recalled" | "message.restored" | "message.updated";
  chat_id: number;
  message_id: number;
  message?: ChatMessageDTO;
}

export interface MessageEventSyncResponseDTO {
  events: MessageSyncEventDTO[];
  chat_states?: ChatSyncStateDTO[];
  next_after: number;
  has_more: boolean;
}

export interface MessageEventSyncBaselineDTO {
  next_after: number;
}

export type UserStateEventKind = "chat.read" | "chats.changed" | "friends.changed" | "friend_requests.changed" | "chat_shortcuts.changed" | "scheduled.changed";

export interface UserStateEventDTO {
  event_id: number;
  kind: UserStateEventKind;
  resource_id: number | null;
  created_at: number;
}

export interface UserStateEventSyncResponseDTO {
  routine?:import('./lib/routine').Routine;
  features?:import('./lib/operations').Switches;
  read_states?: ChatSyncStateDTO[];
  events: UserStateEventDTO[];
  next_after: number;
  has_more: boolean;
}

export interface UserStateEventSyncBaselineDTO {
  routine?:import('./lib/routine').Routine;
  features?:import('./lib/operations').Switches;
  next_after: number;
}

export interface ChatSyncStateDTO {
  last_read_message_id?: number | null;
  chat_id: number;
  unread_count: number;
  last_read_at: number | null;
  unread_badge_muted?: boolean;
  has_unread_mention?: boolean;
}

export type Organization={priority:boolean;archived:boolean;snoozed_until:number;folder:string};
export interface ChatDTO {
  organizer?: Organization|null;
  last_read_message_id?: number | null;
  activities?: FriendActivities;
  chat_id: number;
  chat_type: number;
  purpose?: "normal" | "submission" | "research";
  title: string | null;
  owner: TinyUserDTO | null;
  members: UserDTO[];
  group: boolean;
  created_at: number;
  last_chat_at: number;
  last_message: ChatMessageDTO | null;
  unread_count?: number;
  last_read_at?: number | null;
  pinned?: boolean;
  online_reminder_enabled?: boolean;
  statement_reminder_enabled?: boolean;
  notifications_muted?: boolean;
  unread_badge_muted?: boolean;
  has_unread_mention?: boolean;
  send_restriction?: ChatMuteState;
  group_background_theme?: Exclude<ChatBackgroundTheme, "custom"> | "";
  is_space_group?: boolean;
  use_personal_background?: boolean;
  submission?: SubmissionDTO | null;
  submission_role?: SubmissionRole;
}

export type SubmissionStatus = "draft" | "review" | "revision" | "terminated" | "ready" | "published" | "withdrawn";
export type SubmissionRole = "author" | "reviewer" | "member";

export interface SubmissionDTO {
  author: TinyUserDTO;
  recipient: TinyUserDTO;
  authors?: TinyUserDTO[];
  reviewers?: TinyUserDTO[];
  status: SubmissionStatus;
  submitted_at: number | null;
  published_statement_id: number | null;
  current_round: number;
  action_required: boolean;
}

export interface ChatPreferenceDTO {
  pinned: boolean;
  online_reminder_enabled: boolean;
  statement_reminder_enabled: boolean;
  notifications_muted: boolean;
  unread_badge_muted: boolean;
  use_personal_background: boolean;
}

export interface AuthSession {
  accessToken: string;
  refreshToken: string;
  user: AccessPayload;
}

export interface ChatMessage {
  scheduledPreview?: boolean;
  id: number | string;
  recordShop?: RecordShopDecoration;
  clientId: string;
  userId?: number;
  from: "self" | "other";
  type: number;
  kind: MessageKind;
  name: string;
  anonymous?: boolean;
  anonymousPersona?: AnonymousPersona;
  avatarUri?: string;
  avatarCacheKey?: string;
  isPermanentVip?: boolean;
  chatBubbleStyle?: ChatBubbleStyle;
  avatarFrameStyle?: AvatarFrameStyle;
  time: string;
  createdAt: number;
  text: string;
  minClientVersion?: string;
  payload?: ChatMessagePayloadDTO | null;
  localPreviewUri?: string;
  replyTo?: QuotedMessageDTO | null;
  mentions?: TinyUserDTO[];
  status: "sent" | "pending" | "failed";
  submissionRound?: number | null;
  submissionVisible?: boolean;
}

export interface ChatDetail {
  summary: string;
  relation: string;
  actions: string[];
  members: Array<{
    userId: number;
    name: string;
    avatarUri?: string;
    avatarCacheKey?: string;
    avatarFrameStyle?: AvatarFrameStyle;
    isSelf: boolean;
    isOwner: boolean;
    official?: boolean;
    operator?: boolean;
    groupChatMute?: ChatMuteState;
    submissionRole?: SubmissionRole | null;
    joinedAt?: number;
    online?: boolean;
  }>;
}

export interface Chat {
  organizer?: Organization|null;
  readThrough?: number | null;
  readAt?: number | null;
  signature?: string;
  id: number;
  title: string;
  avatarUri?: string;
  avatarCacheKey?: string;
  avatarFrameStyle?: AvatarFrameStyle;
  subtitle: string;
  preview: string;
  previewBadge?: { label: string; icon: string; description?: string; dropUrl?: string } | null;
  previewMessageId?: ChatMessage["id"];
  time: string;
  lastActivity: number;
  unread: number;
  online: boolean;
  presence?: PublicPresence;
  verified: boolean;
  official: boolean;
  operator: boolean;
  members: number;
  type: "direct" | "group";
  purpose?: "normal" | "submission" | "research";
  submission?: SubmissionDTO | null;
  submissionRole?: SubmissionRole;
  submissionCounterparts?: TinyUserDTO[];
  isOwner: boolean;
  isSpaceGroup?: boolean;
  pinned: boolean;
  onlineReminderEnabled: boolean;
  notificationsMuted: boolean;
  unreadBadgeMuted: boolean;
  groupBackgroundTheme: Exclude<ChatBackgroundTheme, "custom"> | "";
  usePersonalBackground: boolean;
  hasUnreadMention: boolean;
  detail: ChatDetail;
  messages: ChatMessage[];
}

export interface SubmissionRecipientDTO {
  user: UserDTO;
  relationship: "self" | "none" | "pending" | "friend";
  role: "official" | "operator";
}

export interface SubmissionInviteDTO {
  project?: { id: number; title: string };
  invite_id: number;
  chat_id: number;
  role: Exclude<SubmissionRole, "member">;
  status: "pending" | "accepted" | "declined" | "expired" | "conflict";
  inviter: TinyUserDTO;
  invitee: TinyUserDTO;
  created_at: number;
  expires_at: number;
  accepted_at: number | null;
  can_accept: boolean;
  submission: {
    title: string;
    status: SubmissionStatus;
    authors: TinyUserDTO[];
    reviewers: TinyUserDTO[];
  };
}

export interface SubmissionInviteSendDTO {
  invitation: SubmissionInviteDTO;
  message: ChatMessageDTO;
}

export interface SubmissionInviteAcceptDTO {
  invitation: SubmissionInviteDTO;
  chat: ChatDTO;
}

export interface FriendAccepted {
  id: number;
  name: string;
  avatarUri?: string;
  avatarFrameStyle?: AvatarFrameStyle;
  status: string;
  mood: string;
  verified: boolean;
  official: boolean;
  operator: boolean;
}

export interface NotificationPreference {
  enabled: boolean;
  threshold: number;
  thresholdOptions: number[];
  hideMessageContent: boolean;
  openChatOnTap: boolean;
  barkIconMode: 0 | 1 | 2;
}

export type NotificationPreferences = Record<NotificationChannel, NotificationPreference>;
