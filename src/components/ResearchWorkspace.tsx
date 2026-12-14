import { ConfirmDialog } from "./ConfirmDialog";
import { useInvitationDate } from "./InvitationDetails";
import {useState} from 'react';
import { useI18n } from "../lib/language";
import { latestResearchUpdates, researchDate, researchExcerpt, researchTaskOrder, researchToday, taskPhase } from "../lib/researchWorkbench";
import type { ResearchInvitation, ResearchProject, ResearchSummary, ResearchTodo } from "../lib/research";
import { ResearchAgenda, ReportReview } from "./ResearchAgenda";
import { StepMeter } from "./ResearchSteps";
import { QuietState } from "./BoundaryState";
import { MemberAvatarStack } from "./MemberAvatarStack";
import { Markdown } from "./ResearchMarkdown";
import { ResearchTimeline, type ResearchMutation } from "./ResearchWorkflow";
import { PlainAvatar } from "./UserAvatar";
import { SideDrawer } from "./SideDrawer";

type InvitationProps = {
  invitations: ResearchInvitation[];
  busy: boolean;
  respond: (id: number, join: boolean) => Promise<void>;
};

function IncomingInvitations({ invitations, respond, busy }: InvitationProps) {
  const { t } = useI18n();
  const date = useInvitationDate();
  const [all, setAll] = useState(false);
  const [declining, setDeclining] = useState<number>();
  const row = invitations.find(item => item.id === declining);
  if (!invitations.length) return null;
  return <section className="lab-queue lab-invitations">
    <header><h2>{t("research.invitation")} · {invitations.length}</h2>
      {invitations.length > 3 && <button type="button" className="research-inline-action" onClick={() => setAll(!all)}>
        {t(all ? "lab.less" : "lab.more")}</button>}
    </header>
    <p>{t("lab.joinHint")}</p>
    {invitations.slice(0, all ? undefined : 3).map(item => <article key={item.id}>
      <div><strong>{item.title}</strong>
        <small>{t("submission.invitedBy", { name: item.inviter })} · {t("submission.validUntil", { date: date.deadline(item.expires_at) })}</small>
      </div>
      <footer>
        <button disabled={busy} className="ghost-button" type="button" onClick={() => setDeclining(item.id)}>{t("lab.decline")}</button>
        <button disabled={busy} className="button" type="button" onClick={() => void respond(item.id, true)}>{t("lab.join")}</button>
      </footer>
    </article>)}
    <ConfirmDialog open={!!row} busy={busy} title={t("lab.declineProject")}
      description={row ? t("lab.declineHint", { title: row.title }) : ""} confirmLabel={t("lab.decline")}
      onClose={() => setDeclining(undefined)}
      onConfirm={() => { if (row) void respond(row.id, false).finally(() => setDeclining(undefined)); }} />
  </section>;
}

export function ResearchHome({ projects, selected, open, openWork, create, ...incoming }: InvitationProps & {
  projects: ResearchSummary[]; openWork: (project: number, todo: string) => void; selected?: number | null; open: (id: number) => void; create: () => void;
}) {
  const { t, language } = useI18n();
  const [query, setQuery] = useState("");
  const [showWork, setShowWork] = useState(false);
  const [archiveOpen,setArchiveOpen]=useState(false);
  if (!projects.length && !incoming.invitations.length) return <div className="research-home-scroll">
    <QuietState icon="science" title={t("research.empty")} description={t("lab.firstProject")}
      action={<button type="button" className="button" onClick={create}>{t("research.create")}</button>} />
  </div>;

  const filtered=projects.filter(item=>item.title.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
  const active=filtered.filter(project=>project.status==='active');
  const archived=filtered.filter(project=>project.status==='archived');
  const queue = active.flatMap(project => (project.pending ?? []).map(item => ({project, item})));
  const projectRows=(rows:ResearchSummary[],onOpen:(id:number)=>void)=><div className="research-project-list">
          {rows.map(project => <button type="button" className="research-directory-row" key={project.id}
            aria-current={selected === project.id ? "page" : undefined} onClick={() => onOpen(project.id)}>
            <span className="lab-directory-icon material-symbols-outlined" aria-hidden="true">{project.owner ? "school" : "science"}</span>
            <span className="lab-directory-copy"><strong>{project.title}</strong><small>
              {project.status === "active" && project.active_tasks !== undefined ? <>
                {t(project.owner ? "lab.manageCount" : "lab.mineCount", { count: project.active_tasks })}
                {!!project.todo_count && <span>{t("lab.headline", {count:project.todo_count})}</span>}
                {!!project.overdue ? <b>{t("lab.lateCount", { count: project.overdue })}</b> :
                  project.next_due && <span>{t("lab.nextDue", { day: researchDate(project.next_due, language) })}</span>}
              </> : <>{researchDate(project.start, language)} · {project.end ? researchDate(project.end, language) : t("research.openEnd")}</>}
            </small></span>
            <span className="material-symbols-outlined" aria-hidden="true">chevron_right</span>
          </button>)}
  </div>;
  return <div className="research-home-scroll research-project-directory">
    <IncomingInvitations {...incoming} />
    {projects.length > 4 && <label className="research-task-search lab-directory-search">
      <span className="material-symbols-outlined" aria-hidden="true">search</span>
      <input type="search" value={query} placeholder={t("lab.findProject")} aria-label={t("lab.findProject")} onChange={e => setQuery(e.target.value)} />
    </label>}
    {queue.length > 0 && <section className="lab-queue">
      <header><h2>{t("lab.myWork")}</h2>
        {queue.length > 3 && <button type="button" className="research-inline-action" onClick={() => setShowWork(!showWork)}>
          {t(showWork ? "lab.less" : "lab.more")}</button>}
      </header>
      {queue.slice(0, showWork ? undefined : 3).map(({ project, item }) =>
        <button className="research-workbench-row" type="button" key={project.id + ":" + item.id}
          onClick={() => openWork(project.id, item.id)}>
          <span className="research-workbench-glyph material-symbols-outlined" aria-hidden="true">
            {item.kind === "review" || item.kind === "revise" ? "fact_check" : item.kind === "response" ? "reply" : item.kind === "reimbursement" ? "receipt_long" : "edit_note"}
          </span>
          <span className="research-workbench-copy"><strong>{item.title}</strong>
            <small>{project.title} · {item.kind === "response" ? t("researchWorkbench.replyAction")
              : item.kind === "review" || item.kind === "revise" ? t(`lab.${item.kind}Work`)
              : item.kind === "reimbursement" ? t(project.owner ? "researchWorkbench.reviewClaim" : "researchWorkbench.updateClaim")
              : t("researchFlow.writeReport", {kind:t(`researchFlow.${item.kind}`)})}</small></span>
          <span className="material-symbols-outlined research-workbench-arrow" aria-hidden="true">chevron_right</span>
        </button>)}
    </section>}
    {!!projects.length && <section className="research-directory-section">
      <div className="research-archive-heading"><h2>{t('research.active')} <span>{active.length}</span></h2>
        {archived.length>0&&<button className="ghost-button" type="button" onClick={()=>setArchiveOpen(true)}>
          <span className="material-symbols-outlined" aria-hidden="true">archive</span>{t('researchChronelle.archiveProjects')} · {archived.length}
        </button>}
      </div>
      {active.length?projectRows(active,open):<QuietState icon="science" title={t(query ? 'lab.noMatches' : 'researchChronelle.noActiveProjects')}/>}
    </section>}
    <SideDrawer open={archiveOpen} showTitle title={t('researchChronelle.archiveProjects')} historyKey="research-project-archive"
      className="research-workflow-drawer" onClose={()=>setArchiveOpen(false)}>
      {projectRows(archived,id=>{setArchiveOpen(false);open(id);})}
    </SideDrawer>
  </div>;
}

export type OverviewSelection = { day?: string; todos?: boolean; batches?: boolean };

export function ResearchOverview({
  selection, select,
  project, owner, userId, openMembers, openTasks, openTask, openTodo, createTask, invite, openResources, mutate,
}: {
  selection: OverviewSelection; select: (value: OverviewSelection) => void;
  project: ResearchProject; owner: boolean; userId: number; openMembers: () => void; openTasks: () => void;
  openTask: (id: string, progressId?: string) => void; openTodo: (todo: ResearchTodo) => void;
  createTask: () => void; invite: () => void; openResources: () => void; mutate: ResearchMutation;
}) {
  const { t, language } = useI18n();
  const today = project.workflow?.report_periods.daily || researchToday();
  const allTodos = selection.todos;
  const todos = project.workflow?.todos ?? [];
  const upcoming = researchTaskOrder(project.tasks, today)
    .filter(task => task.status === "active" && (owner || task.assignees.includes(userId))).slice(0, 4);
  const updates = latestResearchUpdates(project, owner ? undefined : userId);
  const editable = owner && project.status === "active";
  const fresh = !project.tasks.length && project.status === "active";
  const inviteFirst = fresh && editable && project.members.length === 1;
  const pendingCount = project.pending_invitee_ids?.length || 0;
  const milestone = project.workflow?.milestones ?? [];
  const names = new Map(project.members.map(member => [member.id, member]));

  return <div className="research-overview research-workbench">
    <header className="research-workbench-head lab-heading">
      <div>
        <span className="research-workbench-date"><time dateTime={today}>{researchDate(today, language)}</time>
          <span className={`research-status is-${project.status}`}>{t(`research.${project.status}`)}</span>
        </span>
        <h2>{todos.length ? t("lab.headline", { count: todos.length }) : t(owner ? "researchWorkbench.mentorWork" : "researchWorkbench.studentWork")}</h2>
      </div>
      <button type="button" className={editable ? "button" : "ghost-button"} onClick={inviteFirst ? invite : editable ? createTask : fresh ? openResources : openTasks}>
        <span className="material-symbols-outlined" aria-hidden="true">{inviteFirst ? "person_add" : editable ? "add" : fresh ? "folder_open" : "checklist"}</span>
        {t(inviteFirst ? "lab.inviteTeam" : editable ? "research.addTask" : fresh ? "resources.title" : "researchWorkbench.viewTasks")}
      </button>
    </header>

    {project.status === "archived" && <p className="research-workbench-empty">{t("researchWorkbench.archivedWorkspace")}</p>}
    <div className="research-workbench-columns">
      <div className="research-workbench-main">
        {todos.length > 0 && <section className="research-workbench-section lab-todos" aria-label={t("researchWorkbench.actions")}>
          <div className="research-workbench-list">
            {todos.slice(0, allTodos ? undefined : 4).map(todo => {
              const kind = todo.kind;
              const label = kind === "response" ? t("researchWorkbench.replyAction")
                : kind === "review" || kind === "revise" ? t(`lab.${kind}Work`)
                : kind === "reimbursement" ? t(owner ? "researchWorkbench.reviewClaim" : "researchWorkbench.updateClaim")
                : t("researchFlow.writeReport", { kind: t(`researchFlow.${kind}`) });
              const icon = kind === "review" || kind === "revise" ? "fact_check" : kind === "response" ? "reply" : kind === "reimbursement" ? "receipt_long" : "edit_note";
              return <button className="research-workbench-row research-todo-row" data-kind={kind} data-task-anchor={`todo:${kind}:${todo.id}`} type="button" key={todo.id} onClick={() => openTodo(todo)}>
                <span className="research-workbench-glyph material-symbols-outlined" aria-hidden="true">{icon}</span>
                <span className="research-workbench-copy"><strong>{todo.title}</strong>
                  {todo.body ? <small>{todo.kind === "review" && todo.user_id && <b>{names.get(todo.user_id)?.name} · </b>}{researchExcerpt({ body: todo.body })}</small>
                    : todo.period_start && <small>{researchDate(todo.period_start, language)}</small>}
                </span>
                <span className="research-workbench-row-action">{label}<span className="material-symbols-outlined" aria-hidden="true">chevron_right</span></span>
              </button>;
            })}
          </div>
          {todos.length > 4 && <button type="button" className="research-inline-action" onClick={() => select({ ...selection, todos: !allTodos })}>
            {t(allTodos ? "lab.less" : "lab.more")}</button>}
        </section>}
        {owner && <ReportReview project={project} today={today} open={openTask}
          all={!!selection.batches} setAll={batches => select({ ...selection, batches })} />}
        {fresh ? <section className="research-workbench-section lab-starter">
          <h3>{t("research.description")}</h3>
          {project.description && <Markdown body={project.description} />}
          <p>{t(!owner ? "lab.awaitAssignment" : !inviteFirst ? "lab.firstAssignment" : pendingCount ? "lab.awaitMembers" : "lab.startTeam", { count: pendingCount })}</p>
          <div className="research-workbench-list">
            {inviteFirst && <button type="button" className="research-workbench-row" onClick={createTask}>
              <span className="material-symbols-outlined research-workbench-glyph" aria-hidden="true">edit_note</span>
              <span className="research-workbench-copy"><strong>{t("lab.planFirst")}</strong><small>{t("lab.planFirstHint")}</small></span>
              <span className="research-workbench-arrow material-symbols-outlined" aria-hidden="true">chevron_right</span>
            </button>}
            {editable && <button type="button" className="research-workbench-row" onClick={openResources}>
              <span className="material-symbols-outlined research-workbench-glyph" aria-hidden="true">folder_open</span>
              <span className="research-workbench-copy"><strong>{t("resources.title")}</strong><small>{t("lab.addReadings")}</small></span>
              <span className="research-workbench-arrow material-symbols-outlined" aria-hidden="true">chevron_right</span>
            </button>}
          </div>
        </section> : <section className="research-workbench-section lab-updates">
          <h3>{t("researchWorkbench.recentUpdates")}</h3>
          {updates.length ? <div className="research-workbench-list">
            {updates.map(({ task, entry }) => {
              const author = names.get(entry.user_id);
              return <button type="button" className="research-workbench-row" key={entry.id} data-task-anchor={`update:${entry.id}`} onClick={() => openTask(task.id, entry.id)}>
                <PlainAvatar className="research-workbench-avatar" name={author?.name || String(entry.user_id)} uri={author?.avatar_uri} cacheKey={author?.avatar_cache_key} />
                <span className="research-workbench-copy">
                  <strong>{task.title}</strong><span>{researchExcerpt(entry)}</span>
                  <small>{[author?.name, entry.report_kind ? t(`researchFlow.${entry.report_kind}`) : undefined,
                    new Intl.DateTimeFormat(language, { month: "short", day: "numeric", timeZone: "Asia/Shanghai" }).format(new Date(entry.created_at))]
                    .filter(Boolean).join(" · ")}</small>
                </span>
                <span className="material-symbols-outlined research-workbench-arrow" aria-hidden="true">chevron_right</span>
              </button>;
            })}
          </div> : <p className="research-workbench-empty">{t("researchWorkbench.noUpdates")}</p>}
        </section>}
      </div>

      <aside className="research-workbench-side">
        <ResearchAgenda project={project} today={today} userId={owner ? undefined : userId} open={openTask}
          choice={selection.day} select={day => select({ ...selection, day })} />
        {!fresh && <section className="research-workbench-section">
          <header className="lab-next-heading"><h3>{t("researchWorkbench.nextTasks")}</h3>
            <button type="button" className="research-inline-action" onClick={openTasks}>{t("lab.all")}
            <span className="material-symbols-outlined" aria-hidden="true">chevron_right</span></button></header>
          {upcoming.length ? <div className="research-workbench-list">
            {upcoming.map(task => <button className="research-workbench-row research-workbench-deadline" type="button" key={task.id} data-task-anchor={`upcoming:${task.id}`} onClick={() => openTask(task.id)}>
              <span className="research-workbench-copy"><strong>{task.title}</strong>
                <StepMeter task={task} />
                <small data-phase={taskPhase(task, today)}>{t(`researchWorkbench.phase.${taskPhase(task, today)}`)}
                  {task.end && ` · ${researchDate(task.end, language)}`}</small>
              </span>
              <span className="material-symbols-outlined research-workbench-arrow" aria-hidden="true">chevron_right</span>
            </button>)}
          </div> : <p className="research-workbench-empty">{t(owner ? "researchWorkbench.noTasksYet" : "researchWorkbench.nothingAssigned")}</p>}
        </section>}

        {(milestone.length > 0 || editable) && <ResearchTimeline project={project} editable={editable} mutate={mutate} />}

        <section className="research-workbench-section">
          <h3>{t("research.team")}</h3>
          <div className="research-workbench-team">
            <MemberAvatarStack members={project.members.map(member => ({ id: member.id, name: member.name, uri: member.avatar_uri, cacheKey: member.avatar_cache_key }))}
              label={t("chat.memberCount", { count: project.members.length })} size={30} onClick={openMembers} />
            {editable && !inviteFirst && <button type="button" className="ghost-button" onClick={invite}>{t("research.invite")}</button>}
          </div>
          {!fresh && <button type="button" className="research-workbench-row research-workbench-resource" onClick={openResources}>
            <span className="material-symbols-outlined" aria-hidden="true">folder_open</span><strong>{t("resources.title")}</strong>
            <span className="material-symbols-outlined research-workbench-arrow" aria-hidden="true">chevron_right</span>
          </button>}
          {!fresh && project.description && <details className="research-workbench-description">
            <summary>{t("research.description")}</summary><Markdown body={project.description} />
          </details>}
        </section>
      </aside>
    </div>
  </div>;
}
