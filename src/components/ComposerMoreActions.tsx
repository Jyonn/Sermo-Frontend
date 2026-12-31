import { useI18n } from "../lib/language";
import type { CSSProperties } from "react";
import { ComposerSvgIcon } from "./ComposerSvgIcon";
import {ChatActionIcon} from './ChatActionIcon';

export function ComposerMoreActions({ open, disabled, footprintEnabled, footprintBusy, onFile, onShare, onGames, freshShare, freshGames, onFootprint, onCall, onWeatherCity, onSchedule, onInvite, compact, onToggleLayout, anonymous, onAnonymous, id = "chat-composer-more" }: {
  open: boolean; disabled: boolean; footprintEnabled?: boolean; footprintBusy?: boolean;
  onFile?: () => void; onFootprint?: () => void; id?: string;
  anonymous?: boolean; onAnonymous?: () => void;
  onShare?: () => void; onGames?: () => void;
  freshShare?: boolean; freshGames?: boolean;
  onCall?: () => void;
  onWeatherCity?: () => void;
  onSchedule?: () => void;
  onInvite?: () => void;
  compact?: boolean; onToggleLayout?: () => void;
}) {
  const { t } = useI18n();
  const count = [onShare, onFile, onCall, onGames, footprintEnabled, onWeatherCity, onSchedule, onInvite, onAnonymous, onToggleLayout].filter(Boolean).length;
  const sizing = {
    "--composer-action-count": Math.max(1, count),
    "--composer-desktop-columns": Math.max(1, count > 6 ? Math.ceil(count / 2) : count),
  } as CSSProperties;
  return <div id={id} className={`composer-more-reveal${open ? " is-open" : ""}`} aria-hidden={!open}>
    <div className="composer-more-reveal-inner">
      <div className="composer-more-actions" style={sizing} role="group" aria-label={t("composer.moreActions")}>
        {onFile ? <button type="button" disabled={disabled || !open} tabIndex={open ? 0 : -1} onClick={onFile}><span><ComposerSvgIcon kind="file" /></span><strong>{t("media.file")}</strong></button> : null}
        {onCall ? <button type="button" disabled={disabled || !open} tabIndex={open ? 0 : -1} onClick={onCall}><span><ChatActionIcon action="call"/></span><strong>{t('voice.title')}</strong></button>:null}
        {onInvite ? <button type="button" disabled={disabled || !open} tabIndex={open ? 0 : -1} aria-haspopup="dialog" onClick={onInvite}>
          <span className="material-symbols-outlined" aria-hidden="true">event_available</span><strong>{t("chronelle.openInvite.composerAction")}</strong>
        </button> : null}
        {footprintEnabled ? <button type="button" disabled={disabled || footprintBusy || !open} tabIndex={open ? 0 : -1} onClick={onFootprint}><span><ComposerSvgIcon kind="map" /></span><strong>{t("travelMap.actionShort")}</strong></button> : null}
        {onWeatherCity ? <button type="button" disabled={disabled || !open} tabIndex={open ? 0 : -1} aria-haspopup="dialog" onClick={onWeatherCity}>
          <span className="material-symbols-outlined" aria-hidden="true">partly_cloudy_day</span><strong>{t("weather.chat.composerAction")}</strong>
        </button> : null}
        {onSchedule && <button type="button" disabled={disabled || !open} tabIndex={open ? 0 : -1} aria-haspopup="dialog" onClick={onSchedule}>
          <span><ComposerSvgIcon kind="schedule" /></span><strong>{t("schedule.action")}</strong>
        </button>}
        {onShare && <button type="button" disabled={disabled || !open} tabIndex={open ? 0 : -1} aria-haspopup="dialog" onClick={onShare}>
          <span><ComposerSvgIcon kind="share" />{freshShare && <i className="composer-entry-dot" aria-label={t("featureDiscovery.newFeature")} role="img" />}</span>
          <strong>{t("square.share")}</strong>
        </button>}
        {onGames && <button type="button" disabled={disabled || !open} tabIndex={open ? 0 : -1} aria-haspopup="dialog" onClick={onGames}>
          <span><ComposerSvgIcon kind="games" />{freshGames && <i className="composer-entry-dot" aria-label={t("featureDiscovery.newFeature")} role="img" />}</span>
          <strong>{t("composer.games")}</strong>
        </button>}
        {onAnonymous ? <button type="button" disabled={disabled || !open} tabIndex={open ? 0 : -1} aria-haspopup="dialog" onClick={onAnonymous}><span className="material-symbols-outlined" aria-hidden="true">person_off</span><strong>{t(anonymous ? "composer.anonymousIdentity" : "composer.startAnonymous")}</strong></button> : null}
        {onToggleLayout ? <button type="button" disabled={disabled || !open} tabIndex={open ? 0 : -1} onClick={onToggleLayout}><span><ComposerSvgIcon kind={compact ? "expand" : "collapse"} /></span><strong>{t(compact ? "composer.expandLayout" : "composer.collapseLayout")}</strong></button> : null}
      </div>
    </div>
  </div>;
}
