import { lazy, Suspense, useRef, useState, type CSSProperties } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../lib/api";
import { isChineseLanguage } from "../lib/i18n";
import { useI18n } from "../lib/language";
import { showToast } from "../lib/toast";
import type { ActivityCampaignDTO } from "../types";
import { ActivityTitle } from "./ActivityCampaignCard";
import { ActivityLoadingState } from "./ActivityLoadingState";
import { ActivityRewardRail } from "./ActivityRewardRail";
import { BottomSheet } from "./BottomSheet";
import { UserAvatar } from "./UserAvatar";
import { formatActivityDateRange } from "../lib/activityDates";

const ChatsPage = lazy(() => import("../pages/ChatsPage"));

const tieguaiLi = "https://api.sermo.jyonn.space/resources/assets/92/display/7a3700a814de2c54cf8e004cccb5228c0de74646799a4a43a9ec9e9667ea06ee";
const zhongliQuan = "https://api.sermo.jyonn.space/resources/assets/94/display/13a0ae982455c37ba3ebac16d675cbaceb63597f0e84bf9171d4b0ecc802dd2c";
const zhangGuolao = "https://api.sermo.jyonn.space/resources/assets/93/display/c0d87f466e8ed1e88b992ac1022752a7f4ef276175ce8602aca7c9e983b22957";
const lvDongbin = "https://api.sermo.jyonn.space/resources/assets/91/display/682bf48f72db3d89bf7c3445a89b7df70456f71142184cfc061752732af86832";
const heXiangu = "https://api.sermo.jyonn.space/resources/assets/89/display/4f37ad487d6f3d2e7bbcc154ee6e92de0cf97c6130ab43cecf8ec4943d6162b5";
const lanCaihe = "https://api.sermo.jyonn.space/resources/assets/90/display/cdac99ad29c003d358052b56f4dfedb4c33a26213ed07c1dca87c55c6f5a849b";
const hanXiangzi = "https://api.sermo.jyonn.space/resources/assets/88/display/f1e04a067b88c2e1c2c208430b0e08adadc0a689d0b17604abf079bb6d8c3ee5";
const caoGuojiu = "https://api.sermo.jyonn.space/resources/assets/87/display/addffd5b42eceaaccab7b3b41235530970283d684794734dbd02ac0ee142c6ce";
const heXianguSealSheet = "https://api.sermo.jyonn.space/resources/assets/132/display/bc3b92821a129652dd9548f5cf2efea6b9942c2da1ab134a708d553d9ceeb157";
const lvDongbinSealSheet = "https://api.sermo.jyonn.space/resources/assets/133/display/3f1b56d3c98c3a9ab8dde1c65ce37c41fac86ba0bd5e727a778f3b8b3ee6af3e";
const zhongliQuanSealSheet = "https://api.sermo.jyonn.space/resources/assets/134/display/6c38f40ec84a374b7e75eba54c7b74951e89187fba78e46c9790e559aa37926e";

const BAXIAN_IMMORTALS = [
  ["铁拐李", "Tieguai Li", tieguaiLi], ["钟离权", "Zhongli Quan", zhongliQuan], // i18n-ignore: proper names
  ["张果老", "Zhang Guolao", zhangGuolao], ["吕洞宾", "Lu Dongbin", lvDongbin], // i18n-ignore: proper names
  ["何仙姑", "He Xiangu", heXiangu], ["蓝采和", "Lan Caihe", lanCaihe], // i18n-ignore: proper names
  ["韩湘子", "Han Xiangzi", hanXiangzi], ["曹国舅", "Cao Guojiu", caoGuojiu], // i18n-ignore: proper names
] as const;
const BAXIAN_PRIZE_BUBBLES = [
  { style: "baxian-lv", label: "menu.styleBaxianLv", dialogue: [
    { from: "other", key: "activity.previewLvOther1" }, { from: "other", key: "activity.previewLvOther2" },
    { from: "self", key: "activity.previewLvSelf1" }, { from: "self", key: "activity.previewLvSelf2" },
    { from: "other", key: "activity.previewLvOther3" }, { from: "other", key: "activity.previewLvOther4" },
    { from: "other", key: "activity.locationPenglai", kind: "location", latitude: 37.8112, longitude: 120.7574 },
    { from: "self", key: "activity.previewLvSelf3" },
  ] },
  { style: "baxian-zhongli", label: "menu.styleBaxianZhongli", dialogue: [
    { from: "other", key: "activity.previewZhongliOther1" }, { from: "other", key: "activity.previewZhongliOther2" }, { from: "other", key: "activity.previewZhongliOther3" },
    { from: "self", key: "activity.previewZhongliSelf1" }, { from: "self", key: "activity.previewZhongliSelf2" },
    { from: "self", key: "activity.locationZhongnan", kind: "location", latitude: 33.9514, longitude: 108.8017 },
    { from: "other", key: "activity.previewZhongliOther4" }, { from: "other", key: "activity.previewZhongliOther5" },
  ] },
  { style: "baxian-he", label: "menu.styleBaxianHe", dialogue: [
    { from: "other", key: "activity.previewHeOther1" }, { from: "other", key: "activity.previewHeOther2" },
    { from: "self", key: "activity.previewHeSelf1" }, { from: "self", key: "activity.previewHeSelf2" },
    { from: "other", key: "activity.locationHeaven", kind: "location", latitude: 30.259, longitude: 120.138 },
    { from: "other", key: "activity.previewHeOther3" }, { from: "other", key: "activity.previewHeOther4" },
    { from: "self", key: "activity.previewHeSelf3" }, { from: "self", key: "activity.previewHeSelf4" },
  ] },
] as const;
const BAXIAN_SEAL_SHEETS = [lvDongbinSealSheet, zhongliQuanSealSheet, heXianguSealSheet] as const;

function ActivityForceProgress({ total, target }: { total: number; target: number }) {
  const progress = target > 0 ? Math.min(1, total / target) : 0;
  return <div className="activity-force-progress" role="progressbar" aria-valuemax={target} aria-valuemin={0} aria-valuenow={Math.min(total, target)}>
    <div className="activity-force-track"><i style={{ transform: `scaleX(${progress})` }} /></div>
    {[8, 16].map((threshold) => <div className={`activity-force-milestone${total >= threshold ? " is-reached" : ""}`} key={threshold} style={{ left: `${Math.min(1, threshold / Math.max(1, target)) * 100}%` }}>
      <span className="activity-force-seal-cycle" aria-hidden="true">
        {BAXIAN_SEAL_SHEETS.map((sheet, index) => <i key={sheet} style={{ "--seal-image": `url(${sheet})`, animationDelay: `${index * 1.2}s` } as CSSProperties} />)}
      </span>
      <b>{threshold}</b>
    </div>)}
  </div>;
}

export function BaxianActivity({ activity: activeActivity, onUpdate: patchActivity }: {
  activity: ActivityCampaignDTO;
  onUpdate: (value: ActivityCampaignDTO) => void;
}) {
  const { t, language } = useI18n();
  const navigate = useNavigate();
  const [activityClaiming,setActivityClaiming]=useState(false);
  const [personalRewardClaiming,setPersonalRewardClaiming]=useState(false);
  const [spaceRewardClaiming,setSpaceRewardClaiming]=useState(false);
  const [activityContributing,setActivityContributing]=useState(false);
  const [activityRulesOpen,setActivityRulesOpen]=useState(false);
  const [activityPoolOpen,setActivityPoolOpen]=useState(false);
  const [activityPoolSlide,setActivityPoolSlide]=useState(0);
  const activityPoolTrackRef=useRef<HTMLDivElement>(null);

  const contributeActivity = async () => {
    if (!activeActivity.available_points || activityContributing) return;
    setActivityContributing(true);
    try {
      const updated = await api.contributeActivity(activeActivity.key);
      patchActivity(updated);
      showToast(t("activity.contributed", { count: activeActivity.available_points }));
    } catch (cause) {
      showToast(cause instanceof Error ? cause.message : t("activity.contributeFailed"), "error");
    } finally {
      setActivityContributing(false);
    }
  };

  const claimActivityForce = async () => {
    if (!activeActivity.claimable_points || activityClaiming) return;
    setActivityClaiming(true);
    try {
      const claimable = activeActivity.claimable_points;
      const updated = await api.claimActivityForce(activeActivity.key);
      patchActivity(updated);
      showToast(t("activity.claimed", { count: claimable }));
    } catch (cause) {
      showToast(cause instanceof Error ? cause.message : t("activity.claimFailed"), "error");
    } finally {
      setActivityClaiming(false);
    }
  };

  const claimPersonalActivityReward = async () => {
    if (!activeActivity.personal_reward_claimable || personalRewardClaiming) return;
    setPersonalRewardClaiming(true);
    try {
      const updated = await api.claimActivityPersonalReward(activeActivity.key);
      patchActivity(updated);
      showRewardResult(updated, t("activity.personalRewardClaimed"));
    } catch (cause) {
      showToast(cause instanceof Error ? cause.message : t("activity.personalRewardClaimFailed"), "error");
    } finally {
      setPersonalRewardClaiming(false);
    }
  };

  const claimSpaceActivityReward = async () => {
    if (!activeActivity.space_reward_claimable || spaceRewardClaiming) return;
    setSpaceRewardClaiming(true);
    try {
      const updated = await api.claimActivitySpaceReward(activeActivity.key);
      patchActivity(updated);
      showRewardResult(updated, t("activity.spaceRewardClaimed"));
    } catch (cause) {
      showToast(cause instanceof Error ? cause.message : t("activity.spaceRewardClaimFailed"), "error");
    } finally {
      setSpaceRewardClaiming(false);
    }
  };

  function showRewardResult(updated: ActivityCampaignDTO, message: string) {
    const growth = (updated.rerun_growth ?? 0) - (activeActivity.rerun_growth ?? 0);
    showToast(growth > 0 ? t("activity.rerun.exchanged", { count: growth }) : message, "success");
  }
  return <>
    <div className="activity-detail">
          <div className="activity-body-wordmark"><ActivityTitle activity={activeActivity} title={activeActivity.title}/></div>
          <div className="activity-detail-masthead">
            <div className="activity-detail-index">
              <div><button onClick={() => setActivityRulesOpen(true)} type="button">{t("activity.rules")}</button><i aria-hidden="true" /><button onClick={() => setActivityPoolOpen(true)} type="button">{t("activity.prizePool")}</button></div>
              <time>{formatActivityDateRange(activeActivity.starts_at, activeActivity.ends_at, language, t("activity.noTimeLimit"))}</time>
            </div>
          </div>
          <section className="activity-detail-visual" />
          <section className="activity-awakening-stage">
            <section className={`activity-personal-quest${activeActivity.personal_reward || activeActivity.personal_reward_claimable ? " is-complete" : ""}`}>
              <div><small>{t("activity.personalQuest")}</small><strong>{activeActivity.personal_reward ? t("activity.personalRewardOwnedNamed", { name: t(BAXIAN_PRIZE_BUBBLES.find((item) => item.style === activeActivity.personal_reward?.resource_key)?.label ?? "menu.collectionBaxian") }) : activeActivity.personal_reward_claimable ? t("activity.personalComplete") : t("activity.personalPostTwice")}</strong>{!activeActivity.personal_reward && !activeActivity.personal_reward_claimable ? <span>{t("activity.personalProgress", { current: Math.min(activeActivity.personal_event_count, activeActivity.personal_event_target), target: activeActivity.personal_event_target })}</span> : null}</div>
              {activeActivity.personal_reward ? <div className="activity-personal-reward"><button onClick={() => navigate("/app/menu?panel=personalization/chat-page&section=bubbles")} type="button">{t("activity.configureReward")}<span className="material-symbols-outlined">arrow_forward</span></button></div> : activeActivity.personal_reward_claimable ? <button className="activity-personal-claim" disabled={personalRewardClaiming} onClick={() => void claimPersonalActivityReward()} type="button">{personalRewardClaiming ? t("common.processing") : t("activity.claimPersonalReward")}</button> : <div className="activity-personal-stamps">{Array.from({ length: activeActivity.personal_event_target }, (_, index) => <i className={index < activeActivity.personal_event_count ? "is-earned" : ""} key={index}><span className="material-symbols-outlined">edit</span></i>)}</div>}
            </section>
            <header><div><small>{t("activity.spaceForce")}</small><strong>{activeActivity.space_total}<span> / {activeActivity.target}</span></strong></div><div className="activity-force-actions">{activeActivity.claimable_points ? <button disabled={activityClaiming || !activeActivity.active} onClick={() => void claimActivityForce()} type="button">{activityClaiming ? t("common.loading") : `${t("activity.claimForce")} · ${activeActivity.claimable_points}`}</button> : null}<button disabled={!activeActivity.available_points || activityContributing || !activeActivity.active} onClick={() => void contributeActivity()} type="button">{activityContributing ? t("common.loading") : `${t("activity.contribute")} · ${activeActivity.available_points}`}</button></div></header>
            <ActivityForceProgress target={activeActivity.target} total={activeActivity.space_total} />
            <ActivityRewardRail label={t('activity.spaceReward')} onOpen={()=>setActivityPoolOpen(true)} items={activeActivity.milestones.map(item=>({key:item.reward_id,title:item.reward_label,step:String(item.threshold),reached:item.unlocked}))}/>
            {activeActivity.space_reward_claimable ? <section className="activity-space-reward-ready"><div><small>{t("activity.spaceReward")}</small><strong>{t("activity.spaceRewardReady", { force: activeActivity.space_reward_claimable.threshold })}</strong></div><button disabled={spaceRewardClaiming} onClick={() => void claimSpaceActivityReward()} type="button">{spaceRewardClaiming ? t("common.processing") : t("activity.claimSpaceReward")}</button></section> : null}
            <div className="activity-immortal-track">{BAXIAN_IMMORTALS.map(([zh, en, image], index) => { const firstAwakening = activeActivity.awakenings?.find((item) => item.step === index + 1); const secondAwakening = activeActivity.awakenings?.find((item) => item.step === index + 9); const awakener = secondAwakening?.user; return <article className={secondAwakening ? "is-unlocked" : firstAwakening ? "is-awakened" : ""} key={zh}><div className="activity-immortal-figure"><img alt="" src={image} /></div><strong>{isChineseLanguage(language) ? zh : en}</strong><div className="activity-awakener-node">{awakener ? <UserAvatar className="activity-awakener-avatar" name={awakener.name} uri={awakener.avatar_uri} /> : <span>{index + 1}</span>}</div></article>; })}</div>
            <p className="activity-awakening-hint">{!activeActivity.verified ? t("activity.verifyHint") : activeActivity.claimable_points ? t("activity.claimHint") : activeActivity.today_earned ? t("activity.todayEarned") : t("activity.publishHint")}</p>
          </section>
        </div>
      <BottomSheet className="activity-info-sheet" bodyClassName="activity-rules-sheet" onClose={() => setActivityRulesOpen(false)} open={activityRulesOpen} title={t("activity.rules")}>
        <div className="activity-rule-list">
          <article><span>01</span><div><strong>{t("activity.ruleVerifiedTitle")}</strong><p>{t("activity.ruleVerifiedBody")}</p></div></article>
          <article><span>02</span><div><strong>{t("activity.rulePersonalTitle")}</strong><p>{t("activity.rulePersonalBody")}</p></div></article>
          <article><span>03</span><div><strong>{t("activity.ruleEarnTitle")}</strong><p>{t("activity.ruleEarnBody")}</p></div></article>
          <article><span>04</span><div><strong>{t("activity.ruleSharedTitle")}</strong><p>{t("activity.ruleSharedBody")}</p></div></article>
        </div>
      </BottomSheet>
      <BottomSheet className="activity-info-sheet" bodyClassName="activity-pool-sheet" onClose={() => setActivityPoolOpen(false)} open={activityPoolOpen} title={t("activity.prizePool")}>
        <div className="activity-prize-grid" onScroll={(event) => {
          const track = event.currentTarget;
          const slides = Array.from(track.children) as HTMLElement[];
          const nearest = slides.reduce((best, slide, index) => Math.abs(slide.offsetLeft - track.offsetLeft - track.scrollLeft) < Math.abs(slides[best].offsetLeft - track.offsetLeft - track.scrollLeft) ? index : best, 0);
          setActivityPoolSlide(nearest);
        }} ref={activityPoolTrackRef}>
          {BAXIAN_PRIZE_BUBBLES.map(({ style, label, dialogue }) => (
            <article key={style}>
              <Suspense fallback={<ActivityLoadingState compact/>}><ChatsPage preview={{
                avatarName: activeActivity?.official_user?.name ?? t("brand.user"),
                avatarUri: activeActivity?.official_user?.avatar_uri,
                backgroundTheme: "default",
                bubbleStyle: style,
                dialogue: dialogue.map((item) => ({ from: item.from, text: t(item.key), kind: "kind" in item ? item.kind : undefined, latitude: "latitude" in item ? item.latitude : undefined, longitude: "longitude" in item ? item.longitude : undefined })),
                selfOnly: true,
              }} /></Suspense>
              <strong>{t(label)}</strong>
            </article>
          ))}
        </div>
        <div aria-label={t("activity.prizePool")} className="activity-prize-pagination">
          {BAXIAN_PRIZE_BUBBLES.map(({ style }, index) => <button aria-current={activityPoolSlide === index ? "true" : undefined} aria-label={`${index + 1}`} className={activityPoolSlide === index ? "is-active" : ""} key={style} onClick={() => {
            const track = activityPoolTrackRef.current;
            const slide = track?.children[index] as HTMLElement | undefined;
            if (track && slide) track.scrollTo({ behavior: "smooth", left: slide.offsetLeft - track.offsetLeft });
          }} type="button" />)}
        </div>
      </BottomSheet>
  </>;
}
