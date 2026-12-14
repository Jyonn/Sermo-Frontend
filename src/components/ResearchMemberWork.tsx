import type { ResearchMember, ResearchProject } from "../lib/research";
import { useI18n } from "../lib/language";
import { researchExcerpt, researchTaskOrder, researchToday } from "../lib/researchWorkbench";
import { ResearchTaskItem } from "./ResearchTaskItem";
import { SideDrawer } from "./SideDrawer";
import { SettingGroup, SettingRow } from "./SettingRow";
import { UserAvatar } from "./UserAvatar";

export function ResearchMemberWork({ project, member, manage, open, close, busy }: {
  project: ResearchProject; member: ResearchMember; busy: boolean;
  manage?: (action: "transfer" | "remove") => void;
  open: (taskId: string, progressId?: string) => void;
  close: () => void;
}) {
  const { t, language } = useI18n();
  const today = project.workflow?.report_periods.daily || researchToday();
  const tasks = researchTaskOrder(project.tasks.filter(task => task.status === "active" && task.assignees.includes(member.id)), today);
  const updates = project.tasks.flatMap(task => task.progress.filter(row => row.user_id === member.id).map(row => ({task, row})))
    .sort((a,b) => Date.parse(b.row.created_at) - Date.parse(a.row.created_at)).slice(0, 5);
  const time = new Intl.DateTimeFormat(language, { month: "short", day: "numeric" });
  return <SideDrawer open showTitle historyKey="research-member-work" title={member.name} onClose={close} className="research-workflow-drawer">
    <div className="lab-member-work">
      <header>
        <UserAvatar className="chat-detail-member-avatar" name={member.name} uri={member.avatar_uri} cacheKey={member.avatar_cache_key} frame={member.avatar_frame_style}/>
        <div><small>{t(member.owner ? "research.owner" : "lab.activeMember")}</small>
          <h3>{t("lab.workOf", {name: member.name})} · {tasks.length}</h3></div>
      </header>
      {tasks.map(task => <ResearchTaskItem key={task.id} members={project.members} task={task} today={today} onClick={() => open(task.id)} />)}
      {!tasks.length && <p className="research-muted">{t("lab.noAssignments")}</p>}
      {updates.length > 0 && <>
        <h3>{t("lab.memberRecent")}</h3>
        {updates.map(({task, row}) => <button type="button" className="lab-member-update" key={row.id} onClick={() => open(task.id, row.id)}>
          <b>{task.title}</b><time dateTime={row.created_at}>{time.format(new Date(row.created_at))}</time>
          <span>{researchExcerpt(row)}</span>
        </button>)}
      </>}
      {manage && !member.owner && <SettingGroup>
        <SettingRow title={t("research.transferOwner")} disabled={busy} onClick={() => manage("transfer")} />
        {project.status === "active" && <SettingRow title={t("research.remove")} tone="danger" disabled={busy} onClick={() => manage("remove")} />}
      </SettingGroup>}
    </div>
  </SideDrawer>;
}
