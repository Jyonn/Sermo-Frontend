import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AsyncErrorDialog } from "./AsyncErrorDialog";
import { BottomSheet } from "./BottomSheet";
import { QuietState } from "./BoundaryState";
import { ConfirmDialog } from "./ConfirmDialog";
import { FeedbackState } from "./FeedbackState";
import { HeaderSyncIndicator } from "./HeaderSyncIndicator";
import { ImageLightbox } from "./ImageLightbox";
import { SideDrawer } from "./SideDrawer";
import {ReferenceShareButton} from './ReferenceShareButton';
import { UserAvatar } from "./UserAvatar";
import {Relationship} from "./FriendLibrary";
import { UserProfileCard } from "./UserProfileCard";
import { MusicProfilePresentation } from "./MusicProfilePresentation";
import { visibleProfileCardTheme } from "../lib/musicProfileCards";
import { ChronelleCalendar } from "./ChronelleCalendar";
import { useSpaceFeatures } from "../lib/spaceFeatures";
import { ApiError, api } from "../lib/api";
import { useAuth } from "../lib/auth";
import { FriendActivityStatus } from "./FriendActivityStatus";
import { formatRelativeTime } from "../lib/presentation";
import { buildTabCacheScope, readTabCache, writeTabCache } from "../lib/tabCache";
import { showToast } from "../lib/toast";
import type { AppViewState, ChatDTO, SquareStatementDTO, UserDTO, UserMeDTO } from "../types";
import { i18n, useI18n } from "../lib/language";

export interface UserProfileSeed {
  user_id: number;
  name: string;
  signature?: string;
  official?: boolean;
  operator?: boolean;
  avatar_uri?: string;
  is_alive?: boolean;
  last_heartbeat?: number;
  last_active_bucket?: UserDTO["last_active_bucket"];
  presence_status?: UserDTO["presence_status"];
  is_permanent_vip?: boolean;
  permanent_vip_slot?: number | null;
  growth_level?: number;
  growth_level_name?: string;
  founder_medal_years?: number[];
  explorer_badge_years?: number[];
  growth_honor?: UserDTO["growth_honor"];
  avatar_frame_style?: UserDTO["avatar_frame_style"];
  profile_card_theme?: UserDTO["profile_card_theme"];
}

interface UserProfilePanelProps {
  previewAudience?: "friend" | "stranger";
  previewFriendId?: number;
  onPreviewFriendChange?: (id?: number) => void;
  userId: number;
  initialUser?: UserProfileSeed | null;
  initialIsFriend?: boolean;
  onSyncingChange?: (syncing: boolean) => void;
  onOpenChat?: (chatId: number) => void;
  onOpenStatements?: (user: Pick<UserDTO,'user_id'|'name'>) => void;
  friendRequestSource?: "direct" | "square";
}

interface UserProfileCacheSnapshot {
  user: UserDTO;
  groupChats: ChatDTO[];
  isFriend: boolean;
  respondedAt: number | null;
  directChatId?: number | null;
  onlineReminder?: boolean;
  statementReminder?: boolean;
  recentStatement?: SquareStatementDTO | null;
}

function friendshipAge(respondedAt?: number | null) {
  if (!respondedAt) return i18n.t("profile.friend");
  const days = Math.max(1, Math.floor((Date.now() / 1000 - respondedAt) / 86400));
  return days < 30 ? i18n.t("profile.knownDays", { count: days }) : i18n.t("profile.knownMonths", { count: Math.floor(days / 30) });
}

export function UserProfilePanel({ userId, initialUser, initialIsFriend, onSyncingChange, onOpenChat, onOpenStatements, friendRequestSource = "direct", previewAudience, previewFriendId, onPreviewFriendChange }: UserProfilePanelProps) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const { session } = useAuth();
  const features = useSpaceFeatures();
  const squareEnabled = features.ready && features.squareEnabled;
  const isSelfAccount = session?.user.user_id === userId;
  const isSelf = isSelfAccount && !previewAudience;
  const preview = Boolean(previewAudience);
  const cacheScope = buildTabCacheScope(session?.user.space_id, session?.user.user_id);
  const initialCached = useMemo(
    () => readTabCache<UserProfileCacheSnapshot>(cacheScope, `user-profile:${userId}`)?.data ?? null,
    [cacheScope, userId]
  );
  const syncingCallbackRef = useRef(onSyncingChange);
  syncingCallbackRef.current = onSyncingChange;
  const [viewState, setViewState] = useState<AppViewState>(initialCached || initialUser?.profile_card_theme ? "ready" : "loading");
  const [error, setError] = useState<string | null>(null);
  const [user, setUser] = useState<UserDTO | UserProfileSeed | null>(initialCached?.user ?? initialUser ?? null);
  const [groupChats, setGroupChats] = useState<ChatDTO[]>(initialCached?.groupChats ?? []);
  const [allGroupsOpen, setAllGroupsOpen] = useState(false);
  const [groupPickerOpen, setGroupPickerOpen] = useState(false);
  const [groupCandidates, setGroupCandidates] = useState<UserProfileSeed[]>([]);
  const [groupCandidatesLoading, setGroupCandidatesLoading] = useState(false);
  const [groupSelectedIds, setGroupSelectedIds] = useState<number[]>([]);
  const [groupCreating, setGroupCreating] = useState(false);
  const [friendStatus, setIsFriend] = useState<boolean | null>(initialCached?.isFriend ?? initialIsFriend ?? null);
  const isFriend = preview ? previewAudience === "friend" : friendStatus;
  const [respondedAt, setRespondedAt] = useState<number | null>(initialCached?.respondedAt ?? null);
  const [requestState, setRequestState] = useState<"idle" | "sending" | "sent">("idle");
  const [removeConfirmOpen, setRemoveConfirmOpen] = useState(false);
  const [removingFriend, setRemovingFriend] = useState(false);
  const [currentUserMe, setCurrentUserMe] = useState<UserMeDTO | null>(null);
  const [avatarPreviewOpen, setAvatarPreviewOpen] = useState(false);
  const [directChatId, setDirectChatId] = useState<number | null>(initialCached?.directChatId ?? null);
  const [onlineReminder, setOnlineReminder] = useState(Boolean(initialCached?.onlineReminder));
  const [statementReminder, setStatementReminder] = useState(Boolean(initialCached?.statementReminder));
  const [recentStatement, setRecentStatement] = useState<SquareStatementDTO | null>(initialCached?.recentStatement ?? null);
  const recentStatementRef = useRef(recentStatement);
  const [recentState, setRecentState] = useState<"loading" | "ready" | "error">("loading");
  const [recentReload, setRecentReload] = useState(0);
  const [reminderSaving, setReminderSaving] = useState<"online" | "statement" | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const cached = readTabCache<UserProfileCacheSnapshot>(cacheScope, `user-profile:${userId}`)?.data ?? null;
    setUser(cached?.user ?? initialUser ?? null);
    setGroupChats(cached?.groupChats ?? []);
    setIsFriend(cached?.isFriend ?? initialIsFriend ?? null);
    setRespondedAt(cached?.respondedAt ?? null);
    setViewState(cached || initialUser?.profile_card_theme ? "ready" : "loading");
    setError(null);
    syncingCallbackRef.current?.(true);
    const meRequest = api.getUserMe(controller.signal);
    Promise.all([
      api.getFriends(controller.signal),
      api.getChats(controller.signal),
      isSelfAccount ? meRequest.then((user) => [user]) : api.getSpaceUsers({ limit: 200, offset: 0 }, controller.signal),
      api.getFriendStatus(userId, controller.signal),
    ])
      .then(([friends, chats, users, status]) => {
        if (controller.signal.aborted) return;
        const matchedFriend = friends.find((row) => row.user_id === userId) ?? null;
        const matchedSpaceUser = users.find((row) => row.user_id === userId) ?? null;
        const matchedUser = matchedFriend && matchedSpaceUser
          ? { ...matchedFriend, ...matchedSpaceUser }
          : matchedFriend ?? matchedSpaceUser;
        if (!matchedUser) throw new Error(t("profile.userMissing"));
        setUser(matchedUser);
        setIsFriend(status.is_friend);
        const nextRespondedAt = status.friendship?.responded_at ?? matchedFriend?.responded_at ?? null;
        const nextGroupChats = chats.filter((chat) => chat.group && chat.members.some((member) => member.user_id === userId));
        const directChat = chats.find((chat) => !chat.group && chat.members.some((member) => member.user_id === userId));
        setRespondedAt(nextRespondedAt);
        setGroupChats(nextGroupChats);
        setDirectChatId(directChat?.chat_id ?? null);
        setOnlineReminder(Boolean(directChat?.online_reminder_enabled));
        setStatementReminder(Boolean(directChat?.statement_reminder_enabled));
        writeTabCache(cacheScope, `user-profile:${userId}`, {
          user: matchedUser,
          groupChats: nextGroupChats,
          isFriend: status.is_friend,
          respondedAt: nextRespondedAt,
          directChatId: directChat?.chat_id ?? null,
          onlineReminder: Boolean(directChat?.online_reminder_enabled),
          statementReminder: Boolean(directChat?.statement_reminder_enabled),
          recentStatement: recentStatementRef.current,
        });
        setRequestState("idle");
        setViewState("ready");
      })
      .catch((apiError) => {
        if (controller.signal.aborted) return;
        const message = apiError instanceof ApiError || apiError instanceof Error ? apiError.message : t("profile.loadFailed");
        if (!cached && !initialUser && !isSelfAccount) {
          setError(message);
          setViewState("error");
        } else setViewState("ready");
      })
      .finally(() => {
        if (!controller.signal.aborted) syncingCallbackRef.current?.(false);
      });
    meRequest.then((me) => {
      if (controller.signal.aborted) return;
      setCurrentUserMe(me);
      if (isSelfAccount) {
        setUser(me);
        setViewState("ready");
      }
    }).catch((cause) => {
      if (controller.signal.aborted || !isSelfAccount || cached || initialUser) return;
      setError(cause instanceof Error ? cause.message : t("profile.loadFailed"));
      setViewState("error");
    });
    return () => {
      controller.abort();
      syncingCallbackRef.current?.(false);
    };
  }, [cacheScope, isSelfAccount, userId]);

  useEffect(() => {
    if (!squareEnabled) {
      recentStatementRef.current = null;
      setRecentStatement(null);
      setRecentState("ready");
      return;
    }
    const controller = new AbortController();
    const cached = readTabCache<UserProfileCacheSnapshot>(cacheScope, `user-profile:${userId}`)?.data;
    recentStatementRef.current = cached?.recentStatement?.is_anonymous ? null : cached?.recentStatement ?? null;
    setRecentStatement(recentStatementRef.current);
    setRecentState("loading");
    // Filter identity on the server before limiting, so anonymous posts cannot
    // hide the latest named post or be associated with a profile card.
    void api.getSquareStatements({ limit: 5, scope: isSelfAccount ? "mine" : "all", user_id: userId }, controller.signal)
      .then((statements) => {
        if (controller.signal.aborted) return;
        const latest = statements[0] ?? null;
        recentStatementRef.current = latest;
        setRecentStatement(latest);
        setRecentState("ready");
        const current = readTabCache<UserProfileCacheSnapshot>(cacheScope, `user-profile:${userId}`)?.data;
        if (current) writeTabCache(cacheScope, `user-profile:${userId}`, { ...current, recentStatement: latest });
      })
      .catch(() => { if (!controller.signal.aborted) setRecentState("error"); });
    return () => controller.abort();
  }, [cacheScope, isSelfAccount, userId, recentReload, squareEnabled]);

  const presence = useMemo(() => {
    if (!user) return "";
    if (user.presence_status === "gaming") return t("presence.gaming");
    if (user.presence_status === "busy") return t("presence.busy");
    if (user.last_active_bucket === "day") return t("presence.withinDay");
    return user.is_alive ? t("profile.onlineNow") : user.last_heartbeat ? t("profile.lastActive", { time: formatRelativeTime(user.last_heartbeat) }) : t("profile.offline");
  }, [t, user]);
  const createGroupCapability = currentUserMe?.growth?.capabilities?.["chat.group.create"];
  const canCreateGroup = createGroupCapability?.available ?? false;

  const openChat = async () => {
    if (!user) return;
    try {
      const chat = await api.createDirectChat(user.user_id);
      if (onOpenChat) onOpenChat(chat.chat_id);
      else navigate(`/app/chats/${chat.chat_id}`);
    } catch (apiError) {
      setError(apiError instanceof ApiError ? apiError.message : t("profile.chatFailed"));
    }
  };

  const openStatements = () => {
    if (!user || !squareEnabled) return;
    if(onOpenStatements){onOpenStatements(user);return}
    const params = new URLSearchParams({ user_id: String(user.user_id), user_name: user.name });
    navigate(`/app/square?${params.toString()}`);
  };

  const openRecentStatement = () => {
    if (!recentStatement || !squareEnabled) return;
    navigate(`/app/square/statements/${recentStatement.statement_id}`);
  };

  const openGroupPicker = async () => {
    if (!user) return;
    if (!canCreateGroup) {
      showToast(t("profile.groupLevelRequired", { level: createGroupCapability?.required_level ?? 4 }), "error");
      return;
    }
    setGroupSelectedIds([user.user_id]);
    setGroupCandidates([user]);
    setGroupCandidatesLoading(true);
    setGroupPickerOpen(true);
    try {
      const friends = await api.getFriends();
      setGroupCandidates([user, ...friends.filter((friend) => friend.user_id !== user.user_id)]);
    } catch (apiError) {
      setError(apiError instanceof ApiError ? apiError.message : t("friends.loadFailed"));
    } finally {
      setGroupCandidatesLoading(false);
    }
  };

  const createGroupChat = async () => {
    if (!user || groupSelectedIds.length < 2 || groupCreating) return;
    setGroupCreating(true);
    try {
      const me = await api.getUserMe();
      const capability = me.growth?.capabilities?.["chat.group.create"];
      if (capability && !capability.available) {
        showToast(t("profile.groupLevelRequired", { level: capability.required_level }), "error");
        return;
      }
      const chat = await api.createGroupChat(groupSelectedIds);
      setGroupPickerOpen(false);
      showToast(t("profile.groupCreated"));
      if (onOpenChat) onOpenChat(chat.chat_id);
      else navigate(`/app/chats/${chat.chat_id}`);
    } catch (apiError) {
      showToast(apiError instanceof ApiError ? apiError.message : t("profile.groupFailed"), "error");
    } finally {
      setGroupCreating(false);
    }
  };

  const renderGroupRow = (chat: ChatDTO) => (
    <button key={chat.chat_id} className="user-profile-group-row" onClick={() => (onOpenChat ? onOpenChat(chat.chat_id) : navigate(`/app/chats/${chat.chat_id}`))} type="button">
      <UserAvatar className="mini-avatar" groupMembers={chat.members.map((member) => ({ name: member.name, uri: member.avatar_uri, cacheKey: member.avatar_cache_key }))} name={chat.title ?? t("chat.group")} />
      <span><strong>{chat.title ?? t("chat.unnamedGroup")}</strong><small>{t("chat.memberCount", { count: chat.members.length })}</small></span>
      <span className="material-symbols-outlined">chevron_right</span>
    </button>
  );

  const renderGroupTile = (chat: ChatDTO) => (
    <button key={chat.chat_id} className="user-profile-group-tile" onClick={() => (onOpenChat ? onOpenChat(chat.chat_id) : navigate(`/app/chats/${chat.chat_id}`))} type="button">
      <UserAvatar className="user-profile-group-tile-avatar" groupMembers={chat.members.map((member) => ({ name: member.name, uri: member.avatar_uri, cacheKey: member.avatar_cache_key }))} name={chat.title ?? t("chat.group")} />
      <strong>{chat.title ?? t("chat.unnamedGroup")}</strong>
    </button>
  );

  const sendRequest = async () => {
    if (!user || requestState !== "idle") return;
    setRequestState("sending");
    try {
      const relation = await api.createFriendRequest(user.user_id, friendRequestSource);
      if (relation.status === 1) {
        setIsFriend(true);
        setRespondedAt(relation.responded_at ?? null);
      }
      setRequestState("sent");
      showToast(t(relation.status === 1 ? "friendSearch.alreadyFriend" : "profile.requestSent"));
    } catch (apiError) {
      setRequestState("idle");
      showToast(apiError instanceof ApiError ? apiError.message : t("profile.sendFailed"), "error");
    }
  };

  const removeFriend = async () => {
    if (!user || removingFriend) return;
    try {
      setRemovingFriend(true);
      await api.removeFriendRequest(user.user_id);
      setIsFriend(false);
      setRespondedAt(null);
      setRemoveConfirmOpen(false);
      const cached = readTabCache<UserProfileCacheSnapshot>(cacheScope, `user-profile:${userId}`)?.data;
      if (cached) writeTabCache(cacheScope, `user-profile:${userId}`, { ...cached, isFriend: false, respondedAt: null });
      showToast(t("profile.friendRemoved"));
    } catch (apiError) {
      showToast(apiError instanceof ApiError ? apiError.message : t("profile.removeFailed"), "error");
    } finally {
      setRemovingFriend(false);
    }
  };

  const updateReminder = async (kind: "online" | "statement", enabled: boolean) => {
    if (!user || reminderSaving || (kind === "statement" && !squareEnabled)) return;
    setReminderSaving(kind);
    try {
      const chatId = directChatId ?? (await api.createDirectChat(user.user_id)).chat_id;
      const preference = await api.updateChatPreference(chatId, kind === "online"
        ? { online_reminder_enabled: enabled ? 1 : 0 }
        : { statement_reminder_enabled: enabled ? 1 : 0 });
      setDirectChatId(chatId);
      setOnlineReminder(preference.online_reminder_enabled);
      setStatementReminder(preference.statement_reminder_enabled);
      showToast(t(enabled ? "profile.reminderEnabled" : "profile.reminderDisabled"));
    } catch (apiError) {
      showToast(apiError instanceof ApiError ? apiError.message : t("profile.reminderFailed"), "error");
    } finally {
      setReminderSaving(null);
    }
  };

  if (viewState === "loading") {
    return (
      <div className="user-profile-loading-shell" aria-hidden="true">
        <span className="user-profile-loading-avatar" />
        <span className="user-profile-loading-copy">
          <span className="user-profile-loading-line" />
          <span className="user-profile-loading-line is-short" />
        </span>
      </div>
    );
  }
  if (!user || viewState === "error") return <FeedbackState tone="error" title={t("profile.unavailable")} description={error ?? t("profile.tryLater")} />;

  return (
    <div className={`user-profile-panel profile-theme-${visibleProfileCardTheme(user.profile_card_theme)}${isSelf ? " is-self" : ""}`}>
      <ReferenceShareButton key={userId} className="profile-share-action" reference={{kind:'profile',profile_user_id:userId}}/>
      <MusicProfilePresentation profileId={userId} theme={user.profile_card_theme}>
      <UserProfileCard
        profileTheme={user.profile_card_theme}
        avatarLabel={t("profile.avatarLabel", { name: user.name })}
        avatarUri={user.avatar_uri}
        growthLevel={user.growth_level}
        growthLevelName={user.growth_level_name}
        founderMedalYears={user.founder_medal_years}
        explorerBadgeYears={user.explorer_badge_years}
        growthHonor={user.growth_honor}
        isOnline={user.is_alive && user.presence_status !== "busy"}
        isBusy={user.presence_status === "busy"}
        isPermanentVip={user.is_permanent_vip}
        name={user.name}
        official={user.official}
        operator={user.operator}
        onAvatarClick={user.avatar_uri ? () => setAvatarPreviewOpen(true) : undefined}
        permanentVipLabel={user.permanent_vip_slot
          ? t("profile.permanentVipRank", { slot: String(user.permanent_vip_slot).padStart(3, "0") })
          : t("profile.permanentVip")}
        presence={presence}
        signature={user.signature}
        relationshipLabel={isSelf ? undefined : isFriend ? preview ? t("profile.friend") : friendshipAge(respondedAt) : t("profile.sameSpace")}
      />

      {isFriend === true && !isSelf && <FriendActivityStatus key={userId} userId={userId} />}
      {isFriend===true&&!isSelf&&!preview&&cacheScope&&<Relationship key={cacheScope+':'+userId} scope={cacheScope} peer={userId} name={user.name}
        avatar={user.avatar_uri} me={session?.user}/>}
      {(!isSelf || squareEnabled) && <div className="user-profile-primary-actions">
        {!isSelf && isFriend === true ? (
          <button className="user-profile-action is-primary" disabled={preview} onClick={() => void openChat()} type="button">
            <span className="material-symbols-outlined" aria-hidden="true">chat_bubble</span>
            {t("profile.sendMessage")}
          </button>
        ) : !isSelf && isFriend === false ? (
          <button className="user-profile-action is-primary" disabled={preview || requestState !== "idle"} onClick={() => void sendRequest()} type="button">
            <span className="material-symbols-outlined" aria-hidden="true">person_add</span>
            {requestState === "sending" ? t("profile.sending") : requestState === "sent" ? t("profile.sent") : t("profile.addFriend")}
          </button>
        ) : null}
        {squareEnabled && <button className="user-profile-action" onClick={openStatements} type="button">
          <span className="material-symbols-outlined" aria-hidden="true">article</span>
          {t("profile.viewStatements")}
        </button>}
      </div>}

      <ChronelleCalendar key={`${cacheScope}:${userId}:${previewAudience||''}:${previewFriendId ?? ''}`} ownerId={userId} previewAudience={previewAudience}
        previewFriendId={previewFriendId} onPreviewFriendChange={onPreviewFriendChange} />

      {squareEnabled && <button className="user-profile-recent-statement" disabled={recentState === "loading" && !recentStatement} onClick={recentState === "error" ? () => setRecentReload((value) => value + 1) : recentStatement ? openRecentStatement : openStatements} type="button">
        <small className="user-profile-recent-label">
          <span className="material-symbols-outlined" aria-hidden="true">campaign</span>
          {t("profile.recentStatement")}
          {recentStatement ? ` · ${formatRelativeTime(recentStatement.created_at)}` : ""}
        </small>
        <strong>{recentStatement ? recentStatement.text || t("profile.mediaStatement") : t(recentState === "loading" ? "common.loading" : recentState === "error" ? "profile.loadFailed" : "profile.noRecentStatement")}</strong>
        <i className="material-symbols-outlined" aria-hidden="true">{recentState === "error" ? "refresh" : "chevron_right"}</i>
      </button>}

      {isFriend === true ? (
        <section className="user-profile-reminders" aria-label={t("profile.reminders")}>
          <button aria-pressed={onlineReminder} disabled={preview || reminderSaving !== null} onClick={() => void updateReminder("online", !onlineReminder)} type="button">
            <span className="material-symbols-outlined" aria-hidden="true">notifications</span>
            <span><strong>{t("profile.onlineReminder")}</strong><small>{t(onlineReminder ? "profile.enabled" : "profile.disabled")}</small></span>
          </button>
          {squareEnabled && <button aria-pressed={statementReminder} disabled={preview || reminderSaving !== null} onClick={() => void updateReminder("statement", !statementReminder)} type="button">
            <span className="material-symbols-outlined" aria-hidden="true">campaign</span>
            <span><strong>{t("profile.statementReminder")}</strong><small>{t(statementReminder ? "profile.enabled" : "profile.disabled")}</small></span>
          </button>}
        </section>
      ) : null}

      <section className="user-profile-section">
        <div className="user-profile-section-head">
          <div className="section-label">{t("profile.sharedGroups", { count: groupChats.length })}</div>
          {groupChats.length > 3 ? <button className="user-profile-section-more" onClick={() => setAllGroupsOpen(true)} type="button">{t("profile.viewAll")}</button> : null}
        </div>
        <div className="user-profile-groups">
          {isFriend === true ? (
            <button className={`user-profile-group-tile user-profile-create-group${canCreateGroup ? "" : " is-locked"}`} disabled={preview || !canCreateGroup} onClick={() => void openGroupPicker()} type="button">
              <span className="user-profile-group-tile-avatar user-profile-create-group-icon material-symbols-outlined">{canCreateGroup ? "add" : "lock"}</span>
              <strong>{t("profile.newGroup")}</strong>
            </button>
          ) : null}
          {groupChats.slice(0, 2).map(renderGroupTile)}
          {groupChats.length > 0 ? (
            <button className="user-profile-group-tile user-profile-all-groups-tile" onClick={() => setAllGroupsOpen(true)} type="button">
              <span className="user-profile-group-tile-avatar material-symbols-outlined">more_horiz</span>
              <strong>{t("profile.viewAll")}</strong>
            </button>
          ) : null}
        </div>
      </section>

      {isFriend === true ? (
        <section className="user-profile-relationship-actions">
          <button className="user-profile-danger-action" disabled={preview} onClick={() => setRemoveConfirmOpen(true)} type="button">{t("profile.removeFriend")}</button>
        </section>
      ) : null}

      <BottomSheet
        open={groupPickerOpen}
        title={t("profile.newGroup")}
        titleAccessory={<HeaderSyncIndicator syncing={groupCandidatesLoading} />}
        onClose={() => setGroupPickerOpen(false)}
      >
        <div className="user-profile-group-picker">
          {groupCandidates.length ? (
            <div className="simple-list">
              {groupCandidates.map((candidate) => {
                const selected = groupSelectedIds.includes(candidate.user_id);
                const locked = candidate.user_id === user.user_id;
                return (
                  <button
                    key={candidate.user_id}
                    className={`simple-row person-row user-profile-picker-row${selected ? " is-selected" : ""}${locked ? " is-locked" : ""}`}
                    onClick={() => {
                      if (locked) return;
                      setGroupSelectedIds((current) => selected ? current.filter((id) => id !== candidate.user_id) : [...current, candidate.user_id]);
                    }}
                    type="button"
                  >
                    <UserAvatar className="mini-avatar" name={candidate.name} uri={candidate.avatar_uri} />
                    <span className="row-main">
                      <strong>{candidate.name}</strong>
                      {locked ? <small className="row-subtle">{t("profile.currentFriend")}</small> : null}
                    </span>
                    <span aria-hidden="true" className="user-profile-picker-check">{selected ? "✓" : ""}</span>
                  </button>
                );
              })}
            </div>
          ) : !groupCandidatesLoading ? <QuietState icon="group_add" title={t("profile.noCandidates")} /> : null}
          <button className="button user-profile-create-confirm" disabled={groupSelectedIds.length < 2 || groupCreating} onClick={() => void createGroupChat()} type="button">
            {groupCreating ? t("profile.creating") : t("profile.createGroup", { count: groupSelectedIds.length + 1 })}
          </button>
        </div>
      </BottomSheet>

      <SideDrawer historyKey="mutual-groups" onRouteOpen={() => setAllGroupsOpen(true)} open={allGroupsOpen} onClose={() => setAllGroupsOpen(false)} title={t("contacts.groups")}>
        <div className="user-profile-groups user-profile-all-groups">{groupChats.map(renderGroupRow)}</div>
      </SideDrawer>

      <AsyncErrorDialog message={error ?? ""} onClose={() => setError(null)} open={Boolean(error)} />
      <ConfirmDialog
        busy={removingFriend}
        danger
        open={removeConfirmOpen}
        title={t("profile.removeTitle")}
        description={t("profile.removeHint")}
        confirmLabel={t("profile.remove")}
        onClose={() => {
          if (removingFriend) return;
          setRemoveConfirmOpen(false);
        }}
        onConfirm={() => void removeFriend()}
      />
      {avatarPreviewOpen && user.avatar_uri ? (
        <ImageLightbox
          altPrefix={t("profile.avatarAlt", { name: user.name })}
          fileNamePrefix="sermo-avatar"
          index={0}
          onClose={() => setAvatarPreviewOpen(false)}
          onIndexChange={() => undefined}
          uris={[user.avatar_uri]}
        />
      ) : null}
      </MusicProfilePresentation>
    </div>
  );
}
