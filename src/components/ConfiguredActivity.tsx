import { useRef, useState } from "react";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth";
import { formatActivityDateRange } from "../lib/activityDates";
import { activityPage, versionActivityImage, type ActivityPageAction, type ActivityPageBlock } from "../lib/activityPage";
import { activityPresentation } from "../lib/activityPresentation";
import { isChineseLanguage } from "../lib/i18n";
import { useI18n } from "../lib/language";
import { showToast } from "../lib/toast";
import type { ActivityCampaignDTO } from "../types";
import { BottomSheet } from "./BottomSheet";
import "./ConfiguredActivity.css";

export function ConfiguredActivity({ activity, onUpdate, onPublish }: {
  activity: ActivityCampaignDTO;
  onUpdate: (activity: ActivityCampaignDTO, refreshProfile?: boolean) => void;
  onPublish: () => void;
}) {
  const { t, language } = useI18n();
  const { session } = useAuth();
  const page = activityPage(activity.experience);
  const presentation = activityPresentation(activity);
  const chinese = isChineseLanguage(language);
  const local = (first?: string, second?: string) => chinese ? first || second : second || first;
  const busy = useRef(false);
  const [working, setWorking] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const sections = page?.sections ?? [];
  const rules = sections.filter(section => section.kind === "rules");
  const artwork = presentation.artwork_url;
  const canAct = activity.active && (activity.ends_at == null || activity.ends_at * 1000 > Date.now());
  const scope = session ? `${session.user.space_id}:${session.user.user_id}` : undefined;
  const commands = {
    publish: { label: t("activity.goPublish"), available: canAct },
    claim_points: { label: t("activity.claimForce"), available: canAct && activity.claimable_points > 0, execute: api.claimActivityForce },
    contribute: { label: t("activity.contribute"), available: canAct && activity.available_points > 0, execute: api.contributeActivity },
    claim_personal: { label: t("activity.claimReward"), available: canAct && activity.personal_reward_claimable, execute: api.claimActivityPersonalReward },
    claim_space: { label: t("activity.claimSpaceReward"), available: canAct && Boolean(activity.space_reward_claimable), execute: api.claimActivitySpaceReward },
  };

  async function run(action: ActivityPageAction) {
    if (busy.current || !commands[action].available || !scope) return;
    if (action === "publish") { onPublish(); return; }
    busy.current = true;
    setWorking(true);
    try {
      const updated = await commands[action].execute(activity.key, scope);
      onUpdate(updated, action === "claim_personal" || action === "claim_space");
      const growth = (updated.rerun_growth ?? 0) - (activity.rerun_growth ?? 0);
      showToast(growth > 0 ? t("activity.rerun.exchanged", { count: growth }) : t("activity.operationComplete"), "success");
    } catch (error) {
      showToast(error instanceof Error ? error.message : t("common.saveFailed"), "error");
    } finally {
      busy.current = false;
      setWorking(false);
    }
  }

  function block(section: ActivityPageBlock, index: number) {
    const heading = local(section.title, section.title_en);
    const copy = local(section.body, section.body_en);
    const progress = section.kind === "progress" && (section.metric === "space"
      ? { value: activity.space_total, total: activity.target, label: t("activity.spaceForce") }
      : { value: activity.personal_event_count, total: activity.personal_event_target, label: t("activity.personalQuest") });
    return <section className="configured-activity-block" key={index}>
      {heading && <h3>{heading}</h3>}
      {section.kind === "image" && <img src={versionActivityImage(section.url, page?.revision)} alt={heading ?? ""} loading="lazy" decoding="async" referrerPolicy="no-referrer" />}
      {copy && <p>{copy}</p>}
      {progress && progress.total > 0 ? <div className="configured-activity-progress">
        <progress aria-label={heading ?? progress.label} max={progress.total} value={Math.min(progress.value, progress.total)} />
        <span>{Math.min(progress.value, progress.total)} / {progress.total}</span>
      </div> : null}
    </section>;
  }

  return <article className="configured-activity" data-activity-revision={page?.revision}>
    <header className="configured-activity-hero">
      {artwork && <img className="configured-activity-art" src={versionActivityImage(artwork, page?.revision)} alt="" decoding="async" referrerPolicy="no-referrer" />}
      <time>{formatActivityDateRange(activity.starts_at, activity.ends_at, language, t("activity.noTimeLimit"))}</time>
      {local(activity.summary, activity.summary_en) && <p>{local(activity.summary, activity.summary_en)}</p>}
    </header>
    {sections.filter(section => section.kind !== "rules").map(block)}
    {(page?.actions.length || rules.length) ? <footer>
      {page?.actions.map(action => <button className="secondary-button" key={action} disabled={working || !commands[action].available}
        onClick={() => void run(action)} type="button">{commands[action].label}</button>)}
      {rules.length ? <button className="ghost-button" type="button" onClick={() => setRulesOpen(true)}>{t("activity.rules")}</button> : null}
    </footer> : null}
    {rules.length ? <BottomSheet open={rulesOpen} onClose={() => setRulesOpen(false)} title={t("activity.rules")}>
      <div className="configured-activity-rules">{rules.map(block)}</div>
    </BottomSheet> : null}
  </article>;
}
