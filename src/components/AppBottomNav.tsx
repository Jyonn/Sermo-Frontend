import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link, matchPath, useLocation } from "react-router-dom";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth";
import { buildChatCacheScope, chatCache, CHAT_LIST_UPDATED_EVENT } from "../lib/chatCache";
import { FRIEND_REQUESTS_UPDATED_EVENT } from "../lib/friendRequestBadge";
import { announceSquareStatus, SQUARE_NOTIFICATIONS_UPDATED_EVENT, type SquareBadgeStatus } from "../lib/squareNotifications";
import { UnreadIndicator } from "./UnreadIndicator";
import { SlidingGlassSelection } from "./SlidingGlassSelection";
import {UpdateAvailableDot} from './UpdateAvailableDot';
import {useCallShortcutDiscovery} from '../lib/callShortcutDiscovery';
import {usePersonalTheme} from '../lib/personalTheme';
import {useInterfacePreferences} from '../lib/interfacePreferences';
import { useSpaceFeatures } from "../lib/spaceFeatures";
import { useSpaceBrand } from "../lib/spaceBrand";
import { canManageOAuthApplications } from "../lib/oauthDeveloperAccess";
import { SpaceAvatar, UserAvatar } from "./UserAvatar";
import { useI18n, type TranslationKey } from "../lib/language";
import { usePageActive } from "../lib/pageActivity";
import { useShortViewport } from "../lib/compactViewport";
import { preloadRouteForPath, preloadRouteResource } from "../lib/routeResources";

const mobileRoutes = [
  { key: "chats", href: "/app/chats", icon: "chat", labelKey: "nav.chats" },
  { key: "square", href: "/app/square", icon: "explore", labelKey: "nav.square" },
  { key: "submissions", href: "/app/submissions", icon: "outbox", labelKey: "submission.title" },
  { key: "research", href: "/app/research", icon: "science", labelKey: "research.title" },
  { key: "notifications", href: "/app/notifications", icon: "forum", labelKey: "nav.contacts" },
  { key: "developer", href: "/app/developer", icon: "code", labelKey: "nav.developer" },
  { key: "menu", href: "/app/menu", icon: "menu", labelKey: "nav.menu" },
] as const;

function activeKey(pathname: string) {
  if (pathname.startsWith("/app/research")) return "research";
  if (pathname.startsWith("/app/chats")) return "chats";
  if (pathname.startsWith("/app/submissions")) return "submissions";
  if (pathname.startsWith("/app/square")) return "square";
  if (pathname.startsWith("/app/notifications")) return "notifications";
  if (pathname.startsWith("/app/developer")) return "developer";
  if (pathname.startsWith("/app/menu")) return "menu";
  return null;
}

export function AppBottomNav() {
  const {pending:callShortcutNew}=useCallShortcutDiscovery();
  const {pending:themeNew}=usePersonalTheme();
  const {loaded: preferencesLoaded, preferences} = useInterfacePreferences();
  const offlineDisplayNew = preferencesLoaded && !preferences.offline_display_seen;
  const shortViewport = useShortViewport();
  const location = useLocation();
  const { session, patchSessionUser } = useAuth();
  const space = useSpaceBrand();
  const features = useSpaceFeatures();
  const { t } = useI18n();
  const pageActive = usePageActive();
  const loadedIdentityRef = useRef<string | null>(null);
  const sessionUserId = session?.user.user_id ?? null;
  const sessionSpaceId = session?.user.space_id ?? null;
  const sessionAccessToken = session?.accessToken ?? null;
  const effectivePathname = location.pathname === "/friend-invite" && session ? "/app/chats" : location.pathname;
  const cacheScope = useMemo(
    () => (sessionSpaceId && sessionUserId ? buildChatCacheScope(sessionSpaceId, sessionUserId) : null),
    [sessionSpaceId, sessionUserId]
  );
  const [totalUnread, setTotalUnread] = useState(0);
  const [incomingRequestCount, setIncomingRequestCount] = useState(0);
  const [squareUnread, setSquareUnread] = useState(0);
  const [squareHasFreshContent, setSquareHasFreshContent] = useState(false);
  const [desktopCollapsed, setDesktopCollapsed] = useState(() => localStorage.getItem("sermo:desktop-nav-collapsed") === "1");
  const desktopNavigationActive = Boolean(session && effectivePathname.startsWith("/app/"));

  useEffect(() => {
    if (!session) {
      loadedIdentityRef.current = null;
      return;
    }
    if (!pageActive) return;

    const identityKey = `${session.user.space_id}:${session.user.user_id}`;
    if (loadedIdentityRef.current === identityKey) return;
    loadedIdentityRef.current = identityKey;

    void api
      .getUserMe()
      .then((user) => {
        patchSessionUser({
          name: user.name,
          official: user.official,
          avatar_type: user.avatar_type,
          avatar_uri: user.avatar_uri,
          verified: user.verified,
          growth_level: user.growth_level,
          is_permanent_vip: user.is_permanent_vip,
          chat_bubble_style: user.chat_bubble_style,
          avatar_frame_style: user.avatar_frame_style,
        });
      })
      .catch(() => {
        if (loadedIdentityRef.current === identityKey) loadedIdentityRef.current = null;
      });
  }, [pageActive, patchSessionUser, sessionAccessToken, sessionSpaceId, sessionUserId]);

  useLayoutEffect(() => {
    if (!desktopNavigationActive) {
      delete document.documentElement.dataset.desktopNav;
      return;
    }
    document.documentElement.dataset.desktopNav = desktopCollapsed ? "collapsed" : "expanded";
    localStorage.setItem("sermo:desktop-nav-collapsed", desktopCollapsed ? "1" : "0");
    return () => {
      delete document.documentElement.dataset.desktopNav;
    };
  }, [desktopCollapsed, desktopNavigationActive]);

  useEffect(() => {
    if (!cacheScope) {
      setTotalUnread(0);
      return;
    }

    let cancelled = false;

    const applyUnread = (scope: string, chats: { unread: number; unreadBadgeMuted?: boolean }[]) => {
      if (scope !== cacheScope || cancelled) return;
      setTotalUnread(chats.reduce((sum, chat) => sum + (chat.unreadBadgeMuted ? 0 : Math.max(0, chat.unread || 0)), 0));
    };

    const inMemory = chatCache.getChatList(cacheScope);
    if (inMemory) {
      applyUnread(cacheScope, inMemory.chats);
    } else {
      void chatCache.hydrateChatList(cacheScope).then((record) => {
        if (!record) return;
        applyUnread(cacheScope, record.chats);
      });
    }

    const handleUpdated = (event: Event) => {
      const detail = (event as CustomEvent<{ scope: string; chats: { unread: number; unreadBadgeMuted?: boolean }[] }>).detail;
      if (!detail) return;
      applyUnread(detail.scope, detail.chats);
    };

    window.addEventListener(CHAT_LIST_UPDATED_EVENT, handleUpdated as EventListener);
    return () => {
      cancelled = true;
      window.removeEventListener(CHAT_LIST_UPDATED_EVENT, handleUpdated as EventListener);
    };
  }, [cacheScope]);

  useEffect(() => {
    if (!session) {
      setIncomingRequestCount(0);
      return;
    }
    if (!pageActive) return;

    let cancelled = false;

    const syncRequests = async () => {
      try {
        const requests = await api.getFriendRequests();
        if (cancelled) return;
        setIncomingRequestCount(requests.incoming.filter((request) => request.status === 0).length);
      } catch {
        if (cancelled) return;
        setIncomingRequestCount(0);
      }
    };

    void syncRequests();

    const handleUpdated = (event: Event) => {
      const detail = (event as CustomEvent<{ incomingCount: number }>).detail;
      if (!detail || cancelled) return;
      setIncomingRequestCount(Math.max(0, detail.incomingCount));
    };

    window.addEventListener(FRIEND_REQUESTS_UPDATED_EVENT, handleUpdated as EventListener);
    return () => {
      cancelled = true;
      window.removeEventListener(FRIEND_REQUESTS_UPDATED_EVENT, handleUpdated as EventListener);
    };
  }, [effectivePathname, pageActive, sessionAccessToken, sessionUserId]);

  useEffect(() => {
    if (!session) {
      setSquareUnread(0);
      setSquareHasFreshContent(false);
      return;
    }
    if (!pageActive) return;
    let cancelled = false;
    let revision = 0;
    const sync = () => { const started = revision; void api.getSquareStatus().then((result) => {
      if (!cancelled && started === revision) {
        announceSquareStatus(result, features.squareExploreEnabled);
      }
    }).catch(() => undefined); };
    const handleUpdated = (event: Event) => {
      const detail = (event as CustomEvent<Partial<SquareBadgeStatus> & { unreadCount: number }>).detail;
      if (detail && !cancelled) {
        revision++;
        setSquareUnread(Math.max(0, detail.unreadCount));
        if (detail.hasFreshContent !== undefined) setSquareHasFreshContent(detail.hasFreshContent);
      }
    };
    window.addEventListener(SQUARE_NOTIFICATIONS_UPDATED_EVENT, handleUpdated as EventListener);
    sync();
    const timer = window.setInterval(sync, 15_000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      window.removeEventListener(SQUARE_NOTIFICATIONS_UPDATED_EVENT, handleUpdated as EventListener);
    };
  }, [effectivePathname, features.squareExploreEnabled, pageActive, sessionAccessToken, sessionUserId]);

  useEffect(() => {
    if (!session || !features.ready) return;
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (connection?.saveData) return;
    const preload = () => {
      if (features.chatEnabled) preloadRouteResource("chats");
      if (features.squareEnabled) preloadRouteResource("square");
    };
    const idleWindow = window as Window & {
      requestIdleCallback?: (callback: () => void, options?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (idleWindow.requestIdleCallback) {
      const idleId = idleWindow.requestIdleCallback(preload, { timeout: 2200 });
      return () => idleWindow.cancelIdleCallback?.(idleId);
    }
    const timer = globalThis.setTimeout(preload, 1200);
    return () => globalThis.clearTimeout(timer);
  }, [features.chatEnabled, features.ready, features.squareEnabled, session]);

  if (!session || !effectivePathname.startsWith("/app/")) return null;
  const isChatDetail = Boolean(
    matchPath("/app/chats/:chatId", effectivePathname)
    || matchPath("/app/submissions/:chatId", effectivePathname)
    || effectivePathname === "/app/submissions/new"
  );

  const current = activeKey(effectivePathname);
  const visibleRoutes = mobileRoutes.filter((route) => {
    if (route.key === "research") return features.ready && features.researchEnabled === true;
    if (route.key === "developer") return canManageOAuthApplications(space, sessionSpaceId ?? undefined);
    if (route.key === "square") return features.squareEnabled;
    if (route.key === "submissions") return features.ready && features.submissionEnabled;
    if (route.key === "chats") return features.ready && features.chatEnabled;
    return true;
  });

  return (
    <nav aria-label={t("nav.main")} className={`mobile-nav app-mobile-nav${isChatDetail ? " is-chat-detail" : ""}${desktopCollapsed ? " is-collapsed" : ""}`}>
      <div className="desktop-nav-head">
        <Link aria-label={t("brand.fullName")} className="desktop-nav-brand" to={!features.ready ? "/app" : features.chatEnabled ? "/app/chats" : "/app/square"}>
          <img alt="" aria-hidden="true" className="desktop-nav-logo" src="/icons/frienden-512.png?v=2" />
          {space ? (
            <>
              <span aria-hidden="true" className="desktop-brand-collaboration-mark">×</span>
              <SpaceAvatar
                className="desktop-nav-space-logo"
                name={space.name}
                uri={space.official_user?.avatar_uri}
              />
            </>
          ) : null}
        </Link>
        <button
          aria-label={desktopCollapsed ? t("nav.expand") : t("nav.collapse")}
          className="desktop-nav-toggle"
          onClick={() => setDesktopCollapsed((current) => !current)}
          title={desktopCollapsed ? t("nav.expand") : t("nav.collapse")}
          type="button"
        >
          <svg aria-hidden="true" viewBox="0 0 24 24">
            <path d="m11 7-5 5 5 5M18 7l-5 5 5 5" />
          </svg>
        </button>
      </div>
      <div className="app-nav-routes">
        <SlidingGlassSelection activeKey={visibleRoutes.some(route => route.key === current) ? current : null} />
        {visibleRoutes.map((route) => (
          <Link
            key={route.key}
            aria-current={current === route.key ? "page" : undefined}
            aria-label={route.key === "square" && (squareUnread > 0 || squareHasFreshContent) ? `${t(route.labelKey as TranslationKey)} · ${squareUnread > 0 ? t("square.unreadCount", { count: squareUnread }) : t("square.freshContent")}` : t(route.labelKey as TranslationKey)}
            className={`nav-button ${current === route.key ? "active" : ""}`}
            onFocus={() => preloadRouteForPath(route.href)}
            onMouseEnter={() => preloadRouteForPath(route.href)}
            onPointerDown={() => preloadRouteForPath(route.href)}
            title={desktopCollapsed ? t(route.labelKey as TranslationKey) : undefined}
            to={route.href}
          >
            <span className="nav-button-icon-wrap">
              <span className="material-symbols-outlined nav-button-icon">{route.icon}</span>
              {route.key === "chats" && totalUnread > 0 ? (
                <UnreadIndicator count={totalUnread} />
              ) : null}
              {route.key === "square" ? <UnreadIndicator count={squareUnread} fresh={squareHasFreshContent} /> : null}
              {route.key === 'menu' ? <UpdateAvailableDot navigation fresh={callShortcutNew || themeNew || offlineDisplayNew}
                label={t(offlineDisplayNew ? 'presence.offlineDisplayNew' : themeNew ? 'menu.themeNew' : 'voice.title')} /> : null}
              {route.key === "notifications" && incomingRequestCount > 0 ? (
                <UnreadIndicator count={incomingRequestCount} />
              ) : null}
            </span>
            <span className="nav-button-label">{t(route.labelKey as TranslationKey)}</span>
          </Link>
        ))}
      </div>
      {!shortViewport ? <Link aria-label={t("menu.switchAccount")} className="desktop-nav-user" title={t("menu.switchAccount")} to="/app/menu?switch-account=1">
        <UserAvatar
          className="mini-avatar"
          userId={session.user.user_id}
          cacheKey={session.user.avatar_cache_key}
          frame={session.user.avatar_frame_style}
          name={session.user.name}
          uri={session.user.avatar_uri}
        />
        <span>{session.user.name}</span>
      </Link> : null}
    </nav>
  );
}
