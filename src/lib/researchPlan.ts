import type { ResearchMilestone, ResearchProject, ResearchTask } from "./research";

export type PlanEntry =
  | { type: "flag"; date: string; flag: ResearchMilestone }
  | { type: "start" | "due"; date: string; task: ResearchTask };

export function planEntries(project: ResearchProject, user?: number) {
  const entries: PlanEntry[] = [];
  for (const task of project.tasks) {
    if (task.status !== "active" || (user && !task.assignees.includes(user))) continue;
    if (task.start !== task.end) entries.push({ type: "start", date: task.start, task });
    if (task.end) entries.push({ type: "due", date: task.end, task });
  }
  for (const flag of project.workflow?.milestones ?? []) {
    entries.push({ type: "flag", date: flag.date, flag });
  }
  const order = { flag: 0, due: 1, start: 2 };
  return entries.sort((a, b) => a.date.localeCompare(b.date) || order[a.type] - order[b.type]);
}

export function monthStart(day: string, offset = 0) {
  const month = new Date(day.slice(0, 7) + "-01T12:00Z");
  month.setUTCMonth(month.getUTCMonth() + offset);
  return month.toISOString().slice(0, 10);
}

// Monday first. Use calendar dates throughout, including in time zones west of UTC.
export function monthGrid(day: string) {
  const first = new Date(monthStart(day) + "T12:00Z");
  const last = new Date(monthStart(day, 1) + "T12:00Z");
  const pad = (first.getUTCDay() + 6) % 7;
  last.setUTCDate(0);
  const length = Math.ceil((pad + last.getUTCDate()) / 7) * 7;
  first.setUTCDate(1 - pad);
  return Array.from({ length }, () => {
    const value = first.toISOString().slice(0, 10);
    first.setUTCDate(first.getUTCDate() + 1);
    return value;
  });
}
