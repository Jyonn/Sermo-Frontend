import { useState } from "react";
import type { ReportKind, ResearchProject, ResearchTask } from "../lib/research";
import { reportForMember, reportKinds, researchDate, researchReportRoster, researchTaskOrder, researchToday, taskPhase } from "../lib/researchWorkbench";
import { useI18n } from "../lib/language";
import { PageTabs } from "./PageTabs";
import { ResearchTaskItem } from "./ResearchTaskItem";
import { taskMatches, type DeskFilter } from "../lib/researchDesk";
import { ConfirmDialog } from "./ConfirmDialog";
import { showToast } from "../lib/toast";
import type { ResearchMutation } from "./ResearchWorkflow";
import { PlainAvatar } from "./UserAvatar";
import { SideDrawer } from "./SideDrawer";

export function ResearchTaskBrowser({ project, taskId, owner, userId, open, create }: {
  project: ResearchProject; taskId: string | null; owner: boolean; userId: number;
  open: (id: string) => void; create: () => void;
}) {
  const { t } = useI18n();
  const selected = project.tasks.find(task => task.id === taskId);
  const [ownership, setOwnership] = useState<"mine" | "all">(owner || (selected && !selected.assignees.includes(userId)) ? "all" : "mine");
  const [query, setQuery] = useState("");
  const [archiveOpen,setArchiveOpen] = useState(false);
  const today = project.workflow?.report_periods.daily || researchToday();
  const filter = query.trim();
  const [phase, setPhase] = useState<DeskFilter>("all");
  const filters: DeskFilter[] = ["all", "late", "soon", "response"];
  const visible = researchTaskOrder(project.tasks, today).filter(task => {
    if (ownership === "mine" && !task.assignees.includes(userId)) return false;
    return taskMatches(project, task, filter, "all", today);
  });
  const pool = visible.filter(task => task.status === "active");
  const working = pool.filter(task => taskMatches(project, task, "", phase, today));
  const archived = visible.filter(task => task.status === "archived");
  const render = (task: ResearchTask) => <ResearchTaskItem key={task.id} task={task} members={project.members}
    today={today} selected={taskId === task.id} onClick={() => {setArchiveOpen(false);open(task.id);}} />;
  return <aside className="research-task-browser">
    <div className="research-task-browser-controls">
      <header>
        <h2>{t("research.tasks")}</h2>
        {owner && project.status === "active" && <button className="ghost-button" type="button" onClick={create} aria-label={t("research.addTask")}>
          <span className="material-symbols-outlined" aria-hidden="true">add</span>{t("research.addTask")}
        </button>}
      </header>
      <PageTabs label={t("research.tasks")} value={ownership} onChange={setOwnership} items={[
        { value: "all", label: t("researchWorkbench.allTasks") }, { value: "mine", label: t("researchWorkbench.myTasks") },
      ]} />
      <label className="research-task-search">
        <span className="material-symbols-outlined" aria-hidden="true">search</span>
        <input type="search" placeholder={t("lab.find")} aria-label={t("lab.find")}
          value={query} onChange={event => setQuery(event.target.value)} />
      </label>
      <div className="lab-filters" role="group" aria-label={t("lab.filter")}>
        {filters.map(item => {
          const n = pool.filter(task => taskMatches(project, task, "", item, today)).length;
          return <button type="button" key={item} aria-pressed={phase === item} onClick={() => setPhase(item)}>
            {t(`lab.${item}`)} <span>{n}</span>
          </button>;
        })}
      </div>
    </div>
    {working.map(render)}
    {phase === "all" && archived.length > 0 && <button type="button" className="ghost-button research-open-task-archive" onClick={()=>setArchiveOpen(true)}>
      <span className="material-symbols-outlined" aria-hidden="true">archive</span>{t('researchChronelle.archiveTasks')} · {archived.length}
    </button>}
    <SideDrawer open={archiveOpen} showTitle title={t('researchChronelle.archiveTasks')} historyKey="research-task-archive"
      className="research-workflow-drawer" onClose={()=>setArchiveOpen(false)}>
      {archived.map(render)}
    </SideDrawer>
    {!working.length && <div className="research-task-browser-empty">
      <p>{t(phase !== "all" ? "lab.noMatches" : archived.length ? 'researchChronelle.noActiveTasks' : filter ? "researchWorkbench.noMatchingTask" : ownership === "mine" ? "researchWorkbench.nothingAssigned" : "research.noTasks")}</p>
      {(filter || phase !== "all") && <button className="ghost-button" type="button" onClick={() => { setPhase("all"); setQuery(""); }}>{t("common.clear")}</button>}
      {!filter && ownership === "mine" && <button className="ghost-button" type="button" onClick={() => setOwnership("all")}>{t("researchWorkbench.allTasks")}</button>}
    </div>}
  </aside>;
}

export function ResearchCurrentReport({ project, task, owner, userId, busy, mutate, onWrite, onOpen }: {
  busy: boolean; mutate: ResearchMutation;
  project: ResearchProject; task: ResearchTask; owner: boolean; userId: number;
  onWrite: (kind: ReportKind) => void; onOpen: (id: string) => void;
}) {
  const { t, language } = useI18n();
  const [confirm, setConfirm] = useState(false);
  const [showRoster, setShowRoster] = useState(false);
  const [rosterView, setRosterView] = useState<"all"|"waiting"|"submitted">("all");
  const [name, setName] = useState("");
  const workflow = project.workflow;
  const kind = reportKinds.find(rule => task.reporting?.[rule]);
  if (!workflow || !kind || project.status !== "active" || taskPhase(task, workflow.report_periods.daily) !== "active") return null;
  const start = workflow.report_periods[kind];
  const label = t(`researchFlow.${kind}`);
  const roster = owner ? researchReportRoster(project, task, kind) : [];
  const pending = roster.filter(row => !row.report && !row.removed);
  const reminded = task.reminded_on === workflow.report_periods.daily;
  const { report: myReport, removed: myReportRemoved } = reportForMember(task, kind, start, userId);
  if (owner ? roster.length === 0 : !workflow.reportable_task_ids.includes(task.id)) return null;
  const large = roster.length > 3;
  const done = roster.length - pending.length;
  const tally = t("researchWorkbench.reportTally", {done, total: roster.length});
  const list = large ? roster.filter(row => {
    const sent = Boolean(row.report || row.removed);
    return (rosterView === "all" || (rosterView === "submitted") === sent)
      && row.member.name.toLowerCase().includes(name.toLowerCase().trim());
  }) : roster;
  const people = <ul className="research-report-roster">
    {list.map(({ member, report, removed }) => <li key={member.id}>
      <PlainAvatar className="research-workbench-avatar" name={member.name} uri={member.avatar_uri} cacheKey={member.avatar_cache_key} />
      <strong>{member.name}</strong>
      {report ? <button className="research-inline-action" type="button" onClick={() => { setShowRoster(false); onOpen(report.id); }}>{t("researchWorkbench.viewReport")}</button>
        : <span className="research-muted">{t(removed ? "researchWorkbench.reportBodyRemoved" : "researchWorkbench.notSubmitted")}</span>}
    </li>)}
  </ul>;
  return <section className="research-current-report">
    <header>
      <div><h3>{t("researchWorkbench.currentReport", { kind: label })}</h3>
        <small><time dateTime={start}>{researchDate(start, language)}</time></small>
      </div>
      {owner ? large ? <button type="button" className="research-inline-action lab-open-roster"
        onClick={() => { setRosterView("all"); setName(""); setShowRoster(true); }}>{tally}
        <span className="material-symbols-outlined" aria-hidden="true">chevron_right</span>
      </button> : <span className="research-report-tally">{tally}</span>
        : myReport ? <button type="button" className="ghost-button" onClick={() => onOpen(myReport.id)}>{t("researchWorkbench.viewReport")}</button>
        : myReportRemoved ? <span className="research-muted">{t("researchWorkbench.reportBodyRemoved")}</span>
        : <button type="button" className="button" onClick={() => onWrite(kind)}>{t("researchFlow.writeReport", { kind: label })}</button>}
    </header>
    {owner && (large ? <>
      <progress className="lab-report-meter" value={done} max={roster.length} aria-label={tally} />
      <SideDrawer requireOpen open={showRoster} showTitle historyKey="research-roster" className="research-workflow-drawer"
        title={t("researchWorkbench.currentReport", {kind:label})} onClose={() => setShowRoster(false)}>
        <div className="lab-picker-list">
          <p>{researchDate(start,language)} · {tally}</p>
          <label className="research-task-search">
            <span className="material-symbols-outlined" aria-hidden="true">search</span>
            <input type="search" value={name} onChange={e => setName(e.target.value)}
              placeholder={t("research.searchMembers")} aria-label={t("research.searchMembers")}/>
          </label>
          <div className="lab-filters">
            {([["all", t("lab.all"), roster.length], ["waiting", t("researchWorkbench.notSubmitted"), pending.length],
              ["submitted", t("lab.submitted"), done]] as const).map(([id, label, count]) =>
              <button type="button" key={id} aria-pressed={id === rosterView} onClick={() => setRosterView(id)}>{label} <span>{count}</span></button>)}
          </div>
          {people}
          {!list.length && <p role="status">{t("lab.noMatches")}</p>}
        </div>
      </SideDrawer>
    </> : people)}
    {pending.length > 0 && <div className="lab-remind">
      <button type="button" className="research-inline-action" disabled={reminded || busy} onClick={() => setConfirm(true)}>
        <span className="material-symbols-outlined" aria-hidden="true">{reminded ? "done_all" : "notifications_active"}</span>
        {reminded ? t("lab.reminded") : t("lab.remind", { count: pending.length })}
      </button>
      <ConfirmDialog className="lab-confirm" open={confirm} title={t("lab.reminderTitle", { kind: label })} description={t("lab.reminderHint")}
        confirmLabel={t("lab.sendReminder")} busy={busy} onClose={() => setConfirm(false)}
        onConfirm={async () => {
          const ok = await mutate({ action: "report_reminder", task_id: task.id });
          setConfirm(false);
          showToast(t(ok ? "lab.sent" : "research.changedRetry"), ok ? "success" : "error");
        }}>
        <p className="lab-remind-names">{pending.map(row => row.member.name).join(" · ")}</p>
      </ConfirmDialog>
    </div>}
  </section>;
}
