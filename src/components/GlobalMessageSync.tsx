import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import { matchPath, useLocation, useNavigate } from "react-router-dom";
import { api, ApiError } from "../lib/api";
import {refreshChatShortcuts} from '../lib/chatQuickActionSync';
import { useAuth } from "../lib/auth";
import { buildChatCacheScope, chatCache } from "../lib/chatCache";
import { cacheSchedule } from "../lib/scheduledCache";
import { mergeMessages, sortMessages } from "../lib/chatMessageReconciliation";
import { chatListPreviewFromDto, latestChatListPreview } from "../lib/chatListPreview";
import { emitChatSync, type ChatSyncEventDetail, type SyncedChatMessageItem } from "../lib/chatSync";
import { recordChatHealth } from "../lib/chatHealth";
import { useInterfacePreferences } from "../lib/interfacePreferences";
import { getGestureLockScope, isGestureAccessSuppressed } from "../lib/gestureLock";
import { installWebReminderAudioUnlock, playWebReminderSound } from "../lib/webReminderPreferences";
import { latestWindowRepair } from "../lib/messageWindow";
import { formatMentionTokens } from "../lib/mentions";
import { purgeCachedMedia } from "../lib/mediaCache";
import { getActiveLocale, i18n } from "../lib/language";
import { UserAvatar } from "./UserAvatar";
import { GAME_NAVIGATION_EVENT } from "../lib/gameNavigation";
import { useSpaceFeatures } from "../lib/spaceFeatures";
import { usePageActive } from "../lib/pageActivity";
import {updateSwitches} from '../lib/operations';
import {newDevice,quiet,notifyOnce} from '../lib/routine';
import {showToast} from '../lib/toast';
import {runOutbox} from '../lib/chatOutbox';
import { readFields } from "../lib/chatRead";
import { mapChatMessageDTO } from "../lib/chatMessageMapper";
import { emitAccountStateChanged } from "../lib/accountStateSync";
import { emitFriendRequestsUpdated } from "../lib/friendRequestBadge";
import type { Chat, ChatDTO, ChatMessage, ChatMessageDTO, ChatSyncStateDTO } from "../types";

const SYNC_LIMIT = 50;
const MESSAGE_CACHE_PAGE_SIZE = 30;
const LIVE_THREAD_REPAIR_INTERVAL = 15_000;
const CURSOR_KEY_PREFIX = "sermo-sync-v2-cursor:";
const STATE_CURSOR_KEY_PREFIX = "sermo-state-events-cursor:";
const DEBUG_SYNC = false;

interface PopupState {
  chatId: number | null;
  title: string;
  preview: string;
  count: number;
  avatarUri?: string;
}

interface NestedMessageEventPayload {
  chat_id: number;
  message: ChatMessageDTO;
}

function formatChatListTime(value: number) {
  const date = new Date(value * 1000);
  const now = new Date();
  const diff = now.getTime() - date.getTime();
  const minutes = Math.max(1, Math.floor(diff / 60000));

  if (minutes < 60) return i18n.t("time.justNow");

  const sameDay = date.toDateString() === now.toDateString();
  if (sameDay) {
    return i18n.t("time.hoursAgo", { count: Math.floor(minutes / 60) });
  }

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (date.toDateString() === yesterday.toDateString()) return i18n.t("time.yesterday");

  return new Intl.DateTimeFormat(getActiveLocale(), { month: "numeric", day: "numeric" }).format(date);
}

function sortChats(items: Chat[]) {
  return [...items].sort((left, right) => Number(right.pinned) - Number(left.pinned) || right.lastActivity - left.lastActivity);
}

function getDirectPeer(chat: ChatDTO, currentUserId: number) {
  return chat.members.find((member) => member.user_id !== currentUserId) ?? chat.members[0] ?? null;
}

function mapChat(chat: ChatDTO, currentUserId: number): Chat {
  const peer = chat.group ? null : getDirectPeer(chat, currentUserId);
  const title = chat.title || peer?.name || i18n.t("chat.unnamed");
  const presence = peer?.presence_status ?? (peer?.is_alive ? "online" : "offline");
  const isOwner = Boolean(chat.group && chat.owner?.user_id === currentUserId);
  const members = [...chat.members]
    .map((member) => ({
      userId: member.user_id,
      name: member.name,
      avatarUri: member.avatar_uri,
      isSelf: member.user_id === currentUserId,
      isOwner: Boolean(chat.owner?.user_id === member.user_id),
      online: Boolean(member.is_alive),
    }))
    .sort((left, right) => {
      if (left.isOwner !== right.isOwner) return left.isOwner ? -1 : 1;
      if (left.isSelf !== right.isSelf) return left.isSelf ? -1 : 1;
      return left.name.localeCompare(right.name, getActiveLocale());
    });

  const lastActivity = chat.last_message?.created_at ?? chat.last_chat_at;

  return {
    id: chat.chat_id,
    title,
    avatarUri: peer?.avatar_uri,
    subtitle: chat.group ? i18n.t("chat.memberCount", { count: chat.members.length }) : i18n.t(`presence.${presence}`),
    signature: chat.group ? "" : peer?.signature,
    ...chatListPreviewFromDto(chat.last_message),
    time: formatChatListTime(lastActivity),
    lastActivity,
    unread: chat.unread_count ?? 0,
    readAt: chat.last_read_at,
    readThrough: chat.last_read_message_id,
    online: chat.group ? false : Boolean(peer?.is_alive),
    presence: chat.group ? undefined : presence,
    verified: Boolean(peer?.verified),
    official: Boolean(peer?.official),
    operator: Boolean(peer?.operator),
    members: chat.members.length,
    type: chat.group ? "group" : "direct",
    isOwner,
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
      actions: chat.group
        ? (isOwner ? [i18n.t("chat.inviteMembers"), i18n.t("chat.disband")] : [i18n.t("chat.leave")])
        : [i18n.t("chat.friendRequest"), i18n.t("chat.mute")],
      members,
    },
    messages: [],
  };
}

function getCursorKey(scope: string) {
  return `${CURSOR_KEY_PREFIX}${scope}`;
}

function readCursor(scope: string) {
  if (typeof window === "undefined") return null;
  const value = window.localStorage.getItem(getCursorKey(scope));
  if (!value) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function persistCursor(scope: string, value: number) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(getCursorKey(scope), String(value));
}

function getStateCursorKey(scope: string) {
  return `${STATE_CURSOR_KEY_PREFIX}${scope}`;
}

function readStateCursor(scope: string) {
  if (typeof window === "undefined") return null;
  const value = window.localStorage.getItem(getStateCursorKey(scope));
  if (!value) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function persistStateCursor(scope: string, value: number) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(getStateCursorKey(scope), String(value));
}

function previewFromMessage(message: ChatMessage) {
  if (message.kind === "image") return i18n.t("message.imagePlaceholder");
  if (message.kind === "video") return i18n.t("message.videoPlaceholder");
  if (message.kind === "audio") return i18n.t("message.audioPlaceholder");
  if (message.kind === "file") return i18n.t("message.filePlaceholder");
  if (message.kind === "location") return i18n.t("message.locationPlaceholder");
  if (message.kind === "activity") return i18n.t("message.activityPlaceholder");
  if (message.kind === "text") return formatMentionTokens(message.text, message.mentions ?? [], true).replace(/\s{2,}/g, " ").trimEnd() || i18n.t("message.new");
  return message.text || i18n.t("message.new");
}

function isChatMessageDTO(value: unknown): value is ChatMessageDTO {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<ChatMessageDTO>;
  return (
    typeof candidate.message_id === "number" &&
    typeof candidate.content === "string" &&
    typeof candidate.created_at === "number" &&
    typeof candidate.user === "object" &&
    candidate.user !== null
  );
}

function normalizeSyncItems(
  items: unknown[],
  currentUserId: number,
  fallbackChatId: number | null
): SyncedChatMessageItem[] {
  return items
    .map((raw) => {
      if (!raw || typeof raw !== "object") return null;

      const candidate = raw as Partial<NestedMessageEventPayload> & Partial<ChatMessageDTO> & { message?: unknown; chat_id?: number };
      const messageSource = isChatMessageDTO(candidate.message) ? candidate.message : isChatMessageDTO(candidate) ? candidate : null;
      const chatId = typeof candidate.chat_id === "number" ? candidate.chat_id : fallbackChatId;

      if (!messageSource || !chatId) return null;

      return {
        chatId,
        message: mapChatMessageDTO(messageSource, currentUserId),
      };
    })
    .filter((item): item is SyncedChatMessageItem => Boolean(item));
}

export function GlobalMessageSync() {
  const { session } = useAuth();
  const { scope: preferenceScope, preferences: { presence_mode: presenceMode }, refreshAutomaticPresence } = useInterfacePreferences();
  const location = useLocation();
  const navigate = useNavigate();
  const features = useSpaceFeatures();
  const pageActive = usePageActive();
  const [messageCursorScope, setMessageCursorScope] = useState<string | null>(null);
  const [afterStateEventId, setAfterStateEventId] = useState<number | null>(null);
  const [popup, setPopup] = useState<PopupState | null>(null);
  const [popupDragOffset, setPopupDragOffset] = useState(0);
  const [popupDragging, setPopupDragging] = useState(false);
  const cursorRef = useRef<number | null>(null);
  const popupPointerRef = useRef<{ pointerId: number; startY: number } | null>(null);
  const suppressPopupClickRef = useRef(false);
  const stateSyncInFlightRef = useRef(false);
  const stateCursorRef = useRef<number | null>(null);
  const presencePollCountRef = useRef(0);
  const presenceBaselineRef = useRef<Map<number, boolean> | null>(null);
  const sessionUserId = session?.user.user_id ?? null;
  const sessionAccessToken = session?.accessToken ?? null;
  const scope = session ? buildChatCacheScope(session.user.space_id, session.user.user_id) : null;
  useEffect(() => {
    if (scope && sessionUserId && features.ready && features.chatEnabled && pageActive)
      return runOutbox(scope,sessionUserId);
  },[scope,sessionUserId,features.ready,features.chatEnabled,pageActive]);
  const gestureScope = getGestureLockScope(session);
  const activeChatId = useMemo(() => {
    const matched = matchPath("/app/chats/:chatId", location.pathname) ?? matchPath("/app/submissions/:chatId", location.pathname);
    const id = Number(matched?.params.chatId);
    return Number.isSafeInteger(id) && id > 0 ? id : null;
  }, [location.pathname]);

  useEffect(() => {
    if (!preferenceScope || !pageActive || presenceMode !== "auto") return;
    const controller = new AbortController();
    const refresh = () => void refreshAutomaticPresence(controller.signal).catch(() => undefined);
    refresh();
    const timer = window.setInterval(refresh, 60_000);
    return () => { controller.abort(); window.clearInterval(timer); };
  }, [pageActive, preferenceScope, presenceMode, refreshAutomaticPresence]);

  useEffect(() => {
    installWebReminderAudioUnlock();
  }, []);

  useEffect(() => {
    if (!scope || !session || !features.ready || !features.chatEnabled) {
      setMessageCursorScope(null);
      cursorRef.current = null;
      presenceBaselineRef.current = null;
      return;
    }

    const existing = readCursor(scope);
    if (existing !== null && existing >= 0) {
      if (DEBUG_SYNC) {
        console.log("[sync] reuse stored cursor", { scope, after: existing });
      }
      cursorRef.current = existing;
      setMessageCursorScope(scope);
      return;
    }

    cursorRef.current = null;
    setMessageCursorScope(null);
    if (!pageActive) return;

    let cancelled = false;
    let retryTimer: number | null = null;
    const controller = new AbortController();

    const establishBaseline = async (attempt = 0) => {
      try {
        const baseline = await api.getMessageEventsSyncBaseline(controller.signal);
        if (cancelled) return;
        const cursor = Math.max(0, baseline.next_after);
        cursorRef.current = cursor;
        persistCursor(scope, cursor);
        setMessageCursorScope(scope);
        recordChatHealth(scope, true);
      } catch {
        if (cancelled || controller.signal.aborted) return;
        recordChatHealth(scope, false);
        const delay = Math.min(30_000, 2_000 * 2 ** attempt);
        retryTimer = window.setTimeout(() => void establishBaseline(attempt + 1), delay);
      }
    };

    void establishBaseline();
    return () => {
      cancelled = true;
      controller.abort();
      if (retryTimer !== null) window.clearTimeout(retryTimer);
    };
  }, [features.chatEnabled, features.ready, pageActive, scope, sessionAccessToken, sessionUserId]);

  useEffect(() => {
    if (!scope || !session || !features.ready) {
      setAfterStateEventId(null);
      stateCursorRef.current = null;
      return;
    }

    const existing = readStateCursor(scope);
    if (existing !== null && existing >= 0) {
      stateCursorRef.current = existing;
      setAfterStateEventId(existing);
      return;
    }

    stateCursorRef.current = null;
    setAfterStateEventId(null);
    if (!pageActive) return;

    let cancelled = false;
    let retryTimer: number | null = null;
    const controller = new AbortController();

    const establishBaseline = async (attempt = 0) => {
      try {
        const baseline = await api.getUserStateEventsSyncBaseline(controller.signal);
        if (cancelled) return;
        updateSwitches(scope,baseline.features);
        if(newDevice(scope,baseline.routine))showToast(i18n.t('devices.new'));
        const cursor = Math.max(0, baseline.next_after);
        stateCursorRef.current = cursor;
        setAfterStateEventId(cursor);
        persistStateCursor(scope, cursor);
      } catch {
        if (cancelled || controller.signal.aborted) return;
        const delay = Math.min(30_000, 2_000 * 2 ** attempt);
        retryTimer = window.setTimeout(() => void establishBaseline(attempt + 1), delay);
      }
    };

    void establishBaseline();
    return () => {
      cancelled = true;
      controller.abort();
      if (retryTimer !== null) window.clearTimeout(retryTimer);
    };
  }, [features.ready, pageActive, scope, sessionAccessToken, sessionUserId]);

  useEffect(() => {
    if (!pageActive || !scope || !session || afterStateEventId === null || !features.ready) return;

    let cancelled = false;
    const poll = async () => {
      if (stateSyncInFlightRef.current) return;
      stateSyncInFlightRef.current = true;
      try {
        let cursor = stateCursorRef.current ?? afterStateEventId;
        let hasMore = true;
        let loopCount = 0;
        let chatsChanged = false;
        let shortcutsChanged = false;
        let friendsChanged = false;
        let friendRequestsChanged = false;
        const receipts = new Map<number, ChatSyncStateDTO>();

        while (hasMore && loopCount < 5) {
          const response = await api.getUserStateEventsSync({ after: cursor, limit: SYNC_LIMIT });
          if(cancelled)return;
          updateSwitches(scope,response.features);
          if(newDevice(scope,response.routine))showToast(i18n.t('devices.new'));
          for (const state of response.read_states ?? []) receipts.set(state.chat_id, state);
          response.events.forEach((event) => {
            if (event.kind === "scheduled.changed") {
              if (event.resource_id) cacheSchedule(scope, event.resource_id, null);
              window.dispatchEvent(new CustomEvent("sermo:scheduled-changed", { detail: { scope, chatId: event.resource_id } }));
            }
            chatsChanged ||= event.kind === "chats.changed";
            shortcutsChanged ||= event.kind === 'chat_shortcuts.changed';
            friendsChanged ||= event.kind === "friends.changed";
            friendRequestsChanged ||= event.kind === "friend_requests.changed";
          });
          cursor = response.next_after;
          hasMore = response.has_more;
          loopCount += 1;
          if (!response.events.length && !response.has_more) break;
        }

        if (cancelled) return;
        if(shortcutsChanged)void refreshChatShortcuts(scope).catch(()=>undefined);
        if (chatsChanged && features.chatEnabled) {
          const freshChats = sortChats((await api.getChats()).map((chat) => mapChat(chat, session.user.user_id)));
          if (cancelled) return;
          await chatCache.persistChatList(scope, freshChats, "server");
          presenceBaselineRef.current = new Map(freshChats.map((chat) => [chat.id, chat.online]));
        }

        if (friendsChanged || friendRequestsChanged) {
          const [friendRows, requestRows] = await Promise.all([api.getFriends(), api.getFriendRequests()]);
          if (cancelled) return;
          emitAccountStateChanged({
            chats: chatsChanged,
            friends: friendsChanged,
            friendRequests: friendRequestsChanged,
            friendRows,
            requestRows,
          });
          emitFriendRequestsUpdated(requestRows.incoming.filter((request) => request.status === 0).length);
        }

        if (receipts.size && !cancelled) {
          const list = chatCache.getChatList(scope)?.chats;
          if (list) void chatCache.persistChatList(scope,list.map(chat => receipts.has(chat.id)
            ? {...chat, ...readFields(chat,receipts.get(chat.id))} : chat));
          emitChatSync({scope,afterMessageId:cursorRef.current ?? 0,items:[],removed:[],chatStates:[...receipts.values()]});
        }
        if (cursor !== (stateCursorRef.current ?? afterStateEventId)) {
          stateCursorRef.current = cursor;
          setAfterStateEventId(cursor);
          persistStateCursor(scope, cursor);
        }
      } catch (error) {
        if (cancelled || (error instanceof ApiError && error.status === 401)) return;
      } finally {
        stateSyncInFlightRef.current = false;
      }
    };

    void poll();
    const timer = window.setInterval(() => void poll(), 3_000);
    return () => {
      cancelled = true;
      stateSyncInFlightRef.current = false;
      window.clearInterval(timer);
    };
  }, [afterStateEventId, features.chatEnabled, features.ready, pageActive, scope, sessionAccessToken, sessionUserId]);

  useEffect(() => {
    if (!pageActive || !scope || !session || messageCursorScope !== scope || !features.ready || !features.chatEnabled) return;

    let cancelled = false;
    let polling = false;
    let cacheWork = Promise.resolve();
    let lastActiveThreadCheck = Date.now();
    const controller = new AbortController();

    const applyToCache = async (
      items: SyncedChatMessageItem[], chatStates: Map<number, ChatSyncStateDTO>, removedIds: Set<number>,
      checkActiveThread: boolean,
    ) => {
      const grouped = new Map<number, SyncedChatMessageItem[]>();
      const threadWindows: NonNullable<ChatSyncEventDetail["threadWindows"]> = [];

      items.forEach((item) => {
        const bucket = grouped.get(item.chatId) ?? [];
        bucket.push(item);
        grouped.set(item.chatId, bucket);
      });

      if (activeChatId && checkActiveThread && !grouped.has(activeChatId)) grouped.set(activeChatId, []);

      for (const [chatId, incoming] of grouped) {
        const existingThread = chatCache.getThread(scope, chatId) ?? (await chatCache.hydrateThread(scope, chatId));
        if (cancelled) return;
        if (!existingThread && chatId !== activeChatId) continue;
        try {
          const rows = await api.getMessages({ chat_id: chatId, limit: MESSAGE_CACHE_PAGE_SIZE + 1 }, controller.signal);
          if (cancelled) return;
          const latest = sortMessages(
            rows.slice(0, MESSAGE_CACHE_PAGE_SIZE)
              .filter(message => !removedIds.has(message.message_id))
              .map(message => mapChatMessageDTO(message, session.user.user_id)),
          );
          const hasOlderMessages = rows.length > MESSAGE_CACHE_PAGE_SIZE;
          const cached = mergeMessages(chatCache.getThread(scope, chatId)?.messages ?? existingThread?.messages ?? [], incoming.map(item => item.message));
          const repair = latestWindowRepair(cached, latest);
          const snapshot = {
            messages: mergeMessages(repair.replace ? cached.filter(message => typeof message.id !== "number") : cached, repair.missing),
            hasOlderMessages: hasOlderMessages || (!repair.replace && Boolean(existingThread?.hasOlderMessages)),
            hasNewerMessages: false,
            scrollTop: existingThread?.scrollTop ?? 0,
            updatedAt: Date.now(),
          };
          chatCache.setThread(scope, chatId, snapshot);
          void chatCache.persistThread(scope, chatId, snapshot);
          if (chatId === activeChatId) threadWindows.push({ chatId, messages: latest, hasOlderMessages });
        } catch {
          // Live events have already been delivered; the next pass can repair the window.
        }
      }

      if (threadWindows.length && !cancelled) {
        emitChatSync({ scope, afterMessageId: cursorRef.current ?? 0, items: [], removed: [], chatStates: [], threadWindows });
      }
      if (!items.length && !chatStates.size) return;

      let listRecord = chatCache.getChatList(scope) ?? (await chatCache.hydrateChatList(scope));
      const hasMissingChats = listRecord?.chats
        ? [...grouped.keys()].some((chatId) => !listRecord?.chats.some((chat) => chat.id === chatId))
        : true;

      if (!listRecord?.chats.length || hasMissingChats) {
        try {
          const freshChats = sortChats((await api.getChats()).map((chat) => mapChat(chat, session.user.user_id)));
          if (cancelled) return;
          await chatCache.persistChatList(scope, freshChats, "server");
          listRecord = chatCache.getChatList(scope);
        } catch {
          listRecord = chatCache.getChatList(scope) ?? listRecord;
        }
      }

      if (!listRecord?.chats.length) return;

      const nextChats = sortChats(
        listRecord.chats.map((chat) => {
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
      );

      chatCache.setChatList(scope, nextChats);
      void chatCache.persistChatList(scope, nextChats);
    };

    const applyRemovalsToCache = async (removed: Array<{ chatId: number; messageId: number }>) => {
      const grouped = new Map<number, Set<number>>();
      removed.forEach(({ chatId, messageId }) => {
        const ids = grouped.get(chatId) ?? new Set<number>();
        ids.add(messageId);
        grouped.set(chatId, ids);
      });
      for (const [chatId, ids] of grouped) {
        const thread = chatCache.getThread(scope, chatId) ?? (await chatCache.hydrateThread(scope, chatId));
        if (!thread) continue;
        const removedMessages = thread.messages.filter((message) => typeof message.id === "number" && ids.has(message.id));
        removedMessages.forEach((message) => purgeCachedMedia([message.payload?.uri, message.payload?.thumbnail_uri]));
        const snapshot = {
          ...thread,
          messages: thread.messages.filter((message) => typeof message.id !== "number" || !ids.has(message.id)),
          updatedAt: Date.now(),
        };
        chatCache.setThread(scope, chatId, snapshot);
        await chatCache.persistThread(scope, chatId, snapshot);
      }
    };

    const refreshPresence = async (accessSuppressed: boolean) => {
      try {
        const freshChats = sortChats((await api.getChats()).map(chat => mapChat(chat, session.user.user_id)));
        if (cancelled) return;
        const previousPresence = presenceBaselineRef.current;
        const newlyOnline = freshChats.find(chat => chat.type === "direct" && chat.online
          && previousPresence?.get(chat.id) === false && chat.onlineReminderEnabled);
        presenceBaselineRef.current = new Map(freshChats.map(chat => [chat.id, chat.online]));
        void chatCache.persistChatList(scope, freshChats, "server");
        if (!newlyOnline || accessSuppressed || isGestureAccessSuppressed(gestureScope)||quiet(scope)) return;
        setPopup({ chatId: newlyOnline.id, title: newlyOnline.title, preview: i18n.t("presence.justOnline"), count: 1, avatarUri: newlyOnline.avatarUri });
        notifyOnce(scope,'presence:'+newlyOnline.id+':'+Math.floor(Date.now()/30000),playWebReminderSound);
      } catch {
        // Presence refresh is independent of message delivery.
      }
    };

    const queueCacheWork = (
      items: SyncedChatMessageItem[], removed: ChatSyncEventDetail["removed"],
      chatStates: Map<number, ChatSyncStateDTO>, removedIds: Set<number>,
    ) => {
      const checkActiveThread = activeChatId !== null && (
        items.some(item => item.chatId === activeChatId) || Date.now() - lastActiveThreadCheck >= LIVE_THREAD_REPAIR_INTERVAL
      );
      if (checkActiveThread) lastActiveThreadCheck = Date.now();
      if (!items.length && !removed.length && !chatStates.size && !checkActiveThread) return;
      // Keep cache writes in order without holding up the next event poll.
      cacheWork = cacheWork.then(async () => {
        if (cancelled) return;
        if (removed.length) await applyRemovalsToCache(removed);
        if (cancelled) return;
        await applyToCache(items, chatStates, removedIds, checkActiveThread);
        if (!cancelled && removed.length) {
          const rows = await api.getChats();
          if (!cancelled) void chatCache.persistChatList(scope, sortChats(rows.map(chat => mapChat(chat, session.user.user_id))), "server");
        }
      }).catch(() => undefined);
    };

    const poll = async () => {
      const accessSuppressed = isGestureAccessSuppressed(gestureScope);
      if (accessSuppressed) {
        setPopup(null);
      }
      if (polling || cursorRef.current === null) {
        if (DEBUG_SYNC) {
          console.log("[sync] skip overlapping poll");
        }
        return;
      }

      polling = true;
      try {
        presencePollCountRef.current += 1;
        if (presencePollCountRef.current % 5 === 0) void refreshPresence(accessSuppressed);

        let cursor = cursorRef.current;
        let hasMore = true;
        let loopCount = 0;
        const allItems: SyncedChatMessageItem[] = [];
        const allRemoved: Array<{ chatId: number; messageId: number }> = [];
        const removedIds = new Set<number>();
        const allChatStates = new Map<number, ChatSyncStateDTO>();

        while (hasMore && loopCount < 5) {
          if (DEBUG_SYNC) {
            console.log("[sync] request", { after: cursor, limit: SYNC_LIMIT, loopCount });
          }
          const response = await api.getMessageEventsSync({ after: cursor, limit: SYNC_LIMIT }, controller.signal);
          if (cancelled) return;
          for (const event of response.events) {
            if (event.type === "message.hidden" || event.type === "message.recalled") removedIds.add(event.message_id);
            else if (event.message) removedIds.delete(event.message_id);
          }
          const normalizedItems = normalizeSyncItems(
            response.events.filter((event) => (event.type === "message.created" || event.type === "message.restored" || event.type === "message.updated") && event.message).map((event) => ({ chat_id: event.chat_id, message: event.message })),
            session.user.user_id,
            activeChatId
          );
          const createdIds=new Set(response.events.filter(event=>event.type==='message.created'||event.type==='message.restored').map(event=>event.message_id));
          const updatedIds=new Set(response.events.filter(event=>event.type==='message.updated'&&!createdIds.has(event.message_id)).map(event=>event.message_id));
          const restoredIds = new Set(response.events.filter(event => event.type === "message.restored").map(event => event.message_id));
          normalizedItems.forEach((item) => {
            const id = Number(item.message.id);
            if (updatedIds.has(id)) item.updated = true;
            if (restoredIds.has(id)) item.restored = true;
          });
          const removed = response.events
            .filter((event) => event.type === "message.hidden" || event.type === "message.recalled")
            .map((event) => ({ chatId: event.chat_id, messageId: event.message_id }));
          const nextCursor = response.next_after;
          if (DEBUG_SYNC) {
            console.log("[sync] response", {
              rawNextAfter: response.next_after,
              items: response.events.length,
              hasMore: response.has_more,
              resolvedNextCursor: nextCursor,
            });
          }
          cursor = nextCursor;
          hasMore = response.has_more;
          loopCount += 1;

          allItems.push(...normalizedItems);
          allRemoved.push(...removed);
          (response.chat_states ?? []).forEach((state) => allChatStates.set(state.chat_id, state));

          if (!response.events.length && !response.has_more) break;
        }

        recordChatHealth(scope, true);

        if (cancelled) return;

        const items = allItems.filter(item => !removedIds.has(Number(item.message.id)));
        const removed = allRemoved.filter(item => removedIds.has(item.messageId));
        if (items.length || removed.length || allChatStates.size) {
          emitChatSync({ scope, afterMessageId: cursor, items, removed, chatStates: [...allChatStates.values()] });
        }
        if (cursor !== cursorRef.current) {
          cursorRef.current = cursor;
          persistCursor(scope, cursor);
        }

        queueCacheWork(items, removed, allChatStates, removedIds);

        const gaming = Boolean(document.querySelector('[data-game-room]'));
        const byId = new Map(chatCache.getChatList(scope)?.chats.map(row=>[row.id,row]));
        const otherChatItems = items.filter((item) => {
          const pref=byId.get(item.chatId);
          if(pref?.notificationsMuted || (pref?.organizer?.snoozed_until??0)>Date.now()/1000)return false;
          if ((!gaming && item.chatId === activeChatId) || item.message.from !== "other" || item.message.kind === "system" || item.message.kind === "voice_call") return false;
          const readState = allChatStates.get(item.chatId);
          if (!readState || readState.unread_count <= 0) return false;
          return readState.last_read_at === null || item.message.createdAt > readState.last_read_at ||
            (item.message.createdAt===readState.last_read_at && typeof item.message.id==='number' &&
              readState.last_read_message_id!=null && item.message.id>readState.last_read_message_id);
        });
        if (!otherChatItems.length||quiet(scope)) return;
        if (accessSuppressed || isGestureAccessSuppressed(gestureScope)) {
          setPopup(null);
          return;
        }

        const latest = otherChatItems[otherChatItems.length - 1];
        const uniqueChatIds = new Set(otherChatItems.map((item) => item.chatId));
        const chatList = chatCache.getChatList(scope)?.chats ?? [];
        const chat = chatList.find((item) => item.id === latest.chatId);

        setPopup({
          chatId: uniqueChatIds.size === 1 ? latest.chatId : null,
          title: uniqueChatIds.size === 1 ? chat?.title ?? latest.message.name : i18n.t("message.newInChats", { count: uniqueChatIds.size }),
          preview: uniqueChatIds.size === 1 ? previewFromMessage(latest.message) : `${chat?.title ?? latest.message.name}: ${previewFromMessage(latest.message)}`,
          count: otherChatItems.length,
          avatarUri: uniqueChatIds.size === 1 ? chat?.avatarUri ?? latest.message.avatarUri : undefined,
        });
        notifyOnce(scope,'message:'+latest.chatId+':'+latest.message.id,playWebReminderSound);

      } catch (error) {
        if (cancelled) return;
        recordChatHealth(scope, false);
        if (DEBUG_SYNC) {
          console.error("[sync] poll failed", error);
        }
        if (error instanceof ApiError && error.status === 401) return;
        queueCacheWork([], [], new Map(), new Set());
      } finally {
        polling = false;
      }
    };

    void poll();
    const timer = window.setInterval(() => void poll(), 3_000);
    return () => {
      cancelled = true;
      controller.abort();
      window.clearInterval(timer);
    };
  }, [activeChatId, messageCursorScope, features.chatEnabled, features.ready, gestureScope, pageActive, scope, sessionAccessToken, sessionUserId]);

  useEffect(() => {
    if (!pageActive) setPopup(null);
  }, [pageActive]);

  useEffect(() => {
    if (!popup) return;
    setPopupDragOffset(0);
    setPopupDragging(false);
    const timer = window.setTimeout(() => setPopup(null), 4200);
    return () => window.clearTimeout(timer);
  }, [popup]);

  useEffect(() => {
    if (!popup?.chatId || activeChatId !== popup.chatId || document.querySelector('[data-game-room]')) return;
    setPopup(null);
  }, [activeChatId, popup]);

  if (!session || !features.chatEnabled || !popup) return null;

  const portraitGame = () => Boolean(document.querySelector('[data-game-room]') &&
    matchMedia('(any-pointer: coarse) and (max-width: 980px) and (orientation: portrait)').matches);
  const popupAxis = (event: ReactPointerEvent<HTMLButtonElement>) => portraitGame() ? -event.clientX : event.clientY;
  const handlePopupPointerDown = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (event.pointerType === "mouse") return;
    popupPointerRef.current = { pointerId: event.pointerId, startY: popupAxis(event) };
    suppressPopupClickRef.current = false;
    setPopupDragging(true);
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handlePopupPointerMove = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const pointer = popupPointerRef.current;
    if (!pointer || pointer.pointerId !== event.pointerId) return;
    const offset = Math.min(0, popupAxis(event) - pointer.startY);
    if (offset < -6) suppressPopupClickRef.current = true;
    setPopupDragOffset(offset);
  };

  const finishPopupGesture = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const pointer = popupPointerRef.current;
    if (!pointer || pointer.pointerId !== event.pointerId) return;
    const finalOffset = Math.min(0, popupAxis(event) - pointer.startY);
    popupPointerRef.current = null;
    setPopupDragging(false);
    if (finalOffset <= -34) {
      suppressPopupClickRef.current = true;
      setPopup(null);
      return;
    }
    setPopupDragOffset(0);
  };

  return (
    <button
      className={`chat-sync-popup${popupDragging ? " is-dragging" : ""}`}
      onClick={() => {
        if (suppressPopupClickRef.current) {
          suppressPopupClickRef.current = false;
          return;
        }
        setPopup(null);
        const openChat = () => navigate(popup.chatId ? `/app/chats/${popup.chatId}` : "/app/chats");
        if (window.dispatchEvent(new CustomEvent(GAME_NAVIGATION_EVENT,{detail:openChat,cancelable:true}))) openChat();
      }}
      onPointerCancel={finishPopupGesture}
      onPointerDown={handlePopupPointerDown}
      onPointerMove={handlePopupPointerMove}
      onPointerUp={finishPopupGesture}
      style={{ "--popup-drag-y": `${popupDragOffset}px` } as CSSProperties}
      type="button"
    >
      <UserAvatar className="chat-sync-popup-avatar" name={popup.title} uri={popup.avatarUri} />
      <div className="chat-sync-popup-copy">
        <strong>{popup.title}</strong>
        <span>{popup.preview}</span>
      </div>
      {popup.count > 1 ? <span className="chat-sync-popup-count">{popup.count}</span> : null}
    </button>
  );
}
