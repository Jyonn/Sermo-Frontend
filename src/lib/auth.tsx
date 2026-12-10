import type { ReactNode } from "react";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { GestureUnlockScreen } from "../components/GestureLock";
import { RouteResourceState } from "../components/RouteResourceState";
import { api, configureApiAuth, isRenewalRejected, refreshAuthSession } from "./api";
import {
  clearGestureUnlock,
  cacheGestureLockPreference,
  getGestureLastActivity,
  getGestureLockScope,
  initializeDeviceGestureLockAfterMinutes,
  isGestureUnlocked,
  isGestureLockPreferenceEnabled,
  listenGestureLockPreferenceUpdated,
  markGestureActivity,
  markGestureLocked,
  readCachedGestureLockPreference,
} from "./gestureLock";
import { getDetectedSpaceSlug } from "./spaceEntry";
import { rememberRecentSpace } from "./recentSpaces";
import { forgetPwaAccountSession, rememberPwaAccountSession } from "./pwaAccounts";
import { authStorage } from "./storage";
import type { AuthSession, GestureLockPreferenceDTO, JoinResponseDTO } from "../types";
import { i18n } from "./i18n";
import { reconcileWebPushSubscription } from "./webPush";
import { usePageActive } from "./pageActivity";
import { useGestureLockAfterMinutes } from "./useGestureLockAfterMinutes";
import { applySessionUserPatch } from "./sessionUser";
import { needsSessionRenewal, sameSessionAccount, sessionRenewalId } from "./sessionRenewal";
import { isMagicChatTimestamp, type ChatDateMagicWindow } from "./chatDateMagic";

interface AuthContextValue {
  ready: boolean;
  session: AuthSession | null;
  chatDateMagic: ChatDateMagicWindow | null;
  setSession: (session: AuthSession | null) => void;
  patchSessionUser: (patch: Partial<AuthSession["user"]>) => void;
  loginFromJoin: (payload: JoinResponseDTO) => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);
const NO_CHAT_DATE_MAGIC: ChatDateMagicWindow[] = [];

configureApiAuth({
  getSession: () => authStorage.get(),
  setSession: (nextSession) => {
    authStorage.set(nextSession);
  },
});

function toSession(payload: JoinResponseDTO): AuthSession {
  return {
    accessToken: payload.auth.auth,
    refreshToken: payload.auth.refresh,
    user: payload.auth.data,
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const pageActive = usePageActive();
  const [session, setSessionState] = useState<AuthSession | null>(() => authStorage.get());
  const scope = session ? `${session.user.space_id}:${session.user.user_id}` : null;
  const [magicSnapshot, setMagicSnapshot] = useState<{ scope: string; windows: ChatDateMagicWindow[] }>();
  const magicWindows = magicSnapshot?.scope === scope ? magicSnapshot.windows : NO_CHAT_DATE_MAGIC;
  const [, updateMagicClock] = useState(0);
  const chatDateMagic = magicWindows.find((window) => isMagicChatTimestamp(window, Date.now() / 1000)) ?? null;
  // Restoring the local identity is synchronous; renewal only refreshes its API credential.
  const ready = true;

  const setSession = useCallback((nextSession: AuthSession | null) => {
    authStorage.set(nextSession);
    setSessionState(nextSession);
  }, []);

  configureApiAuth({
    getSession: () => authStorage.get(),
    setSession: (nextSession) => {
      if (!nextSession) {
        const slug = getDetectedSpaceSlug();
        if (slug) forgetPwaAccountSession(authStorage.get(), slug);
      }
      setSession(nextSession);
    },
  });

  useEffect(() => authStorage.subscribe(setSessionState), []);

  useEffect(() => {
    if (!magicWindows.length) return;
    let timer: number | undefined;
    const schedule = () => {
      window.clearTimeout(timer);
      const now = Date.now();
      const next = magicWindows.flatMap((window) => [window.starts_at, window.ends_at])
        .map((seconds) => seconds * 1000)
        .filter((boundary) => boundary > now);
      if (next.length) timer = window.setTimeout(refresh, Math.min(...next) - now);
    };
    const refresh = () => {
      updateMagicClock((value) => value + 1);
      schedule();
    };
    refresh();
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [magicWindows]);

  useEffect(() => {
    const slug = getDetectedSpaceSlug();
    const latest = authStorage.get();
    if (session && slug && latest?.refreshToken === session.refreshToken) rememberPwaAccountSession(latest, slug);
  }, [session]);

  const patchSessionUser = useCallback((patch: Partial<AuthSession["user"]>) => {
    const current = authStorage.get();
    if (!current || !session || !sameSessionAccount(current, session)) return;
    const entries = Object.entries(patch) as Array<[keyof AuthSession["user"], AuthSession["user"][keyof AuthSession["user"]]]>;
    if (entries.every(([key, value]) => current.user[key] === value)) return;
    setSession({ ...current, user: applySessionUserPatch(current.user, patch) });
  }, [session?.user.user_id, session?.user.space_id, setSession]);

  const loginFromJoin = useCallback((payload: JoinResponseDTO) => {
    rememberRecentSpace(payload.space);
    const nextSession = toSession(payload);
    setSession(nextSession);
  }, [setSession]);

  useEffect(() => {
    if (!ready || !session || session.user.avatar_uri !== undefined) return;
    const controller = new AbortController();
    void api.getUserMe(controller.signal).then((user) => {
      if (controller.signal.aborted || user.user_id !== session.user.user_id) return;
      patchSessionUser({ avatar_type: user.avatar_type, avatar_uri: user.avatar_uri, avatar_cache_key: user.avatar_cache_key, avatar_frame_style: user.avatar_frame_style });
    }).catch(() => undefined);
    return () => controller.abort();
  }, [ready, session?.user.user_id, session?.user.space_id, session?.user.avatar_uri, patchSessionUser]);

  const logout = useCallback(async () => {
    const current = authStorage.get();
    const slug = getDetectedSpaceSlug();
    if (slug) forgetPwaAccountSession(current, slug);
    if(current){try{sessionStorage.removeItem(`chronelle:rebind-dismissed:${current.user.user_id}`);}catch{/* Logout must remain available if browser storage is blocked. */}}
    setSession(null);
    if (current?.refreshToken) {
      try {
        await api.logout(current.refreshToken, sessionRenewalId(current, false));
      } catch {
        // The browser has already cleared its session.
      }
    }
  }, [setSession]);

  useEffect(() => {
    let cancelled = false;
    const storedSession = authStorage.get();
    if (!storedSession?.refreshToken || !needsSessionRenewal(storedSession)) return;
    void refreshAuthSession(storedSession).catch((error: unknown) => {
      if (cancelled || !isRenewalRejected(error) || authStorage.get()?.refreshToken !== storedSession.refreshToken) return;
      const slug = getDetectedSpaceSlug();
      if (slug) forgetPwaAccountSession(storedSession, slug);
      setSession(null);
    });

    return () => {
      cancelled = true;
    };
  }, [setSession]);

  useEffect(() => {
    if (!ready || !session || !scope || !pageActive) return;
    const controller = new AbortController();
    let inFlight = false;
    const sendHeartbeat = () => {
      if (inFlight || controller.signal.aborted) return;
      inFlight = true;
      api
        .heartbeat(controller.signal)
        .then((response) => {
          if (controller.signal.aborted) return;
          const windows = response?.chat_date_magic ?? NO_CHAT_DATE_MAGIC;
          setMagicSnapshot((current) => {
            if (current?.scope === scope && current.windows.length === windows.length
              && current.windows.every((window, index) => window.date === windows[index].date)) return current;
            return { scope, windows };
          });
        })
        .catch(() => undefined)
        .finally(() => {
          inFlight = false;
        });
    };
    sendHeartbeat();
    void reconcileWebPushSubscription().catch(() => undefined);
    const timer = window.setInterval(sendHeartbeat, 5_000);
    return () => {
      window.clearInterval(timer);
      controller.abort();
    };
  }, [pageActive, ready, scope, session?.accessToken]);

  const value = useMemo<AuthContextValue>(
    () => ({
      ready,
      session,
      chatDateMagic,
      setSession,
      patchSessionUser,
      loginFromJoin,
      logout,
    }),
    [chatDateMagic, loginFromJoin, logout, patchSessionUser, ready, session, setSession]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return context;
}

export function RequireAuth({ children }: { children: JSX.Element }) {
  const { session, logout } = useAuth();
  const location = useLocation();
  const gestureScope = getGestureLockScope(session);
  const initialGestureCache = readCachedGestureLockPreference(gestureScope);
  const [gestureUnlocked, setGestureUnlocked] = useState(() => isGestureUnlocked(gestureScope));
  const [gesturePreference, setGesturePreference] = useState<GestureLockPreferenceDTO | null>(initialGestureCache.preference);
  const gestureLockAfterMinutes = useGestureLockAfterMinutes(gestureScope, gesturePreference);
  const [gesturePreferenceReady, setGesturePreferenceReady] = useState(initialGestureCache.found || gestureUnlocked);
  const [gesturePreferenceError, setGesturePreferenceError] = useState(false);
  const [gestureRetry, setGestureRetry] = useState(0);
  const gesturePreferenceSnapshot = useRef({ scope: gestureScope, ...initialGestureCache });

  useEffect(() => {
    setGestureUnlocked(isGestureUnlocked(gestureScope));
  }, [gestureScope, session?.accessToken]);

  useEffect(() => {
    if (!session) {
      setGesturePreference(null);
      setGesturePreferenceReady(true);
      return;
    }

    let cancelled = false;
    // A rotated token is still the same identity. Keep its resolved security
    // policy while revalidating, rather than unmounting the authenticated page.
    const cached = gesturePreferenceSnapshot.current.scope === gestureScope && gesturePreferenceSnapshot.current.found
      ? gesturePreferenceSnapshot.current
      : readCachedGestureLockPreference(gestureScope);
    gesturePreferenceSnapshot.current = { scope: gestureScope, ...cached };
    initializeDeviceGestureLockAfterMinutes(gestureScope, cached.preference);
    setGesturePreference(cached.preference);
    setGesturePreferenceReady(cached.found || isGestureUnlocked(gestureScope));
    setGesturePreferenceError(false);
    const loadPreference = (nextPreference?: GestureLockPreferenceDTO) => {
      if (nextPreference) {
        gesturePreferenceSnapshot.current = { scope: gestureScope, found: true, preference: nextPreference };
        initializeDeviceGestureLockAfterMinutes(gestureScope, nextPreference);
        cacheGestureLockPreference(gestureScope, nextPreference);
        setGesturePreference(nextPreference);
        setGesturePreferenceReady(true);
        setGesturePreferenceError(false);
        return;
      }
      api
        .getGestureLockPrefs()
        .then((preference) => {
          if (cancelled) return;
          gesturePreferenceSnapshot.current = { scope: gestureScope, found: true, preference };
          initializeDeviceGestureLockAfterMinutes(gestureScope, preference);
          cacheGestureLockPreference(gestureScope, preference);
          setGesturePreference(preference);
          setGesturePreferenceReady(true);
          setGesturePreferenceError(false);
        })
        .catch(() => {
          if (cancelled) return;
          if (!cached.found && !isGestureUnlocked(gestureScope)) setGesturePreferenceError(true);
        });
    };

    loadPreference();
    const cleanupPreferenceListener = listenGestureLockPreferenceUpdated(loadPreference);

    return () => {
      cancelled = true;
      cleanupPreferenceListener();
    };
  }, [gestureScope, session?.accessToken, gestureRetry]);

  useEffect(() => {
    if (!gestureScope || !gestureUnlocked || !isGestureLockPreferenceEnabled(gesturePreference)) return;

    const timeoutMs = gestureLockAfterMinutes * 60 * 1000;
    let timer: number | undefined;
    const listenerOptions: AddEventListenerOptions = { capture: true, passive: true };

    const lock = () => {
      if (timer) window.clearTimeout(timer);
      markGestureLocked(gestureScope);
      setGestureUnlocked(false);
    };

    const schedule = () => {
      if (timer) window.clearTimeout(timer);
      const lastActivity = getGestureLastActivity(gestureScope) || Date.now();
      const remaining = timeoutMs - (Date.now() - lastActivity);
      if (remaining <= 0) {
        lock();
        return;
      }
      timer = window.setTimeout(() => {
        const latestActivity = getGestureLastActivity(gestureScope) || lastActivity;
        if (Date.now() - latestActivity >= timeoutMs) {
          lock();
          return;
        }
        schedule();
      }, Math.max(250, remaining));
    };

    const recordActivity = () => {
      markGestureActivity(gestureScope);
      schedule();
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState !== "visible") return;
      const lastActivity = getGestureLastActivity(gestureScope);
      if (lastActivity && Date.now() - lastActivity >= timeoutMs) {
        lock();
        return;
      }
      recordActivity();
    };

    if (!getGestureLastActivity(gestureScope)) markGestureActivity(gestureScope);
    schedule();

    const events = ["pointerdown", "keydown", "wheel", "scroll", "touchstart"];
    events.forEach((eventName) => window.addEventListener(eventName, recordActivity, listenerOptions));
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      if (timer) window.clearTimeout(timer);
      events.forEach((eventName) => window.removeEventListener(eventName, recordActivity, listenerOptions));
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [gestureLockAfterMinutes, gesturePreference, gestureScope, gestureUnlocked, session?.accessToken]);

  useEffect(() => {
    if (!gestureScope || gestureUnlocked || !isGestureLockPreferenceEnabled(gesturePreference)) return;
    markGestureLocked(gestureScope);
  }, [gesturePreference, gestureScope, gestureUnlocked]);

  if (!session) {
    const detectedSlug = getDetectedSpaceSlug();
    return <Navigate replace state={{ from: location.pathname + location.search }} to={detectedSlug ? "/" : "/space"} />;
  }

  if (!gesturePreferenceReady) {
    if (gesturePreferenceError) return <RouteResourceState status="error" onRetry={() => setGestureRetry(current => current + 1)} />;
    return (
      <main className="auth-restore-screen">
        <div className="auth-restore-inline" role="status">
          <span className="auth-restore-spinner" aria-hidden="true" />
          <span>{i18n.t("auth.restoring")}</span>
        </div>
      </main>
    );
  }

  const activeGesturePreference = isGestureLockPreferenceEnabled(gesturePreference) ? gesturePreference : null;
  if (gestureScope && activeGesturePreference && !gestureUnlocked) {
    return (
      <GestureUnlockScreen
        scope={gestureScope}
        preference={activeGesturePreference}
        userName={session.user.name}
        onUnlocked={() => setGestureUnlocked(true)}
        onResetAndLogout={() => {
          clearGestureUnlock(gestureScope);
          void logout();
        }}
      />
    );
  }

  return children;
}
