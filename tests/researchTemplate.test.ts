import test from 'node:test';
import assert from 'node:assert/strict';
import { taskTemplate } from '../src/lib/researchTemplate.ts';
import type { ResearchProject, ResearchTask } from '../src/lib/research.ts';

const source = {
  id: "old", title: "A", body: "Write", assignees: [2,7], status: "archived",
  start: "2024-01-02", end: "2024-02-01", deadline_alert: true, requires_review: true,
  reporting: {weekly:{amount:4, reward_type:"gold"}},
  progress: [{id:"old-report",user_id:7,body:"private",created_at:"2024-01-03"}],
  steps:[{id:"old-step",title:"Collect",done:true,changed_by:7}],
} satisfies ResearchTask;
const project = {start:"2025-01-01",end:"2026-04-24", members:[{id:2}]} as ResearchProject;

test("reusing a task carries the assignment and workflow without old work, former members or reward spending", () => {
  const form = taskTemplate(project,source,"2026-01-15");
  assert.deepEqual(form, {title:"A", body:"Write", assignees:[2], review:true, steps:[{title:"Collect",key:0}],
    rules:{weekly:{amount:0}},range:{from:"2026-01-15",to:""}});
  assert.equal(source.reporting.weekly.amount,4);
});

test("an unreported task starts within the project window and stays free of report obligations", () => {
  const original = {...source, reporting:undefined, steps:undefined};
  assert.deepEqual(taskTemplate(project,original,"2024-01-01").range,{from:project.start,to:""});
  const late = taskTemplate(project,original,"2026-07-11");
  assert.equal(late.range.from,project.end);
  assert.deepEqual(late.rules,{});
  assert.deepEqual(late.steps,[]);
});
