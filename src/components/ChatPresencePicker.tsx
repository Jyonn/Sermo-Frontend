import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import chronelleIcon from "../assets/chronelle-icon.png";
import { ApiError } from "../lib/api";
import { useNavigate } from "react-router-dom";
import { ActivityVisibilitySettings } from "./ActivityVisibilitySettings";
import { chatActivities, subscribeChatActivities } from "../lib/chatActivities";
import { useNowPlaying } from "../lib/musicPlayer";
import { useInterfacePreferences, type OfflineDisplay, type PresenceMode } from "../lib/interfacePreferences";
import { useOfflineDisplaySetting } from "../lib/useOfflineDisplaySetting";
import { getActiveLocale, useI18n } from "../lib/language";
import { usePageActive } from "../lib/pageActivity";
import { ComposerActionsPopover } from "./ComposerActionsPopover";
import { ConfirmDialog } from "./ConfirmDialog";
import { formatInvisibleTime, weeklyInvisibleBalance, rememberInvisibleExit, skipsInvisibleExit } from "../lib/invisibleTime";
import "./ChatPresencePicker.css";

const modes = ["online", "invisible", "busy", "auto"] as const;

function InvisibleRules({cost}: {cost: number}) {
  const { t } = useI18n();
  const state = (mode: "online" | "invisible") => (
    <span className="invisible-state">
      <span className={`chat-presence-dot is-${mode}`} aria-hidden="true" />
      {t(`presence.${mode}`)}
    </span>
  );
  return <div className="invisible-rules">
    {(["online", "invisible"] as const).map(from => (
      <div className="invisible-rule" key={from}>
        {state(from)}
        <span className="invisible-arrow">→</span>
        {state(from === "online" ? "invisible" : "online")}
        <strong>{from === "online" ? t("presence.freeEntry") : t("presence.fee", {hours:cost/3600})}</strong>
      </div>
    ))}
  </div>;
}

function InvisiblePresenceCountdown() {
  const { t } = useI18n();
  const { invisible, preferences } = useInterfacePreferences();
  const pageActive = usePageActive();
  const [now, setNow] = useState(() => Date.now() / 1000);
  const remaining = preferences.presence_mode === "invisible"
    ? Math.ceil((invisible?.expires_at ?? 0) - Math.max(now, Date.now() / 1000))
    : 0;
  const running = pageActive && remaining > 0;

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => setNow(Date.now() / 1000), 1000);
    return () => window.clearInterval(timer);
  }, [running]);

  if (remaining <= 0) return null;
  const time = remaining < 60
    ? new Intl.NumberFormat(getActiveLocale(), { style: "unit", unit: "second", unitDisplay: "narrow" }).format(remaining)
    : `${Math.floor(remaining / 3600)}:${String(Math.floor(remaining / 60) % 60).padStart(2, "0")}`;
  return <time className="chat-presence-countdown" role="timer" aria-label={t("presence.invisibleCountdown", { time })} dateTime={`PT${remaining}S`}>{time}</time>;
}

export function ChatPresencePicker({ health }: { health: "healthy" | "warning" | "offline" }) {
  const { t, language } = useI18n();
  const { scope, preferences, invisible, automaticBusyUntil, loaded, refresh, save, chronelleBound } = useInterfacePreferences();
  const own = useSyncExternalStore(subscribeChatActivities, () => chatActivities(scope, 'self'));
  const local = useNowPlaying();
  const navigate = useNavigate();
  const offlineDisplay = useOfflineDisplaySetting();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState<PresenceMode | null>(null);
  const exitTarget = pending && pending !== "invisible" ? pending : null;
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<"quota" | "save" | null>(null);
  const [now, setNow] = useState(() => Date.now() / 1000);
  const anchor = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const expiresAt = invisible?.expires_at ?? 0;
  const resetsAt = invisible?.resets_at ?? 0;
  const mode = (expiresAt && expiresAt <= now && preferences.presence_mode === "invisible")
    || (preferences.presence_mode === "auto" && !chronelleBound)
    ? "online" : preferences.presence_mode ?? "online";
  const timed = invisible?.remaining_seconds !== undefined;
  const weekly = invisible?.weekly_seconds ?? 86400;
  const cost = invisible?.exit_cost_seconds ?? 7200;
  const remaining = weeklyInvisibleBalance(invisible, now);
  const quotaExhausted = remaining === 0 && mode !== "invisible";
  const busyUntil = automaticBusyUntil ?? 0;
  const displayMode = mode === "auto" ? (busyUntil > now ? "busy" : "online") : mode;
  const nextBoundary = Math.min(...[expiresAt, resetsAt, busyUntil].filter(boundary => boundary > now));

  useEffect(() => {
    if (!Number.isFinite(nextBoundary)) return;
    const timer = window.setTimeout(() => {
      setNow(Math.max(nextBoundary, Date.now() / 1000));
      void refresh().catch(() => undefined);
    }, Math.max(0, Math.ceil(nextBoundary * 1000 - Date.now())));
    return () => window.clearTimeout(timer);
  }, [nextBoundary, refresh]);

  const visible = loaded && mode !== 'invisible';
  const game = visible && preferences.show_game_status !== false ? own?.game : undefined;
  const track = visible && preferences.show_music_status !== false ? (local === undefined ? own?.music : local) : null;
  const gameName = game && (language.startsWith('zh') ? game.title : game.title_en || game.title);
  const song = track?.provider === 'frienden_music' ? t('letter.songTitle') : track?.title;
  const artists = track?.artists.join(' / ');
  const activity = [
    ...(gameName ? [{icon: 'sports_esports', main: t('presence.gaming'), extra: gameName}] : []),
    ...(song ? [{icon: 'headphones', main: song, extra: artists}] : []),
  ];
  const active = usePageActive();
  const [second, setSecond] = useState(false);
  useEffect(() => {
    setSecond(false);
    if (!active || activity.length < 2) return;
    const timer = window.setInterval(() => setSecond(value => !value), 4500);
    return () => window.clearInterval(timer);
  }, [active, activity.length, gameName, song]);
  const details = activity.map(item => [item.main, item.extra].filter(Boolean).join(' - ')).join(' · ');

  useEffect(() => {
    if (!saving && exitTarget && mode !== "invisible") setPending(null);
  }, [exitTarget, mode, saving]);

  function closePrompt() {
    setPending(null);
    setError(null);
    anchor.current?.focus({ preventScroll: true });
  }

  async function choose(next: PresenceMode | OfflineDisplay, skipReminder = false) {
    setSaving(true);
    setError(null);
    try {
      if (next === "exact" || next === "approximate") {
        await offlineDisplay.onChange(next);
      } else if (next !== mode) {
        const leaving = mode === "invisible" && next !== "invisible";
        const remember = leaving && (skipReminder || skipsInvisibleExit(scope));
        const sync = remember && invisible?.supports_exit_preference && !preferences.skip_invisible_exit_confirm;
        await save({
          presence_mode: next,
          ...(next === "invisible" && pending === next && timed && { invisible_hours_seen: true }),
          ...(sync && { skip_invisible_exit_confirm: true }),
        });
        if (skipReminder && leaving && !sync) rememberInvisibleExit(scope);
      }
      setOpen(false);
      closePrompt();
    } catch (err) {
      const quotaError = err instanceof ApiError && err.identifier === "PRESENCE@WEEKLY_LIMIT";
      setError(quotaError ? "quota" : "save");
      if (quotaError) void refresh().catch(() => undefined);
    } finally {
      setSaving(false);
    }
  }

  function selectOption(next: PresenceMode) {
    const entering = next === "invisible" && mode !== "invisible";
    const leaving = mode === "invisible" && next !== "invisible";
    if ((entering && timed && !preferences.invisible_hours_seen) ||
        (leaving && !preferences.skip_invisible_exit_confirm && !skipsInvisibleExit(scope))) {
      setError(null);
      setOpen(false);
      setPending(next);
      return;
    }
    void choose(next);
  }

  function marker(value: PresenceMode) {
    return value === "auto"
      ? <img className="chat-presence-calendar" src={chronelleIcon} alt="" />
      : <span className={`chat-presence-dot is-${value}`} aria-hidden="true" />;
  }

  const currentLabel = t(`presence.${displayMode}`);
  const controlLabel = mode === "auto"
    ? t("presence.automaticState", { state: currentLabel })
    : currentLabel;
  const connectionLabel = health === "offline" ? t("chat.connectionOffline")
    : health === "warning" ? t("chat.connectionWarning") : undefined;
  const options = chronelleBound ? modes : modes.slice(0, 3);
  const invisibleHint = mode === "invisible" && expiresAt
    ? t("presence.invisibleUntil", { time: new Intl.DateTimeFormat(getActiveLocale(), {
        month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit",
      }).format(expiresAt * 1000) })
    : quotaExhausted ? t("presence.invisibleLimit")
    : remaining === undefined ? undefined
    : t("presence.invisibleRemaining", { time: formatInvisibleTime(remaining, getActiveLocale()) });
  return <>
    <button type="button" className={`chat-presence-trigger${details ? ' has-activity' : ''}`} ref={anchor} disabled={!loaded}
      aria-label={[`${t("presence.settings")}, ${controlLabel}`, details].filter(Boolean).join(', ')} title={connectionLabel || details || undefined}
      aria-haspopup="dialog" aria-controls={open ? panelId : undefined} aria-expanded={open}
      onClick={() => { setError(null); setNow(Date.now() / 1000); setOpen(value => !value);
        if (!open && !timed) void refresh().catch(() => undefined); }}>
      <span className="chat-presence-primary">
        {currentLabel}{marker(displayMode)}
        {mode === "auto" && marker("auto")}
        {mode === "invisible" && <InvisiblePresenceCountdown />}
      </span>
      {details && <span className="chat-presence-activity" aria-hidden="true">
        {activity.map((item, index) => <span key={item.icon}
          className={index === (second && activity.length > 1 ? 1 : 0) ? 'is-current' : ''}>
          <span className="material-symbols-outlined">{item.icon}</span>
          <bdi>{item.main}</bdi>
          {item.extra && <><span>-</span><bdi>{item.extra}</bdi></>}
        </span>)}
      </span>}
    </button>
    <ComposerActionsPopover open={open} anchor={anchor} label={t("presence.settings")} id={panelId}
      className="chat-presence-popover" onClose={() => setOpen(false)} centered fitViewport preferBelow>
      <div className="chat-presence-options" role="group" aria-label={t("presence.settings")} aria-busy={saving}>
        {options.map(option => <button type="button" key={option} aria-pressed={mode === option}
          aria-label={t(`presence.${option}`)}
          aria-describedby={option === "invisible" && invisibleHint ? `${panelId}-invisible` : undefined}
          disabled={saving || (option === "invisible" && quotaExhausted)}
          onClick={() => selectOption(option)}>
          {marker(option)}
          <span>{t(`presence.${option}`)}
            {option === "invisible" && invisibleHint && <small id={`${panelId}-invisible`}>{invisibleHint}</small>}
          </span>
          <span className="material-symbols-outlined chat-presence-check" aria-hidden="true">check</span>
        </button>)}
      </div>
      <div className="chat-presence-sharing">
        <ActivityVisibilitySettings compact disabled={saving}/>
      </div>
      <div className="chat-presence-offline" role="group"
        aria-labelledby={`${panelId}-offline`} aria-busy={saving}>
        <div><strong id={`${panelId}-offline`}>{offlineDisplay.label}</strong>
          <button type="button" aria-label={t("menu.privacySettings")} title={t("menu.privacySettings")}
            onClick={() => { setOpen(false); navigate("/app/menu?panel=privacy-settings"); }}>
            <span className="material-symbols-outlined" aria-hidden="true">help</span>
          </button>
        </div>
        {offlineDisplay.options.map(({ value, label }) => (
          <button type="button" key={value} aria-pressed={offlineDisplay.value === value}
            disabled={saving} onClick={() => void choose(value)}>
            {label}
          </button>
        ))}
      </div>
      {error && <p role="alert">{t(error === "quota" ? "presence.invisibleLimit" : "patterns.actionFailed")}</p>}
    </ComposerActionsPopover>
    <ConfirmDialog open={pending === "invisible" && timed} className="invisible-dialog"
      title={t("presence.confirmInvisible", {hours: weekly / 3600})}
      confirmLabel={t("presence.enableInvisible")} busy={saving} confirmDisabled={quotaExhausted || error === "quota"}
      onClose={closePrompt}
      onConfirm={() => void choose("invisible")}>
      <InvisibleRules cost={cost}/>
      {error && <p className="chat-presence-confirm-error" role="alert">{t(error === "quota" ? "presence.invisibleLimit" : "patterns.actionFailed")}</p>}
    </ConfirmDialog>
    {exitTarget && <ConfirmDialog open className="invisible-dialog invisible-exit-dialog"
      title={t("presence.exitTitle", { status: t(`presence.${exitTarget}`) })}
      description={t("presence.exitCost", { hours: cost / 3600 })}
      confirmLabel={t("presence.exitConfirm")}
      busy={saving} onClose={closePrompt}
      onConfirm={() => void choose(exitTarget)}
      alternateConfirm={{ label: t("presence.exitSkip"), onConfirm: () => void choose(exitTarget, true) }}>
      {error && <p className="chat-presence-confirm-error" role="alert">{t("patterns.actionFailed")}</p>}
    </ConfirmDialog>}
  </>;
}
