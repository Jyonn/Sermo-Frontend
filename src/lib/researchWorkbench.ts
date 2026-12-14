import type { ReportKind, ResearchProgress, ResearchProject, ResearchTask } from "./research";

export const reportKinds = ["daily", "weekly", "monthly"] as const;

export function researchToday() {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Shanghai" }).format(new Date());
}

export function taskPhase(task: ResearchTask, today: string) {
  if (task.status === "archived") return "archived";
  if (task.end && task.end < today) return "overdue";
  return task.start > today ? "upcoming" : "active";
}

const phaseOrder = { overdue: 0, active: 1, upcoming: 2, archived: 3 };

export function researchTaskOrder(tasks: ResearchTask[], today: string) {
  return [...tasks].sort((a, b) => {
    const first = taskPhase(a, today);
    const second = taskPhase(b, today);
    return phaseOrder[first] - phaseOrder[second] ||
      (first === "upcoming" ? a.start.localeCompare(b.start) : (a.end ?? "9999").localeCompare(b.end ?? "9999"));
  });
}

export function researchDate(date: string, language: string) {
  return new Intl.DateTimeFormat(language, { month: "short", day: "numeric" }).format(new Date(date + "T12:00:00"));
}

export function reportForMember(task: ResearchTask, kind: ReportKind, period: string | undefined, userId: number) {
  const matches = (entry: { user_id: number; report_kind?: ReportKind; period_start?: string }) =>
    Boolean(period) && entry.user_id === userId && entry.report_kind === kind && entry.period_start === period;
  return {
    report: task.progress.find(matches),
    removed: task.removed_report_submissions?.some(matches) ?? false,
  };
}

export function researchReportRoster(project: ResearchProject, task: ResearchTask, kind: ReportKind) {
  const period = project.workflow?.report_periods[kind];
  return project.members.filter(member => !member.owner && task.assignees.includes(member.id)).map(member => ({
    member,
    ...reportForMember(task, kind, period, member.id),
  }));
}

export function latestResearchUpdates(project: ResearchProject, userId?: number) {
  const updates = project.tasks.flatMap(task => task.progress
    .filter(entry => !entry.reply_to)
    .map(entry => ({ task, entry })));
  const recent = updates.filter(({ task, entry }) => !userId || task.assignees.includes(userId) || entry.user_id === userId);
  return (recent.length ? recent : updates)
    .sort((a, b) => Date.parse(b.entry.created_at) - Date.parse(a.entry.created_at))
    .slice(0, 5);
}

export function researchExcerpt(entry: Pick<ResearchProgress, "body">) {
  return entry.body
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/^\s{0,3}(?:#{1,6}|>|[-*+]|\d+[.)])\s+/gm, "")
    .replace(/(\*\*|__|`{1,3})/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** One roster for both the dashboard counts and the meeting notes. */
export function researchBrief(project: ResearchProject, today: string) {
  const active = project.status === "active" && project.workflow ? project.tasks : [];
  const batches = active.flatMap(task => {
    const kind = reportKinds.find(k => task.reporting?.[k]);
    if (!kind || taskPhase(task, today) !== "active") return [];
    const roster = researchReportRoster(project, task, kind);
    const pending = roster.filter(person => !person.report && !person.removed);
    const submitted = roster.filter(person => person.report || person.removed);
    return roster.length ? [{ task, kind, pending, submitted, total: roster.length }] : [];
  }).sort((a,b) => b.pending.length - a.pending.length);
  const members = new Map(project.members.map(person => [person.id, person]));
  const questions = active.flatMap(task => task.status === "archived" ? [] : task.progress.flatMap(entry => {
    const target = entry.response_to && members.get(entry.response_to);
    const author = members.get(entry.user_id);
    return target && author && !entry.resolved_at ? [{ task, entry, target, author }] : [];
  })).sort((a,b) => a.entry.created_at.localeCompare(b.entry.created_at));
  const total = batches.reduce((sum, batch) => sum + batch.total, 0);
  const done = batches.reduce((sum, batch) => sum + batch.submitted.length, 0);
  return { batches, questions, done, total };
}

export function briefExcerpt(entry: ResearchProgress) {
  const text = Array.from(researchExcerpt(entry));
  return text.length > 160 ? text.slice(0, 160).join("") + "…" : text.join("");
}
