import { useEffect, useState } from "react";
import { useActivityCatalog } from "../lib/activityData";
import { useI18n } from "../lib/language";
import { ActivityLoadingState } from "./ActivityLoadingState";
import { FeedbackState } from "./FeedbackState";
import { SettingsDialog } from "./SettingsDialog";
import "./ComposerGames.css";
import {useSwitch} from '../lib/operations';
import {GameClub} from './GameClub';

export function ComposerGames({ scope, onClose, onOpen }: {
  scope: string; onClose: () => void; onOpen: (key: string) => void;
}) {
  const { t } = useI18n();
  const { items: catalog, failed, loading, refresh } = useActivityCatalog(scope, undefined, "games");
  const [tick, setTick] = useState(0);
  const enabled=useSwitch(scope,'club');
  const now = Date.now();
  const items = catalog.filter(item => item.ends_at == null || item.ends_at * 1000 > now);
  const nextEnd = Math.min(...items.map(item => item.ends_at == null ? Infinity : item.ends_at * 1000));
  useEffect(() => {
    if (!Number.isFinite(nextEnd)) return;
    const timer = window.setTimeout(() => setTick(value => value + 1), Math.min(60000, Math.max(0, nextEnd - Date.now())));
    return () => window.clearTimeout(timer);
  }, [nextEnd, tick]);
  return <SettingsDialog open title={t(enabled?'gc.title':'composer.games')} onClose={onClose} className="composer-games">
    {items.length ? <GameClub key={scope} scope={scope} resume={enabled} games={items}
      onPlay={key=>{onClose();onOpen(key);}}/> : loading ? <ActivityLoadingState compact /> : failed ?
      <FeedbackState tone="error" title={t("composer.gamesFailed")}
        action={<button type="button" className="secondary-button" onClick={refresh}>{t("common.retry")}</button>} />
      : <FeedbackState tone="empty" title={t("composer.gamesEmpty")} />}
  </SettingsDialog>;
}
