import type { ReportKind, ResearchProject, ResearchTask } from "./research";
import { reportKinds } from "./researchWorkbench.ts";

export function taskTemplate(project: ResearchProject, source: ResearchTask, today: string) {
  const active = new Set(project.members.map(member => member.id));
  const frequency: ReportKind | undefined = reportKinds.find(kind => source.reporting?.[kind]);
  const from = today < project.start ? project.start : project.end && today > project.end ? project.end : today;
  return {
    title: source.title,
    body: source.body,
    assignees: source.assignees.filter(id => active.has(id)),
    review: Boolean(source.requires_review),
    steps: (source.steps || []).map(({title},key) => ({title,key})),
    rules: frequency ? { [frequency]: { amount: 0 } } : {},
    range: { from, to: "" },
  };
}
