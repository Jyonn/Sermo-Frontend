import { useI18n } from "../lib/language";
import type { CSSProperties } from "react";
import { ComposerSvgIcon } from "./ComposerSvgIcon";
import {ChatActionIcon} from './ChatActionIcon';
import stillfolioMark from "../assets/stillfolio-mark.svg";
import {DROP_ICON} from '../lib/dropPicker';

export function ComposerMoreActions({ open, disabled, footprintEnabled, footprintBusy, onFile, onStillfolio, onDrop, onFootprint, onCall, onWeatherCity, onInvite, compact, onToggleLayout, anonymous, onAnonymous, id = "chat-composer-more" }: {
  open: boolean; disabled: boolean; footprintEnabled?: boolean; footprintBusy?: boolean;
  onFile?: () => void; onFootprint?: () => void; id?: string;
  anonymous?: boolean; onAnonymous?: () => void;
  onStillfolio?: () => void;
  onDrop?:()=>void;
  onCall?: () => void;
  onWeatherCity?: () => void;
  onInvite?: () => void;
  compact?: boolean; onToggleLayout?: () => void;
}) {
  const { t } = useI18n();
  const count = [onDrop, onFile, onCall, onStillfolio, footprintEnabled, onWeatherCity, onInvite, onAnonymous, onToggleLayout].filter(Boolean).length;
  const sizing = {
    "--composer-action-count": Math.max(1, count),
    "--composer-desktop-columns": Math.max(1, count > 6 ? Math.ceil(count / 2) : count),
  } as CSSProperties;
  return <div id={id} className={`composer-more-reveal${open ? " is-open" : ""}`} aria-hidden={!open}>
    <div className="composer-more-reveal-inner">
      <div className="composer-more-actions" style={sizing} role="group" aria-label={t("composer.moreActions")}>
        {onDrop?<button type="button" disabled={disabled||!open} tabIndex={open?0:-1} onClick={onDrop} aria-label={t('drop.choose')}><span><img src={DROP_ICON} alt="" width={26} height={26}/></span><strong>{t('drop.shortName')}</strong></button>:null}
        {onFile ? <button type="button" disabled={disabled || !open} tabIndex={open ? 0 : -1} onClick={onFile}><span><ComposerSvgIcon kind="file" /></span><strong>{t("media.file")}</strong></button> : null}
        {onCall ? <button type="button" disabled={disabled || !open} tabIndex={open ? 0 : -1} onClick={onCall}><span><ChatActionIcon action="call"/></span><strong>{t('voice.title')}</strong></button>:null}
        {onInvite ? <button type="button" disabled={disabled || !open} tabIndex={open ? 0 : -1} aria-haspopup="dialog" onClick={onInvite}>
          <span className="material-symbols-outlined" aria-hidden="true">event_available</span><strong>{t("chronelle.openInvite.composerAction")}</strong>
        </button> : null}
        {onStillfolio && <button type="button" disabled={disabled || !open} tabIndex={open ? 0 : -1} onClick={onStillfolio}
          aria-label={t("apps.pickStillfolio")} title={t("apps.pickStillfolioHint")}><span><img src={stillfolioMark} alt="" width={22} height={22} /></span><strong>{t("stillfolio.shortName")}</strong></button>}
        {footprintEnabled ? <button type="button" disabled={disabled || footprintBusy || !open} tabIndex={open ? 0 : -1} onClick={onFootprint}><span><ComposerSvgIcon kind="map" /></span><strong>{t("travelMap.actionShort")}</strong></button> : null}
        {onWeatherCity ? <button type="button" disabled={disabled || !open} tabIndex={open ? 0 : -1} aria-haspopup="dialog" onClick={onWeatherCity}>
          <span className="material-symbols-outlined" aria-hidden="true">partly_cloudy_day</span><strong>{t("weather.chat.composerAction")}</strong>
        </button> : null}
        {onAnonymous ? <button type="button" disabled={disabled || !open} tabIndex={open ? 0 : -1} aria-haspopup="dialog" onClick={onAnonymous}><span className="material-symbols-outlined" aria-hidden="true">person_off</span><strong>{t(anonymous ? "composer.anonymousIdentity" : "composer.startAnonymous")}</strong></button> : null}
        {onToggleLayout ? <button type="button" disabled={disabled || !open} tabIndex={open ? 0 : -1} onClick={onToggleLayout}><span><ComposerSvgIcon kind={compact ? "expand" : "collapse"} /></span><strong>{t(compact ? "composer.expandLayout" : "composer.collapseLayout")}</strong></button> : null}
      </div>
    </div>
  </div>;
}
