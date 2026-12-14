import test from 'node:test';
import assert from 'node:assert/strict';
import type { ResearchProject, ResearchTask, ResearchNotice } from '../src/lib/research.ts';
import { dayOffset, noticeDestination, reportOutline, researchWeek, stepProgress, taskMatches } from '../src/lib/researchDesk.ts';
import { createResearchApi, type ResearchRequest } from '../src/lib/researchApi.ts';

const task: ResearchTask = {
  id: "a", title: "Model fit", body: "Run baseline", assignees: [2],
  start: "2026-12-28", end: "2027-01-03", progress: [], status: "active",
  steps: [
    { id: "p", title: "ablation", done: true, changed_at: "2026-12-27T16:01:00Z", changed_by: 2 },
    { id: "q", title: "old", done: true, changed_at: "2026-12-27T15:59:00Z", changed_by: 2 },
    { id: "r", title: "other", done: true, changed_at: "2026-12-29T12:00:00Z", changed_by: 3 },
    { id: "s", title: "hold", done: false },
  ]
};
const project = {
  members: [{ id: 2, name: "夏遥" }],
  tasks: [task, { ...task, id: "b", assignees: [3], end: task.start }, { ...task, id: "c", status: "archived" }],
  workflow: { milestones: [{id: "z", date: task.start}], todos: [{task_id: "a"}] }
} as ResearchProject;

test('seven days cross calendar years and only count a one-day task once', () => {
  const days = researchWeek(project, task.start);
  assert.deepEqual(days.map(day => day.count), [3,0,0,0,0,0,1]);
  assert.equal(days[6].day, task.end);
  assert.equal(researchWeek(project, task.start, 2)[0].count, 2);
  assert.equal(dayOffset("2028-03-01", -1), "2028-02-29");
});

test('assignees, task instructions and checklist are searched together and intersected with the quick filter', () => {
  assert.ok(taskMatches(project, task, "  夏遥   MODEl  abla BASE ", "soon", task.start));
  assert.ok(!taskMatches(project, task, " missing ", "all", task.start));
  assert.ok(taskMatches(project, task, "", "response", task.start));
  assert.ok(!taskMatches(project, task, "", "late", task.end!));
  assert.ok(taskMatches(project, task, "", "late", "2027-01-04"));
  assert.ok(!taskMatches(project, {...task, end:null}, "", "soon", task.start));
});

test('the report outline selects only my completed steps since local midnight in Shanghai', () => {
  assert.equal(reportOutline(["Done", "Next"], task, 2, task.start), "## Done\n- ablation\n\n## Next\n- ");
  assert.deepEqual(stepProgress(task), {done:3, total:4});
  assert.deepEqual(stepProgress({...task,steps:undefined}), {done:0,total:0});
});

test('notifications preserve identifiers and deep-link to the actual work', () => {
  const target = (extras: Partial<ResearchNotice>) => Object.fromEntries(noticeDestination({ project_id:1, id:45, ...extras } as ResearchNotice));
  const base = { project: "1", notice: "45" };
  assert.deepEqual(target({task_id:"t",progress_id:"a+b/c"}), {...base, task:"t", progress:"a+b/c"});
  assert.deepEqual(target({action:"award"}), {...base,rewards:"1"});
  assert.deepEqual(target({action:"award",task_id:"t",progress_id:"p"}), {...base,task:"t",progress:"p"});
  assert.deepEqual(target({action:"report_reminder",task_id:"t",report_kind:"daily",period_start:"2026-12-14"}),
    {...base,task:"t",report:"daily",period:"2026-12-14"});
  assert.deepEqual(target({action:"join"}), {...base,details:"1"});
  assert.deepEqual(target({claim_id:"c"}), {...base,claim:"c"});
  assert.deepEqual(target({action:"milestone",milestone_id:"flag"}), {...base,calendar:"1",milestone:"flag"});
  assert.deepEqual(target({meeting_id:"x"}), {...base,calendar:"1",meeting:"x"});
  assert.deepEqual(target({task_id:"t",resource_id:9}), {...base,task:"t",resource:"9"});
});

test('research inbox pages never cache and reading is scoped to a single event or a cursor', async () => {
  const calls: Parameters<ResearchRequest>[] = [];
  const api = createResearchApi(async <T>(...args: Parameters<ResearchRequest>) => { calls.push(args); return {} as T; });
  const signal = new AbortController().signal;
  await api.researchSignal(signal);
  await api.researchInbox(true, 69, signal);
  await api.researchRead({id:33});
  await api.researchRead({through:42});
  await api.researchList(signal,true);
  for (const [path, options] of calls.slice(0,4)) {
    assert.equal(path, "/research/inbox/");
    assert.equal(options.auth, true);
    if (!options.method) { assert.equal(options.signal,signal); assert.equal(options.cache,"no-store"); }
    else assert.equal(options.method,"POST");
  }
  assert.deepEqual(calls.map(([,o]) => o.query ?? o.body), [{brief:"1"},{unread:"1",before:"69"},{id:33},{through:42},{desk:"1"}]);
});

test('a selected project applies to both inbox pagination and the read cursor',async () => {
  const calls: Parameters<ResearchRequest>[] = [];
  const scoped=createResearchApi(async<T>(...args:Parameters<ResearchRequest>)=>{calls.push(args);return {} as T;});
  await scoped.researchInbox(true,21,undefined,5);
  await scoped.researchRead({through:73,project:5});
  assert.deepEqual(calls[0][1].query,{unread:"1",before:"21",project:"5"});
  assert.deepEqual(calls[1][1].body,{through:73,project:5});
});

test("research directory keeps the legacy list working and uses chat consent for declines", async () => {
  const signal = new AbortController().signal;
  const calls: Parameters<ResearchRequest>[] = [];
  const invitations = [{ id: 18, inviter: "李老师", title: "评估", expires_at: 1800000000 }];
  const api = createResearchApi(async <T>(...args: Parameters<ResearchRequest>) => {
    calls.push(args);
    return (calls.length === 2 ? { invitations, projects: [] } : []) as T;
  });
  assert.deepEqual(await api.researchDirectory(signal, true), { projects: [], invitations: [] });
  assert.deepEqual(await api.researchDirectory(signal, true), { projects: [], invitations });
  assert.deepEqual(calls[0][1].query, { desk: "1", invitations: "1" });
  assert.equal(calls[0][1].cache, "no-store");
  await api.declineResearchInvite(18);
  assert.deepEqual(calls[2], ["/chats/submissions/invite", { auth: true, method: "DELETE", query: { invite_id: "18" } }]);
});
