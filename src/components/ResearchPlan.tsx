import { useEffect, useMemo, useRef } from "react";
import type { ResearchProject } from "../lib/research";
import { useI18n } from "../lib/language";
import { monthStart, monthGrid, planEntries, type PlanEntry } from "../lib/researchPlan";
import { researchToday } from "../lib/researchWorkbench";
import { Markdown } from "./ResearchMarkdown";
import "./ResearchPlan.css";

export type PlanSelection = { day?: string; mine?: boolean; flag?:string };

export function ResearchPlan({ project, userId, value, change, open }: {
  project: ResearchProject; userId: number; value: PlanSelection; change: (value: PlanSelection) => void; open: (id: string) => void;
}) {
  const { t, language } = useI18n();
  const today = project.workflow?.report_periods.daily || researchToday();
  const mine = value.mine ?? !project.members.some(row => row.id === userId && row.owner);
  const entries = useMemo(() => planEntries(project, mine ? userId : undefined), [project, mine, userId]);
  const day = value.day || today;
  const month = monthStart(day);
  const days = monthGrid(month);
  const byDay = new Map<string, PlanEntry[]>();
  for (const row of entries) {
    if (!byDay.has(row.date)) byDay.set(row.date, []);
    byDay.get(row.date)!.push(row);
  }
  const dayFormat = new Intl.DateTimeFormat(language, { timeZone: "UTC", month: "short", day: "numeric", weekday: "short" });
  const monthFormat = new Intl.DateTimeFormat(language, { timeZone: "UTC", month: "long", year: "numeric" });
  const weekday = new Intl.DateTimeFormat(language, { timeZone: "UTC", weekday: "narrow" });
  const formatDay = (date: string) => dayFormat.format(new Date(date + "T12:00Z"));
  const future = [...byDay.keys()].filter(date => date > day);
  const previous = [...byDay.keys()].filter(date => date < day).pop();
  const shown = [day, ...future.slice(0, 3)];
  const focused = useRef<HTMLDetailsElement>(null);
  useEffect(()=>{
    if (!value.flag) return;
    const frame=requestAnimationFrame(()=>focused.current?.scrollIntoView({block:"nearest"}));
    return ()=>cancelAnimationFrame(frame);
  },[value.flag]);
  function choose(date: string) { change({ mine:value.mine, day:date }); }
  function move(offset: number) {
    const dest = monthStart(day, offset);
    choose([...byDay.keys()].find(date => date.slice(0, 7) === dest.slice(0, 7)) ?? dest);
  }
  return <section className="lab-plan">
    <div className="lab-plan-month">
      <header>
        <h2>{monthFormat.format(new Date(month + "T12:00Z"))}</h2>
        <button type="button" className="material-symbols-outlined" onClick={() => move(-1)} aria-label={t("lab.prevMonth")}>chevron_left</button>
        <button type="button" onClick={() => choose(today)}>{t("lab.today")}</button>
        <button type="button" className="material-symbols-outlined" onClick={() => move(1)} aria-label={t("lab.nextMonth")}>chevron_right</button>
      </header>
      <div className="lab-plan-grid">
        {days.slice(0, 7).map(date => <small key={date}>{weekday.format(new Date(date + "T12:00Z"))}</small>)}
        {days.map(date => {
          const items = byDay.get(date) || [];
          return <button type="button" key={date} aria-label={t("lab.events", {day: formatDay(date), count: items.length})}
            aria-pressed={day === date} aria-current={date === today ? "date" : undefined}
            data-muted={!date.startsWith(month.slice(0, 7))} onClick={() => choose(date)}>
            {Number(date.slice(-2))}
            <span aria-hidden="true">{[...new Set(items.map(row => row.type))].map(type => <i key={type} data-kind={type} />)}</span>
          </button>;
        })}
      </div>
      <footer>
        <span data-kind="start">{t("lab.start")}</span>
        <span data-kind="due">{t("lab.due")}</span>
        <span data-kind="flag">{t("researchFlow.milestone")}</span>
        <button type="button" aria-pressed={mine} onClick={() => change({...value, mine: !mine})}>
          <span className="material-symbols-outlined" aria-hidden="true">{mine ? "check" : "filter_list"}</span>
          {t("researchWorkbench.myTasks")}
        </button>
      </footer>
    </div>
    <div className="lab-plan-list" aria-live="polite">
      {shown.map(date => <section key={date}>
        <h3>{formatDay(date)}{date === today && <em>{t("lab.today")}</em>}</h3>
        {!byDay.has(date) && <p>{t("lab.freeDay")}</p>}
        {byDay.get(date)?.map(entry => entry.type === "flag"
          ? <details key={entry.flag.id} ref={entry.flag.id===value.flag ? focused : undefined} open={entry.flag.id===value.flag || undefined}><summary><small data-kind="flag">{t("researchFlow.milestone")}</small>
            <b>{entry.flag.title}</b><span className="material-symbols-outlined" aria-hidden="true">expand_more</span></summary>
            <Markdown body={entry.flag.body || formatDay(date)} /></details>
          : <button type="button" data-task-anchor={`plan:${date}:${entry.task.id}`} onClick={() => open(entry.task.id)} key={entry.task.id}>
            <small data-kind={entry.type}>{t(entry.type === "due" ? "lab.due" : "lab.start")}</small>
            <span><b>{entry.task.title}</b><small>{project.members.filter(m => entry.task.assignees.includes(m.id)).map(m => m.name).join(" · ")}</small></span>
            <span className="material-symbols-outlined" aria-hidden="true">chevron_right</span></button>)}
      </section>)}
      <nav>
        {previous && <button type="button" onClick={() => choose(previous)}>‹ {t("lab.prevPlan")}</button>}
        {future.length > 3 && <button type="button" onClick={() => choose(future[3])}>{t("lab.nextPlan")} ›</button>}
      </nav>
    </div>
  </section>;
}
