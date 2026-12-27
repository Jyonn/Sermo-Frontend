import {reportFault} from './lib/operations';
import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import "../styles.css";
import "./components/ComposerMoreActions.css";
import "./styles/qixi-theme.css";
import "./styles/christmas-theme.css";
import "./styles/cloud-resources.css";
import { AuthProvider } from "./lib/auth";
import { AdminAuthProvider } from "./lib/adminAuth";
import { restoreLastInstalledSpace, setupSpacePwaIdentity } from "./lib/pwaIdentity";
import { LanguageProvider } from "./lib/language";
import { i18nReady } from "./lib/i18n";
import { initializeTheme, ThemeProvider } from "./lib/theme";
import {InterfacePreferencesProvider} from './lib/interfacePreferences';
import { getSpaceRouterBasename } from "./lib/spaceEntry";
import { installGameHistoryGuard } from "./lib/gameNavigation";
import { chronelleReturnDestination } from './lib/chronelleReturn';
import { FeatureDiscoveryProvider } from "./lib/featureDiscovery";
import { PlatformAdminAuthProvider } from "./lib/platformAdminAuth";
import { MusicPlayerProvider } from "./lib/musicPlayer";
import {BirthdayProvider} from './lib/birthday';
import './styles/birthday-theme.css';
import './styles/birthday-chrome.css';
import {PersonalThemeProvider} from './lib/personalTheme';
import { BgmPlaybackProvider } from './lib/bgmPlayback';
import './styles/tab-surfaces.css';
import './styles/liquid-glass.css';
import './styles/liquid-glass-seasonal.css';

const PAGE_RELOAD_REASON_KEY = "sermo:diagnostics:reload-reason";
const navigationEntry = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
let recordedReloadReason: string | null = null;
try {
  recordedReloadReason = window.sessionStorage.getItem(PAGE_RELOAD_REASON_KEY);
  window.sessionStorage.removeItem(PAGE_RELOAD_REASON_KEY);
} catch { /* Diagnostics must not block startup. */ }
console.info("[sermo:page-lifecycle] app-start", {
  navigationType: navigationEntry?.type ?? "unknown",
  recordedReloadReason: recordedReloadReason ?? "none",
  visibilityState: document.visibilityState,
  serviceWorkerController: navigator.serviceWorker?.controller?.scriptURL ?? "none",
  timestamp: new Date().toISOString(),
});
window.addEventListener("pageshow", (event) => {
  console.info("[sermo:page-lifecycle] pageshow", {
    persisted: event.persisted,
    visibilityState: document.visibilityState,
    timestamp: new Date().toISOString(),
  });
});
window.addEventListener("pagehide", (event) => {
  console.info("[sermo:page-lifecycle] pagehide", {
    persisted: event.persisted,
    visibilityState: document.visibilityState,
    timestamp: new Date().toISOString(),
  });
});
document.addEventListener("visibilitychange", () => {
  console.info("[sermo:page-lifecycle] visibilitychange", {
    visibilityState: document.visibilityState,
    timestamp: new Date().toISOString(),
  });
});

// Restore the space before the router basename and scoped authentication are read.
try {
  const destination = chronelleReturnDestination(new URL(window.location.href), window.localStorage);
  if (destination) window.history.replaceState(window.history.state, '', destination);
} catch { /* Missing local context is handled by the callback recovery screen. */ }
restoreLastInstalledSpace();
void setupSpacePwaIdentity();
initializeTheme();
const routerBasename = getSpaceRouterBasename();

function initializeMaterialSymbols(attempt = 0) {
  void document.fonts.load('24px "Material Symbols Outlined"').then((faces) => {
    if (faces.length) {
      document.documentElement.classList.add("material-symbols-ready");
      return;
    }
    if (attempt < 2) window.setTimeout(() => initializeMaterialSymbols(attempt + 1), 900 * (attempt + 1));
  }).catch(() => {
    if (attempt < 2) window.setTimeout(() => initializeMaterialSymbols(attempt + 1), 900 * (attempt + 1));
  });
}

initializeMaterialSymbols();

window.addEventListener("load", () => {
  const optionalFonts = document.createElement("link");
  optionalFonts.rel = "stylesheet";
  optionalFonts.media = "print";
  optionalFonts.onload = () => { optionalFonts.media = "all"; };
  optionalFonts.href = "https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@500&family=Noto+Sans+SC:wght@400;500;700&family=Space+Grotesk:wght@500;600;700&display=swap";
  document.head.appendChild(optionalFonts);
}, { once: true });

const zoomWindow = window as Window & { __sermoPageZoomController?: AbortController };
zoomWindow.__sermoPageZoomController?.abort();
const pageZoomController = new AbortController();
zoomWindow.__sermoPageZoomController = pageZoomController;
const preventGestureZoom = (event: Event) => event.preventDefault();
document.addEventListener("gesturestart", preventGestureZoom, { passive: false, signal: pageZoomController.signal });
document.addEventListener("gesturechange", preventGestureZoom, { passive: false, signal: pageZoomController.signal });
document.addEventListener("gestureend", preventGestureZoom, { passive: false, signal: pageZoomController.signal });
window.addEventListener("wheel", (event) => {
  if (event.ctrlKey) event.preventDefault();
}, { passive: false, signal: pageZoomController.signal });

async function renderApp() {
  await i18nReady;
  ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <BrowserRouter basename={routerBasename}>
      <AdminAuthProvider>
        <PlatformAdminAuthProvider><AuthProvider>
          <InterfacePreferencesProvider><ThemeProvider>
            <LanguageProvider>
              <FeatureDiscoveryProvider><MusicPlayerProvider><BirthdayProvider><PersonalThemeProvider><BgmPlaybackProvider><App /></BgmPlaybackProvider></PersonalThemeProvider></BirthdayProvider></MusicPlayerProvider></FeatureDiscoveryProvider>
            </LanguageProvider>
          </ThemeProvider></InterfacePreferencesProvider>
        </AuthProvider></PlatformAdminAuthProvider>
      </AdminAuthProvider>
    </BrowserRouter>
  </React.StrictMode>
  );
}

installGameHistoryGuard();
window.addEventListener('error',event=>reportFault(event.error,'script'));
window.addEventListener('unhandledrejection',event=>reportFault(event.reason,'promise'));
void renderApp();

if (import.meta.env.PROD) {
  window.addEventListener("load", () => {
    if ("serviceWorker" in navigator) {
      // Install offline/push support once. Existing workers are updated only by
      // an explicit user update or the browser's own stable-script lifecycle.
      void navigator.serviceWorker.getRegistration('/').then(registration=>registration??navigator.serviceWorker.register("/sw.js", { scope: "/" })).catch((error: unknown) => {
        console.warn("[sermo:pwa-update] registration-failed", error);
      });
    }
  });
}
