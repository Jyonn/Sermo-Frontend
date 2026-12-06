import { useI18n } from "../lib/language";
import { EXPLORER_ART } from "../lib/explorer";
import type { ActivityCatalogItem } from "../types";
import { ActivityCampaignCard, ActivityTitle } from "./ActivityCampaignCard";
import "./ActivityFeaturedBanners.css";

export function ExplorerBanner({ activity, onClick }: { activity: ActivityCatalogItem; onClick: () => void }) {
  const { t } = useI18n();
  return <button className="square-activity-banner explorer-banner" onClick={onClick} type="button">
    <img alt="" className="explorer-banner-scene" src={EXPLORER_ART.banner} />
    <span className="explorer-banner-copy"><ActivityTitle activity={activity} title={t("explorer.title")} /><small>{t("explorer.banner")}</small></span>
    <span className="explorer-banner-progress"><b>{activity.explorer?.completed_count ?? 0}<small>/5</small></b><span>{activity.explorer?.rewards.some((reward) => reward.claimable) ? t("activity.pendingClaim") : t("explorer.themes")}</span></span>
  </button>;
}

export function BgmBanner({ onClick, activity }: { onClick: () => void; activity?: ActivityCatalogItem }) {
  const { t, language } = useI18n();
  const title = activity ? (language.startsWith("zh") ? activity.title : activity.title_en || activity.title) : t("bgm.bannerTitle");
  return <ActivityCampaignCard activity={activity ?? { key: "main-character-bgm-2026", theme: "bgm" }} progress={activity?.bgm ? {value:activity.bgm.tracks.filter(track=>track.owned).length,max:activity.bgm.tracks.length}:undefined} title={title} eyebrow={t("bgm.limited")} hint={t("bgm.bannerHint")} className="square-activity-banner" onClick={onClick} />;
}
