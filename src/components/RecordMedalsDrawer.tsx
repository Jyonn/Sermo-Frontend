import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { api } from "../lib/api";
import { useI18n } from "../lib/language";
import type { SquareMedalDTO, TinyUserDTO } from "../types";
import { FeedbackState } from "./FeedbackState";
import { RecordShopTierMark } from "./RecordShopAlbum";
import { RecordShopMedalCard } from "./RecordShopMedalCard";
import { SideDrawer, drawerPathFromSearch } from "./SideDrawer";
import { UserProfilePanel } from "./UserProfilePanel";
import "./RecordMedalsDrawer.css";

const medalTiers = ["obsidian", "diamond"] as const;

export function RecordMedalsDrawer({ open, onClose, onRouteOpen }: {
  open: boolean;
  onClose(): void;
  onRouteOpen(): void;
}) {
  const { t } = useI18n();
  return <SideDrawer className="record-medals-drawer" historyKey="record-medals"
    title={t("recordShop.medals")} showTitle open={open} onClose={onClose} onRouteOpen={onRouteOpen}>
    {open && <RecordMedals />}
  </SideDrawer>;
}

function RecordMedals() {
  const { t } = useI18n();
  const { search } = useLocation();
  const profileKey = drawerPathFromSearch(search).find(key => /^user-profile-\d+$/.test(key));
  const [winner, setWinner] = useState<TinyUserDTO | null>(null);
  const userId = winner?.user_id ?? Number(profileKey?.slice("user-profile-".length));
  const [records, setRecords] = useState<SquareMedalDTO[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setFailed(false);
    void api.getSquareMedals(controller.signal).then(rows => {
      if (!controller.signal.aborted) setRecords(rows);
    }).catch(() => {
      if (!controller.signal.aborted) setFailed(true);
    });
    return () => controller.abort();
  }, [retry]);

  if (failed) {
    return <FeedbackState tone="error" title={t("square.loadFailed")} action={
      <button className="secondary-button" onClick={() => setRetry(value => value + 1)} type="button">{t("common.retry")}</button>
    } />;
  }
  if (!records) return <FeedbackState tone="loading" title={t("common.loading")} />;
  if (!records.length) return <FeedbackState tone="empty" title={t("recordShop.medalsEmpty")} />;

  return (
    <div className="record-medals">
      {medalTiers.map(tier => {
        const group = records.filter(record => record.album.tier === tier);
        if (!group.length) return null;
        return (
          <section key={tier}>
            <h3>
              <RecordShopTierMark tier={tier} />
              {t("recordShop.medalGroup", { tier: t(`recordShop.tier.${tier}`) })}
              <small>{group.length}</small>
            </h3>
            <ul>
              {group.map(record => (
                <li key={`${record.album.id}:${record.discovered_at}`}>
                  <RecordShopMedalCard medal={record} onProfile={() => setWinner(record.user)} />
                </li>
              ))}
            </ul>
          </section>
        );
      })}
      {userId > 0 && <SideDrawer headerless historyKey={`user-profile-${userId}`}
        open onClose={() => setWinner(null)} title={t("profile.details")}>
        <UserProfilePanel userId={userId} initialUser={winner} friendRequestSource="square" />
      </SideDrawer>}
    </div>
  );
}
