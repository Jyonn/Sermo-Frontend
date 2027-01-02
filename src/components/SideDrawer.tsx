import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, type CSSProperties, type MutableRefObject, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useLocation } from "react-router-dom";
import { useBodyScrollLock } from "../lib/bodyLock";
import { useI18n } from "../lib/language";
import { useDesktopPanels } from "./DesktopPanelWorkspace";
import {useOverlayLayer,OverlayScope} from '../lib/overlayLayer';
import { useModalFocus } from "../lib/modalFocus";
import {BirthdaySurfaceArt} from './BirthdaySurfaceArt';
import {DrawerDismissButton} from './OverlayIconButton';
import './SideDrawer.css';

const activeDrawerIds = new Set<string>();

interface SideDrawerProps {
  open: boolean;
  title: string;
  className?: string;
  backdropClassName?: string;
  backdropStyle?: CSSProperties;
  titleLeading?: ReactNode;
  titleAccessory?: ReactNode;
  headerAction?: ReactNode;
  actionLabel?: string;
  actionDisabled?: boolean;
  actionBusy?: boolean;
  onAction?: () => void;
  onClose: () => void;
  onBackdropClick?: () => void;
  closeRequestRef?: MutableRefObject<(() => void) | null>;
  children: ReactNode;
  historyKey?: string;
  historyMode?: "stack" | "route";
  /** Drawers whose contents require a validated model must not open from a URL alone. */
  requireOpen?: boolean;
  onRouteOpen?: () => void;
  headerless?: boolean;
  showTitle?: boolean;
  contentUnderToolbar?: boolean;
  fullscreen?: boolean;
  fullViewport?: boolean;
  floatingBack?: boolean;
  floatingAccessory?: ReactNode;
  style?: CSSProperties;
  trapFocus?: boolean;
}

const DRAWER_QUERY_KEY = "panel";

export function drawerPathFromSearch(search: string) {
  const params = new URLSearchParams(search);
  const value = params.get(DRAWER_QUERY_KEY) || "";
  return value.split("/").map((item) => item.trim()).filter(Boolean);
}

function normalizeDrawerKey(value: string | undefined) {
  const normalized = (value || "drawer")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return normalized || "drawer";
}

export function SideDrawer({
  open,
  title,
  className = "",
  backdropClassName = "",
  backdropStyle,
  titleLeading,
  titleAccessory,
  headerAction,
  actionLabel,
  actionDisabled = false,
  actionBusy = false,
  onAction,
  onClose,
  onBackdropClick,
  closeRequestRef,
  children,
  historyKey,
  requireOpen = false,
  historyMode = "stack",
  onRouteOpen,
  headerless = false,
  showTitle = false,
  contentUnderToolbar = false,
  fullscreen = false,
  fullViewport = false,
  floatingBack = true,
  floatingAccessory,
  style,
  trapFocus = false,
}: SideDrawerProps) {
  const { t } = useI18n();
  const location = useLocation();
  const drawerId = useId();
  const surfaceRef = useRef<HTMLElement | null>(null);
  const panels = useDesktopPanels();
  const desktopPanel = Boolean(panels?.enabled && panels.host && !fullViewport);
  const registerPanel = panels?.register;
  const unregisterPanel = panels?.unregister;
  const routeKey = useMemo(() => normalizeDrawerKey(historyKey), [historyKey]);
  const routePath = useMemo(() => drawerPathFromSearch(location.search), [location.search]);
  const routeIndex = routePath.findIndex((item) => item === routeKey || item === title);
  const routeRequested = historyMode === "stack" && routeIndex >= 0;
  const visible = open || (routeRequested && !requireOpen);
  const registeredRef = useRef(false);
  const adoptedRef = useRef(false);
  const onCloseRef = useRef(onClose);
  const onRouteOpenRef = useRef(onRouteOpen);
  onCloseRef.current = onClose;
  onRouteOpenRef.current = onRouteOpen;
  useBodyScrollLock(visible && !desktopPanel);
  useLayoutEffect(() => {
    if (!visible || !desktopPanel || !registerPanel || !unregisterPanel) return;
    registerPanel({ id: drawerId, depth: routeIndex >= 0 ? routeIndex : (window.history.state?.sermoDrawerStack?.length ?? 0), wide: fullscreen });
    return () => unregisterPanel(drawerId);
  }, [visible, desktopPanel, drawerId, routeIndex, fullscreen, registerPanel, unregisterPanel]);
  useEffect(() => {
    if (visible) activeDrawerIds.add(drawerId);
    return () => { activeDrawerIds.delete(drawerId); };
  }, [drawerId, visible]);

  const getDrawerStack = () => {
    const value = window.history.state?.sermoDrawerStack;
    return Array.isArray(value) ? (value as string[]) : [];
  };

  const getDrawerPath = () => {
    const value = window.history.state?.sermoDrawerPath;
    return Array.isArray(value) ? (value as string[]) : [];
  };

  const urlForDrawerPath = (path: string[]) => {
    const url = new URL(window.location.href);
    if (path.length) url.searchParams.set(DRAWER_QUERY_KEY, path.join("/"));
    else url.searchParams.delete(DRAWER_QUERY_KEY);
    return `${url.pathname}${url.search}${url.hash}`;
  };

  const requestClose = useCallback(() => {
    if (historyMode === "route") {
      onCloseRef.current();
      return;
    }
    if (routeRequested && (!registeredRef.current || adoptedRef.current)) {
      const nextPath = routePath.slice(0, routeIndex);
      const nextStack = getDrawerStack().slice(0, routeIndex);
      activeDrawerIds.delete(drawerId);
      registeredRef.current = false;
      adoptedRef.current = false;
      window.history.replaceState(
        { ...window.history.state, sermoDrawerStack: nextStack, sermoDrawerPath: nextPath },
        "",
        urlForDrawerPath(nextPath)
      );
      window.dispatchEvent(new PopStateEvent("popstate", { state: window.history.state }));
      onCloseRef.current();
      return;
    }
    const stack = getDrawerStack();
    if (registeredRef.current && stack[stack.length - 1] === drawerId) {
      window.history.back();
      return;
    }
    onCloseRef.current();
  }, [drawerId, historyMode, routeIndex, routePath, routeRequested]);

  useLayoutEffect(() => {
    if (!visible || !closeRequestRef) return;
    closeRequestRef.current = requestClose;
    return () => { closeRequestRef.current = null; };
  }, [closeRequestRef, requestClose, visible]);

  useEffect(() => {
    if (!routeRequested) return;
    onRouteOpenRef.current?.();
    if (routePath[routeIndex] === routeKey) return;
    const canonicalPath = [...routePath];
    canonicalPath[routeIndex] = routeKey;
    window.history.replaceState(
      { ...window.history.state, sermoDrawerPath: canonicalPath },
      "",
      urlForDrawerPath(canonicalPath)
    );
  }, [location.search, routeIndex, routeKey, routePath, routeRequested]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (historyMode === "route") return;
    // Reattach route-backed parents after a reload or a portal remount.
    if (open && routeRequested && (!registeredRef.current || !getDrawerStack().includes(drawerId))) {
      const nextStack = getDrawerStack().slice(0, routePath.length);
      nextStack[routeIndex] = drawerId;
      window.history.replaceState(
        { ...window.history.state, sermoDrawerStack: nextStack, sermoDrawerPath: routePath },
        "",
        urlForDrawerPath(routePath)
      );
      activeDrawerIds.add(drawerId);
      registeredRef.current = true;
      // A menu root can be replaced in place. Only deep-linked levels lack
      // a browser entry to go back to.
      adoptedRef.current = routeIndex < routePath.length - (window.history.state?.sermoMenuDepth ?? 0);
      return;
    }
    if (open && !routeRequested && !registeredRef.current) {
      const storedStack = getDrawerStack();
      const activeStack = storedStack.filter((item) => activeDrawerIds.has(item));
      const storedPath = getDrawerPath();
      const activePath = storedPath.slice(0, activeStack.length);
      if (activeStack.length !== storedStack.length) {
        window.history.replaceState(
          { ...window.history.state, sermoDrawerStack: activeStack, sermoDrawerPath: activePath },
          "",
          urlForDrawerPath(activePath)
        );
      }
      const nextStack = [...activeStack, drawerId];
      const nextPath = [...activePath, routeKey];
      const menuDepth = window.history.state?.sermoMenuDepth ?? (location.pathname === "/app/menu" ? 0 : undefined);
      window.history.pushState(
        { ...window.history.state, sermoDrawerStack: nextStack, sermoDrawerPath: nextPath,
          ...(menuDepth != null && { sermoMenuDepth: Math.min(menuDepth, activeStack.length) + 1 }) },
        "",
        urlForDrawerPath(nextPath)
      );
      activeDrawerIds.add(drawerId);
      registeredRef.current = true;
      adoptedRef.current = false;
      return;
    }
    if (!open && registeredRef.current) {
      const stack = getDrawerStack();
      if (stack[stack.length - 1] === drawerId) {
        activeDrawerIds.delete(drawerId);
        registeredRef.current = false;
        window.history.back();
        return;
      }
      if (stack.includes(drawerId)) {
        window.addEventListener(
          "popstate",
          () => {
            const nextStack = getDrawerStack();
            if (nextStack[nextStack.length - 1] === drawerId) window.history.back();
            activeDrawerIds.delete(drawerId);
            registeredRef.current = false;
          },
          { once: true }
        );
        return;
      }
      activeDrawerIds.delete(drawerId);
      registeredRef.current = false;
    }
  }, [drawerId, historyMode, open, routeKey, routeRequested, routeIndex, location.pathname, location.search]);

  useEffect(() => {
    if (!visible || historyMode === "route") return;
    const onPopState = () => {
      if (!getDrawerStack().includes(drawerId)) {
        activeDrawerIds.delete(drawerId);
        registeredRef.current = false;
        onCloseRef.current();
      }
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [drawerId, historyMode, visible]);

  useEffect(() => {
    if (!visible) return;

    const onKeyDown = (event: KeyboardEvent) => {
      const stack = getDrawerStack();
      if (event.key === "Escape" && !event.defaultPrevented && !event.isComposing && (!stack.length || stack[stack.length - 1] === drawerId) && (!desktopPanel || panels?.topId === drawerId)) {
        if (desktopPanel) event.stopImmediatePropagation();
        requestClose();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [requestClose, visible, desktopPanel, panels?.topId, drawerId]);

  const overlayLevel=useOverlayLayer(surfaceRef,visible&&(!desktopPanel||Boolean(panels?.floating&&panels.topId===drawerId)),panels?.host);
  useModalFocus(surfaceRef, visible && trapFocus, requestClose,{manageLayer:false});
  if (!visible || typeof document === "undefined") return null;

  return <OverlayScope root={surfaceRef}>
    {desktopPanel && panels?.floating && panels.topId === drawerId ? createPortal(
      <div className={`desktop-panel-dismiss-mask${panels.detached ? " detached-drawer-mask" : ""}${backdropClassName ? ` ${backdropClassName}` : ""}`} style={{...backdropStyle, zIndex: overlayLevel ? overlayLevel - 1 : undefined}} onClick={onBackdropClick ?? requestClose} aria-hidden="true" />,
      document.body
    ) : null}
    {createPortal(
    <div className={desktopPanel ? "desktop-panel-layer" : `drawer-backdrop${fullscreen ? " is-fullscreen-backdrop" : ""}${backdropClassName ? ` ${backdropClassName}` : ""}`} style={desktopPanel ? undefined : backdropStyle} hidden={desktopPanel && panels?.topId !== drawerId} onClick={desktopPanel ? undefined : onBackdropClick ?? requestClose} role="presentation">
      <aside
        ref={surfaceRef}
        tabIndex={trapFocus ? -1 : undefined}
        aria-label={title}
        aria-modal={desktopPanel ? undefined : true}
        className={`side-drawer${panels?.surfaceClassName ? ` ${panels.surfaceClassName}` : ""}${headerless ? " is-headerless" : " has-floating-toolbar"}${fullscreen ? " is-fullscreen" : ""}${className ? ` ${className}` : ""}`}
        onClick={(event) => event.stopPropagation()}
        role={desktopPanel ? "region" : "dialog"}
        style={{ ...style, ...(fullscreen && !desktopPanel ? ({ "--drawer-width": "100vw", borderLeft: 0 } as CSSProperties) : {}) }}
      >
        {!headerless&&!fullscreen?<BirthdaySurfaceArt kind="drawer"/>:null}
        {headerless ? (
          floatingBack ? <DrawerDismissButton className="drawer-floating-back" onClick={requestClose} /> : null
        ) : <header className="drawer-floating-toolbar">
            <DrawerDismissButton className="drawer-surface-dismiss" onClick={requestClose} />
            <div className="drawer-floating-identity">
              {titleLeading}
              <h2 className={showTitle ? "drawer-visible-title" : "drawer-control-label"} title={showTitle ? title : undefined}>{title}</h2>
              {titleAccessory}
            </div>
            <div className="drawer-floating-actions">
            {headerAction}
            {actionLabel && onAction ? (
              <button
                className="drawer-topbar-action"
                disabled={actionDisabled || actionBusy}
                onClick={onAction}
                type="button"
              >
                {actionBusy ? t("common.processing") : actionLabel}
              </button>
            ) : null}
            </div>
        </header>}
        {headerless && floatingAccessory ? <div className="drawer-floating-accessory">{floatingAccessory}</div> : null}
        <div className="drawer-body" style={headerless ? undefined : {paddingTop:contentUnderToolbar ? 0 : 'var(--drawer-toolbar-space)'}}>{children}</div>
      </aside>
    </div>,
    desktopPanel && panels?.host ? panels.host : document.body
  )}</OverlayScope>;
}
