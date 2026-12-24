import { useEffect, useId, useRef, useState } from "react";
import chronelleIcon from "../assets/chronelle-icon.png";
import { ApiError } from "../lib/api";
import { useNavigate } from "react-router-dom";
import { SettingSwitch } from "./SettingRow";
import { useInterfacePreferences, type OfflineDisplay, type PresenceMode } from "../lib/interfacePreferences";
import { useOfflineDisplaySetting } from "../lib/useOfflineDisplaySetting";
import { getActiveLocale, useI18n } from "../lib/language";
import { usePageActive } from "../lib/pageActivity";
import { ComposerActionsPopover } from "./ComposerActionsPopover";
import { ConfirmDialog } from "./ConfirmDialog";
import "./ChatPresencePicker.css";

const modes = ["online", "invisible", "busy", "auto"] as const;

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
  const { t } = useI18n();
  const { preferences, invisible, automaticBusyUntil, loaded, refresh, save, chronelleBound } = useInterfacePreferences();
  const navigate = useNavigate();
  const offlineDisplay = useOfflineDisplaySetting();
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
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
  const remaining = resetsAt > now ? invisible?.remaining : undefined;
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

  async function toggle(key: "show_music_status" | "show_game_status", checked: boolean) {
    setSaving(true);
    setError(null);
    try {
      await save({ [key]: checked });
    } catch {
      setError("save");
    } finally {
      setSaving(false);
    }
  }

  async function choose(next: PresenceMode | OfflineDisplay) {
    setSaving(true);
    setError(null);
    try {
      if (next === "exact" || next === "approximate") {
        await offlineDisplay.onChange(next);
      } else if (next !== mode) {
        await save({ presence_mode: next });
      }
      setOpen(false);
      setConfirming(false);
      anchor.current?.focus({ preventScroll: true });
    } catch (err) {
      const quotaError = err instanceof ApiError && err.identifier === "PRESENCE@WEEKLY_LIMIT";
      setError(quotaError ? "quota" : "save");
      if (quotaError) void refresh().catch(() => undefined);
    } finally {
      setSaving(false);
    }
  }

  function selectOption(next: PresenceMode) {
    if (next === "invisible" && mode !== "invisible") {
      setError(null);
      setOpen(false);
      setConfirming(true);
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
    : remaining === undefined ? undefined : t("presence.invisibleRemaining", { count: remaining });
  return <>
    <button type="button" className="chat-presence-trigger" ref={anchor} disabled={!loaded}
      aria-label={`${t("presence.settings")}, ${controlLabel}`} title={connectionLabel}
      aria-haspopup="dialog" aria-controls={open ? panelId : undefined} aria-expanded={open}
      onClick={() => { setError(null); setNow(Date.now() / 1000); setOpen(value => !value); }}>
      {currentLabel}{marker(displayMode)}
      {mode === "auto" && marker("auto")}
      {mode === "invisible" && <InvisiblePresenceCountdown />}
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
        {(["show_game_status", "show_music_status"] as const).map(key => {
          const label = t(key === "show_game_status" ? "presence.showGame" : "presence.showMusic");
          return <div key={key}>
            <span className="material-symbols-outlined" aria-hidden="true">{key === "show_game_status" ? "sports_esports" : "headphones"}</span>
            <span>{label}</span>
            <SettingSwitch checked={preferences[key] !== false} label={label} disabled={saving}
              onChange={next => void toggle(key, next)} />
          </div>;
        })}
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
    <ConfirmDialog open={confirming} title={t("presence.enableInvisible")} description={t("presence.confirmInvisible")}
      confirmLabel={t("presence.enableInvisible")} busy={saving} confirmDisabled={quotaExhausted || error === "quota"}
      onClose={() => {
        setConfirming(false);
        anchor.current?.focus({ preventScroll: true });
      }}
      onConfirm={() => void choose("invisible")}>
      {error && <p className="chat-presence-confirm-error" role="alert">{t(error === "quota" ? "presence.invisibleLimit" : "patterns.actionFailed")}</p>}
    </ConfirmDialog>
  </>;
}
