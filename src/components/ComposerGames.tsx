import { useEffect, useState } from "react";
import { useActivityCatalog } from "../lib/activityData";
import { useI18n } from "../lib/language";
import { ActivityCampaignCard } from "./ActivityCampaignCard";
import { ActivityLoadingState } from "./ActivityLoadingState";
import { FeedbackState } from "./FeedbackState";
import { SettingsDialog } from "./SettingsDialog";
import "./ComposerGames.css";
import {useSwitch} from '../lib/operations';
import {GameClub} from './GameClub';

export function ComposerGames({ scope, onClose, onOpen }: {
  scope: string; onClose: () => void; onOpen: (key: string) => void;
}) {
  const { t, language } = useI18n();
  const { items: catalog, failed, loading, refresh } = useActivityCatalog(scope, undefined, "games");
  const [tick, setTick] = useState(0);
  const enabled=useSwitch(scope,'club');
  const [tab,setTab]=useState<'lobby'|'calendar'|'history'>('lobby');
  const now = Date.now();
  const items = catalog.filter(item => item.ends_at == null || item.ends_at * 1000 > now);
  const nextEnd = Math.min(...items.map(item => item.ends_at == null ? Infinity : item.ends_at * 1000));
  useEffect(() => {
    if (!Number.isFinite(nextEnd)) return;
    const timer = window.setTimeout(() => setTick(value => value + 1), Math.min(60000, Math.max(0, nextEnd - Date.now())));
    return () => window.clearTimeout(timer);
  }, [nextEnd, tick]);
  return <SettingsDialog open title={t(enabled?'gc.title':'composer.games')} onClose={onClose} className="composer-games">
    {enabled&&<GameClub key={scope} scope={scope} games={items} tab={tab} onTab={setTab} onPlay={key=>{onClose();onOpen(key);}}/>}
    {items.length ? enabled&&tab!=='lobby'?null:<div className="composer-game-list">
      {items.map(item => {
        const game = item.theme || item.original_key || item.key;
        const duel = game === "number_duel" || game === "number-duel-2026";
        const players = game === "relay" || game === "holdem"
          ? t("relay.players") : t("club.players", { count: duel ? 2 : game === "landlord" ? 3 : 4 });
        const hint = duel && item.ends_at
          ? t("activity.daysLeft", { count: Math.ceil((item.ends_at * 1000 - now) / 86400000) })
          : t("composer.gameLobby");
        return <ActivityCampaignCard key={item.key} activity={item} showEdition={false} className={duel ? "is-duel" : ""}
          title={language.startsWith("zh") ? item.title : item.title_en || item.title}
          eyebrow={players} hint={hint}
          onClick={() => { onClose(); onOpen(item.key); }} />;
      })}
    </div> : loading ? <ActivityLoadingState compact /> : failed ?
      <FeedbackState tone="error" title={t("composer.gamesFailed")}
        action={<button type="button" className="secondary-button" onClick={refresh}>{t("common.retry")}</button>} />
      : <FeedbackState tone="empty" title={t("composer.gamesEmpty")} />}
  </SettingsDialog>;
}
