import { useState } from "react";
import { researchWeek } from "../lib/researchDesk";
import type { ResearchProject } from "../lib/research";
import { researchDate, researchBrief } from "../lib/researchWorkbench";
import { useI18n } from "../lib/language";
import { ResearchBrief } from "./ResearchBrief";
import { MemberAvatarStack } from "./MemberAvatarStack";

type AgendaProps = { project: ResearchProject; today: string; open: (id: string, progressId?: string) => void; userId?: number };

export function ResearchAgenda({ project, userId, today, open, choice, select }: AgendaProps & {
  choice?: string; select: (day: string) => void;
}) {
  const { t, language } = useI18n();
  const days = researchWeek(project, today, userId);
  const selected = days.find(day => day.day === choice) ?? days.find(day => day.count);
  if (!selected || project.status === "archived") return null;
  const weekday = new Intl.DateTimeFormat(language, { weekday: "short", timeZone: "UTC" });
  return <section className="lab-agenda">
    <header>
      <h3>{t("lab.sevenDays")}</h3>
      <span>{researchDate(today, language)} – {researchDate(days[6].day, language)}</span>
    </header>
    <div className="lab-days">
      {days.map(({day, count, due, starts, milestones}, index) => <button key={day} type="button"
        aria-label={t("lab.events", { day: researchDate(day, language), count })}
        aria-pressed={selected.day === day} onClick={() => select(day)}>
        <small>{index ? weekday.format(new Date(day + "T12:00Z")) : t("lab.today")}</small>
        <b>{Number(day.slice(-2))}</b>
        <span aria-hidden="true">
          {due.length > 0 && <i className="is-due" />}
          {starts.length > 0 && <i />}
          {milestones.length > 0 && <i className="is-flag" />}
        </span>
      </button>)}
    </div>
    <div className="lab-day-entries" key={selected.day} aria-live="polite">
      {!selected.count && <p>{t("lab.freeDay")}</p>}
      {selected.milestones.map(flag => <details key={flag.id}>
        <summary><small>{t("researchFlow.milestone")}</small><b>{flag.title}</b>
          <span className="material-symbols-outlined" aria-hidden="true">flag</span></summary>
        <p>{flag.body || researchDate(flag.date, language)}</p>
      </details>)}
      {[...selected.due, ...selected.starts].map(task => <button type="button" key={task.id} data-task-anchor={`day:${selected.day}:${task.id}`} onClick={() => open(task.id)}>
        <small data-due={task.end === selected.day}>{t(task.end === selected.day ? "lab.due" : "lab.start")}</small>
        <b>{task.title}</b><span className="material-symbols-outlined" aria-hidden="true">chevron_right</span>
      </button>)}
    </div>
  </section>;
}

export function ReportReview({ project, today, open, all, setAll }: AgendaProps & {
  all: boolean; setAll: (show: boolean) => void;
}) {
  const { t } = useI18n();
  const [briefOpen, setBriefOpen] = useState(false);
  const brief = researchBrief(project, today);
  const { batches, done, total } = brief;
  if (!total && !brief.questions.length) return null;
  return <section className="research-workbench-section lab-review">
    <header>
      <h3>{t(total ? "lab.review" : "lab.questions")}</h3>
      {total > 0 && <span>{t("lab.submissions", {done, total})}</span>}
      <button type="button" className="research-inline-action lab-brief-link" onClick={() => setBriefOpen(true)}>
        {t("lab.brief")}<span className="material-symbols-outlined" aria-hidden="true">chevron_right</span>
      </button>
    </header>
    {briefOpen && <ResearchBrief project={project} brief={brief} today={today} close={() => setBriefOpen(false)} open={open} />}
    <div className="research-workbench-list">
      {batches.slice(0, all ? undefined : 3).map(({task, kind, pending, total}) => <div key={task.id} className="lab-review-row">
        <button type="button" className="lab-review-open" data-task-anchor={`review:${task.id}`} onClick={() => open(task.id)}>
          <span><b>{task.title}</b><span>{total - pending.length}/{total}</span></span>
          <progress value={total - pending.length} max={total} aria-label={task.title} />
          <small>{t(`researchFlow.${kind}`)} · {pending.length ? t("lab.outstanding", { count: pending.length }) : t("lab.allDone")}</small>
        </button>
        {pending.length > 0 && <MemberAvatarStack members={pending.map(({member}) => ({
          id: member.id, name: member.name, uri: member.avatar_uri, cacheKey: member.avatar_cache_key,
        }))} label={t("lab.outstanding", {count:pending.length})} size={25} onClick={() => open(task.id)} />}
      </div>)}
    </div>
    {batches.length > 3 && <button type="button" className="research-inline-action" onClick={() => setAll(!all)}>
      {t(all ? "lab.less" : "lab.more")}</button>}
  </section>;
}
