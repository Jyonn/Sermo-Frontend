import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth";
import { activityUpdatedEvent } from "../lib/activityData";
import { useI18n } from "../lib/language";
import { showToast } from "../lib/toast";
import type { PermanentVipActivityDTO } from "../types";
import { ActivityTitle } from "./ActivityCampaignCard";
import { ActivityDetails } from "./ActivityDetails";
import { ActivityLoadingState } from "./ActivityLoadingState";
import { FeedbackState } from "./FeedbackState";
import { PermanentVipPrivileges } from "./PermanentVipPrivileges";

export function PermanentVipActivity({ onClose }: { onClose: () => void }) {
  const { t } = useI18n();
  const { patchSessionUser } = useAuth();
  const navigate = useNavigate();
  const [vipCampaign, setVipCampaign] = useState<PermanentVipActivityDTO | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [retry, setRetry] = useState(0);
  const [vipClaiming, setVipClaiming] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setLoadError(false);
    void api.getPermanentVipActivity(controller.signal).then(campaign => {
      if (!controller.signal.aborted) setVipCampaign(campaign);
    }).catch(() => { if (!controller.signal.aborted) setLoadError(true); });
    return () => controller.abort();
  }, [retry]);

  const claimPermanentVip = async () => {
    if (!vipCampaign?.eligible || vipClaiming) return;
    setVipClaiming(true);
    try {
      const campaign = await api.claimPermanentVip();
      setVipCampaign(campaign);
      patchSessionUser({ is_permanent_vip: true });
      window.dispatchEvent(new CustomEvent(activityUpdatedEvent));
      showToast(t("vip.claimed", { slot: campaign.slot }), "success");
    } catch (cause) {
      showToast(cause instanceof Error ? cause.message : t("vip.claimFailed"), "error");
    } finally {
      setVipClaiming(false);
    }
  };

  if (!vipCampaign) return loadError ? <FeedbackState tone="error" title={t("square.activitiesLoadFailed")}
    action={<button className="secondary-button" type="button" onClick={() => setRetry(value => value + 1)}>{t("common.retry")}</button>} /> : <ActivityLoadingState />;
  return <div className={`vip-campaign-panel${vipCampaign.claimed_by_user ? " is-claimed" : ""}`}>
          <section className="vip-campaign-hero">
            <span>FOUNDING 100</span>
            <ActivityTitle activity={{key:'permanent-vip-founding-100',theme:'permanent-vip'}} title={t('vip.campaignTitle')}/>
            <small>{vipCampaign.claimed_by_user ? t("vip.claimedSlot", { slot: vipCampaign.slot ? String(vipCampaign.slot).padStart(3, "0") : "---" }) : t("vip.remaining", { count: vipCampaign.remaining })}</small>
          </section>
          {!vipCampaign.claimed_by_user ? <div className="vip-campaign-requirements">{[
            ["email", t("contact.verifyEmail"), vipCampaign.requirements.email],
            ["phone", t("contact.bindPhone"), vipCampaign.requirements.phone],
          ].map(([key, label, complete]) => <button className={complete ? "is-complete" : ""} disabled={Boolean(complete)} key={String(key)} onClick={() => { onClose(); navigate("/app/menu"); }} type="button"><i>{complete ? "✓" : ""}</i><strong>{label}</strong><span>{complete ? t("common.completed") : t("vip.goComplete")}</span></button>)}</div> : <div className="vip-campaign-owned"><b>VIP</b><span>{t("vip.permanentOwned")}</span></div>}
          {!vipCampaign.claimed_by_user && vipCampaign.requirements.phone_claim_available === false && vipCampaign.requirements.phone ? <p className="vip-campaign-phone-limit" role="status">{t('vip.phoneLimit')}</p> : null}
          {!vipCampaign.claimed_by_user ? <button className="vip-campaign-claim" disabled={!vipCampaign.eligible || vipClaiming} onClick={() => void claimPermanentVip()} type="button">{vipClaiming ? t("vip.reserving") : vipCampaign.eligible ? t("vip.claim") : t("vip.completeRequirements")}</button> : null}
          <ActivityDetails rules={<p>{t('vip.phoneRule')}</p>} />
          <PermanentVipPrivileges campaign={vipCampaign} />
        </div>;
}
