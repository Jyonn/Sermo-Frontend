import { useEffect, useId, useRef, useState } from "react";
import chronelleIcon from "../assets/chronelle-icon.png";
import { api } from "../lib/api";
import { useInterfacePreferences, type PresenceMode } from "../lib/interfacePreferences";
import { useI18n } from "../lib/language";
import { ComposerActionsPopover } from "./ComposerActionsPopover";
import "./ChatPresencePicker.css";

const modes = ["online", "invisible", "busy", "auto"] as const;

export function ChatPresencePicker({ health }: { health: "healthy" | "warning" | "offline" }) {
  const { t } = useI18n();
  const { scope, preferences, loaded, save } = useInterfacePreferences();
  const [open, setOpen] = useState(false);
  const [autoAvailable, setAutoAvailable] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const anchor = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const mode = preferences.presence_mode ?? "online";

  useEffect(() => {
    if (!open || !scope) return;
    const controller = new AbortController();
    setAutoAvailable(false);
    void api.chronelleAccount(undefined, undefined, undefined, { signal: controller.signal, scope })
      .then(({ status }) => {
        if (!controller.signal.aborted) setAutoAvailable(status === "active");
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, [open, scope]);

  async function choose(next: PresenceMode) {
    setSaving(true);
    setFailed(false);
    try {
      if (next !== mode) await save({ presence_mode: next });
      setOpen(false);
      anchor.current?.focus({ preventScroll: true });
    } catch {
      setFailed(true);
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
  return <>
    <button type="button" className="chat-presence-trigger" ref={anchor} disabled={!loaded}
      aria-label={`${t("presence.settings")}, ${currentLabel}`} title={connectionLabel}
      aria-haspopup="dialog" aria-controls={open ? panelId : undefined} aria-expanded={open}
      onClick={() => { setFailed(false); setOpen(value => !value); }}>
      {currentLabel}{marker(mode)}
    </button>
    <ComposerActionsPopover open={open} anchor={anchor} label={t("presence.settings")} id={panelId}
      className="chat-presence-popover" onClose={() => setOpen(false)} centered fitViewport preferBelow>
      <div className="chat-presence-options" aria-busy={saving}>
        {options.map(option => <button type="button" key={option} aria-pressed={mode === option}
          disabled={saving || (option === "auto" && !autoAvailable)}
          onClick={() => void choose(option)}>
          {marker(option)}<span>{t(`presence.${option}`)}</span>
          {mode === option && <span className="material-symbols-outlined" aria-hidden="true">check</span>}
        </button>)}
      </div>
      {failed && <p role="alert">{t("patterns.actionFailed")}</p>}
    </ComposerActionsPopover>
  </>;
}
