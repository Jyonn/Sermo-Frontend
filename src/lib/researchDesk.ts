import type { ResearchNotice, ResearchProject, ResearchTask } from "./research";

export function noticeDestination(item: ResearchNotice) {
  const params = new URLSearchParams({ project: String(item.project_id), notice: String(item.id) });
  if (item.task_id) params.set("task", item.task_id);
  if (item.progress_id) params.set("progress", item.progress_id);
  if (item.delivery_id) params.set("delivery", item.delivery_id);
  if (item.claim_id) params.set("claim", item.claim_id);
  if (item.resource_id) params.set("resource", String(item.resource_id));
  if (item.action === "report_reminder" && item.report_kind && item.period_start) {
    params.set("report", item.report_kind);
    params.set("period", item.period_start);
  }
  if (item.action === "milestone") {
    params.set("calendar", "1");
    if (item.milestone_id) params.set("milestone", item.milestone_id);
  }
  if (item.meeting_id) {
    params.set("calendar", "1");
    params.set("meeting", item.meeting_id);
  }
  if (!item.progress_id && ["award", "award_edit"].includes(item.action)) params.set("rewards", "1");
  if (["transfer", "join", "leave", "remove"].includes(item.action)) params.set("details", "1");
  return params;
}

export function dayOffset(day: string, count: number) {
  const value = new Date(day + "T12:00:00Z");
  value.setUTCDate(value.getUTCDate() + count);
  return value.toISOString().slice(0, 10);
}

export type DeskFilter = "all" | "late" | "soon" | "response";

export function taskMatches(project: ResearchProject, task: ResearchTask, query: string, filter: DeskFilter, today: string) {
  if (filter === "late" && (!task.end || task.end >= today)) return false;
  if (filter === "soon" && (!task.end || task.end < today || task.end > dayOffset(today, 6))) return false;
  if (filter === "response" && !project.workflow?.todos.some(row => row.task_id === task.id)) return false;
  const words = query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const names = project.members.filter(m => task.assignees.includes(m.id)).map(m => m.name);
  const haystack = [task.title, task.body, ...names, ...(task.steps ?? []).map(s => s.title)].join(" ").toLocaleLowerCase();
  return words.every(word => haystack.includes(word));
}

export function researchWeek(project: ResearchProject, today: string, memberId?: number) {
  const tasks = project.tasks.filter(task => task.status === "active" && (!memberId || task.assignees.includes(memberId)));
  return Array.from({ length: 7 }, (_, index) => {
    const day = dayOffset(today, index);
    const due = tasks.filter(task => task.end === day);
    const starts = tasks.filter(task => task.start === day && task.end !== day);
    const milestones = project.workflow?.milestones.filter(item => item.date === day) ?? [];
    return { day, due, starts, milestones, count: due.length + starts.length + milestones.length };
  });
}

export function stepProgress(task: ResearchTask) {
  const steps = task.steps ?? [];
  const done = steps.filter(item => item.done).length;
  return { done, total: steps.length };
}

export function reportOutline(headings: string[], task: ResearchTask, userId: number, period: string) {
  const localDay = new Intl.DateTimeFormat("sv-SE", {timeZone: "Asia/Shanghai"});
  const lines = (task.steps ?? []).filter(step => step.done && step.changed_by === userId && step.changed_at &&
    Number.isFinite(Date.parse(step.changed_at)) && localDay.format(new Date(step.changed_at)) >= period);
  return headings.map((heading, index) => "## " + heading + "\n" +
    (!index && lines.length ? lines.map(step => "- " + step.title).join("\n") : "- ")).join("\n\n");
}
