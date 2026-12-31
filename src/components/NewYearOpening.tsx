import { useEffect, useReducer, useState } from "react";
import { useBirthday } from "../lib/birthday";
import { useInterfacePreferences } from "../lib/interfacePreferences";
import { filmSchedule, filmToken, preloadFilm, releaseFilm, type FilmLayout } from "../lib/newYearFilm";
import { usePageActive } from "../lib/pageActivity";
import { usePersonalTheme } from "../lib/personalTheme";
import { NewYearFilmPlayer } from "./NewYearFilmPlayer";

const seen = new Set<string>();
const deferred = new Set<string>();
const seenKey = (scope: string) => "frienden:" + filmToken + ":" + scope;
function locallySeen(scope: string) {
  if (seen.has(scope)) return true;
  try { return localStorage.getItem(seenKey(scope)) === "1"; } catch { return false; }
}

function useFilmPhase() {
  const { serverClock } = usePersonalTheme();
  const [, tick] = useReducer(value => value + 1, 0);
  const now = serverClock ? serverClock.server + Math.max(0, Date.now() - serverClock.local) : 0;
  const { phase, next } = filmSchedule(now);
  useEffect(() => {
    if (!serverClock || !next) return;
    const due = serverClock.local + next - serverClock.server;
    const timer = window.setTimeout(tick, Math.min(2_147_000_000, Math.max(0, due - Date.now())));
    window.addEventListener("pageshow", tick);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("pageshow", tick);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [serverClock, next]);
  return phase;
}

function layout(): FilmLayout {
  return window.matchMedia("(orientation: portrait)").matches ? "portrait" : "landscape";
}

function OpeningForAccount({ scope }: { scope: string }) {
  const phase = useFilmPhase();
  const active = usePageActive();
  const { loaded, preferences, save } = useInterfacePreferences();
  const { welcomeOpen } = useBirthday();
  const [confirmed, setConfirmed] = useState(() => locallySeen(scope));
  const [later, setLater] = useState(() => deferred.has(scope));
  const [showing, setShowing] = useState<FilmLayout | null>(null);
  const synced = preferences.seen_theme_tokens?.includes(filmToken);
  const eligible = loaded && !confirmed && !synced && !later;

  useEffect(() => {
    const check = (event: StorageEvent) => {
      if (event.key === seenKey(scope) && event.newValue === "1") setConfirmed(true);
    };
    window.addEventListener("storage", check);
    return () => window.removeEventListener("storage", check);
  }, [scope]);

  useEffect(() => {
    if (!loaded || !confirmed || synced) return;
    // An offline confirmation is already effective here. Sync on reconnect or the next visit.
    const sync = () => { void save({ seen_theme_tokens: [filmToken] }).catch(() => undefined); };
    sync();
    window.addEventListener("online", sync);
    return () => window.removeEventListener("online", sync);
  }, [confirmed, loaded, synced, save]);

  useEffect(() => {
    if (!eligible || !active || phase !== "preload") return;
    const orientation = window.matchMedia("(orientation: portrait)");
    const warm = () => { void preloadFilm(layout()); };
    const retry = window.setInterval(warm, 180_000);
    warm();
    orientation.addEventListener("change", warm);
    window.addEventListener("online", warm);
    return () => {
      window.clearInterval(retry);
      orientation.removeEventListener("change", warm);
      window.removeEventListener("online", warm);
    };
  }, [eligible, active, phase]);

  useEffect(() => {
    if (!eligible || !active || phase !== "play" || welcomeOpen) return;
    // Do not interrupt ringing, an ongoing call (including minimized), or the birthday welcome.
    const check = () => {
      if (document.querySelector(".voice-screen, .voice-folded")) setShowing(null);
      else setShowing(current => current ?? layout());
    };
    check();
    const observer = new MutationObserver(check);
    observer.observe(document.body, { childList: true });
    return () => observer.disconnect();
  }, [eligible, active, phase, welcomeOpen]);

  useEffect(() => {
    if (!eligible || phase === "off") releaseFilm();
  }, [eligible, phase]);

  if (!eligible || phase !== "play" || !showing || welcomeOpen) return null;
  return <NewYearFilmPlayer layout={showing} active={active}
    onLater={() => { deferred.add(scope); setLater(true); }}
    onEnter={() => {
      seen.add(scope);
      try { localStorage.setItem(seenKey(scope), "1"); } catch { /* In-session marker still works. */ }
      setConfirmed(true);
    }}
  />;
}

export default function NewYearOpening() {
  const { scope } = useInterfacePreferences();
  return scope ? <OpeningForAccount key={scope} scope={scope} /> : null;
}
