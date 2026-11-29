import { useEffect, useId, useRef, useState } from "react";
import chronelleIcon from "../assets/chronelle-icon.png";
import { ApiError, api } from "../lib/api";
import { useInterfacePreferences, type PresenceMode } from "../lib/interfacePreferences";
import { getActiveLocale, useI18n } from "../lib/language";
import { ComposerActionsPopover } from "./ComposerActionsPopover";
import "./ChatPresencePicker.css";

const modes = ["online", "invisible", "busy", "auto"] as const;

export function ChatPresencePicker({ health }: { health: "healthy" | "warning" | "offline" }) {
  const { t } = useI18n();
  const { scope, preferences, invisible, loaded, refresh, save } = useInterfacePreferences();
  const [open, setOpen] = useState(false);
  const [autoAvailable, setAutoAvailable] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<"quota" | "save" | null>(null);
  const [now, setNow] = useState(() => Date.now() / 1000);
  const anchor = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const expiresAt = invisible?.expires_at ?? 0;
  const resetsAt = invisible?.resets_at ?? 0;
  const mode = expiresAt && expiresAt <= now && preferences.presence_mode === "invisible"
    ? "online" : preferences.presence_mode ?? "online";
  const remaining = resetsAt > now ? invisible?.remaining : undefined;
  const quotaExhausted = remaining === 0 && mode !== "invisible";
  const nextBoundary = Math.min(expiresAt > now ? expiresAt : Infinity, resetsAt > now ? resetsAt : Infinity);

  useEffect(() => {
    if (!Number.isFinite(nextBoundary)) return;
    const timer = window.setTimeout(() => {
      setNow(Date.now() / 1000);
      void refresh().catch(() => undefined);
    }, Math.max(0, Math.ceil(nextBoundary * 1000 - Date.now())));
    return () => window.clearTimeout(timer);
  }, [nextBoundary, refresh]);

  useEffect(() => {
    if (!open || !scope) return;
    const controller = new AbortController();
    setAutoAvailable(false);
    void refresh(controller.signal).catch(() => undefined);
    void api.chronelleAccount(undefined, undefined, undefined, { signal: controller.signal, scope })
      .then(({ status }) => {
        if (!controller.signal.aborted) setAutoAvailable(status === "active");
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, [open, scope, refresh]);

  async function choose(next: PresenceMode) {
    setSaving(true);
    setError(null);
    try {
      if (next !== mode) await save({ presence_mode: next });
      setOpen(false);
      anchor.current?.focus({ preventScroll: true });
    } catch (err) {
      const quotaError = err instanceof ApiError && err.identifier === "PRESENCE@WEEKLY_LIMIT";
      setError(quotaError ? "quota" : "save");
      if (quotaError) void refresh().catch(() => undefined);
    } finally {
      setSaving(false);
    }
  }

  function marker(value: PresenceMode) {
    return value === "auto"
      ? <img className="chat-presence-calendar" src={chronelleIcon} alt="" />
      : <span className={`chat-presence-dot is-${value}`} aria-hidden="true" />;
  }

  const currentLabel = t(`presence.${mode}`);
  const connectionLabel = health === "offline" ? t("chat.connectionOffline")
    : health === "warning" ? t("chat.connectionWarning") : undefined;
  const options = autoAvailable || mode === "auto" ? modes : modes.slice(0, 3);
  const invisibleHint = mode === "invisible" && expiresAt
    ? t("presence.invisibleUntil", { time: new Intl.DateTimeFormat(getActiveLocale(), {
        month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit",
      }).format(expiresAt * 1000) })
    : quotaExhausted ? t("presence.invisibleLimit")
    : remaining === undefined ? undefined : t("presence.invisibleRemaining", { count: remaining });
  return <>
    <button type="button" className="chat-presence-trigger" ref={anchor} disabled={!loaded}
      aria-label={`${t("presence.settings")}, ${currentLabel}`} title={connectionLabel}
      aria-haspopup="dialog" aria-controls={open ? panelId : undefined} aria-expanded={open}
      onClick={() => { setError(null); setNow(Date.now() / 1000); setOpen(value => !value); }}>
      {currentLabel}{marker(mode)}
    </button>
    <ComposerActionsPopover open={open} anchor={anchor} label={t("presence.settings")} id={panelId}
      className="chat-presence-popover" onClose={() => setOpen(false)} centered fitViewport preferBelow>
      <div className="chat-presence-options" aria-busy={saving}>
        {options.map(option => <button type="button" key={option} aria-pressed={mode === option}
          aria-label={t(`presence.${option}`)}
          aria-describedby={option === "invisible" && invisibleHint ? `${panelId}-invisible` : undefined}
          disabled={saving || (option === "auto" && !autoAvailable) || (option === "invisible" && quotaExhausted)}
          onClick={() => void choose(option)}>
          {marker(option)}
          <span>{t(`presence.${option}`)}
            {option === "invisible" && invisibleHint && <small id={`${panelId}-invisible`}>{invisibleHint}</small>}
          </span>
          {mode === option && <span className="material-symbols-outlined" aria-hidden="true">check</span>}
        </button>)}
      </div>
      {error && <p role="alert">{t(error === "quota" ? "presence.invisibleLimit" : "patterns.actionFailed")}</p>}
    </ComposerActionsPopover>
  </>;
}
