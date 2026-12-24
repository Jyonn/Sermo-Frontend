import { ContentLoader } from './BoundaryState';
import { useI18n } from "../lib/language";
import type { AnonymousPersona } from "../types";
import { AnonymousPersonaBadge } from "./AnonymousPersonaBadge";
import { SettingsDialog } from "./SettingsDialog";
import "./AnonymousChatIdentityDialog.css";

export function AnonymousChatIdentityDialog({ open, persona, active, busy, error, onClose, onRotate, onEnter, onExit }: {
  open: boolean;
  persona?: AnonymousPersona;
  active: boolean;
  busy: boolean;
  error: string;
  onClose: () => void;
  onRotate: () => void;
  onEnter: () => void;
  onExit: () => void;
}) {
  const { t } = useI18n();
  return <SettingsDialog open={open} title={t("composer.anonymousAccount")} onClose={onClose}>
    <div className="anonymous-chat-identity-dialog" aria-busy={busy}>
      {persona ? <div className="anonymous-chat-identity-preview">
        <AnonymousPersonaBadge persona={persona} />
        <small>{t("composer.anonymousAccountHint")}</small>
      </div> : busy ? <ContentLoader label={t('common.loading')} variant="compact" /> : null}
      {error ? <p className="error-text" role="alert">{error}</p> : null}
      {persona ? <div className="anonymous-chat-identity-actions">
        <button type="button" className="ghost-button" disabled={busy} onClick={onRotate}>{t("composer.rotateAnonymous")}</button>
        <button type="button" className={active ? "ghost-button anonymous-chat-exit" : "button"} disabled={busy}
          onClick={active ? onExit : onEnter}>{t(active ? "composer.endAnonymous" : "composer.enterAnonymous")}</button>
      </div> : error ? <button type="button" className="ghost-button" disabled={busy} onClick={onRotate}>{t("common.retry")}</button> : null}
    </div>
  </SettingsDialog>;
}
