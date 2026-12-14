import test from 'node:test';
import assert from 'node:assert/strict';
import { canRetryDelivery, canRetryReport, initialOptions, readReportOptions, recoverReport, reportAvailability, reportKey } from '../src/lib/researchReport.ts';
import type { ResearchProject } from '../src/lib/research.ts';

const before={id:1,members:[{id:3,owner:true}],tasks:[{id:'paper',title:'Review',reporting:{weekly:{amount:2}}}],
  workflow:{reportable_task_ids:['paper'],todos:[{kind:'weekly',task_id:'paper'}],report_periods:{weekly:'2026-12-14'}}} as ResearchProject;
const body={action:'progress',report_kind:'weekly',period_start:'2026-12-14',task_id:'paper'};

test('rehydrate only report drawers for an outstanding task for the current user',()=>{
  for(const panel of ['research-report','research-report-weekly']){
    assert.deepEqual(recoverReport(before,'paper',panel),{taskId:'paper',kind:'weekly'});
    assert.equal(recoverReport(before,'other',panel),undefined);
  }
  assert.equal(recoverReport(before,'paper','research-report-monthly'),undefined);
  assert.equal(recoverReport({...before,workflow:undefined},'paper','research-report-weekly'),undefined);
});
test('retry a rejected report once only when instructions, mentor and period are unchanged',()=>{
  assert.ok(canRetryReport(before,{...before,revision:35},body));
  const changed=structuredClone(before);
  changed.tasks[0].title='Read a different paper';
  assert.equal(canRetryReport(before,changed,body),false);
  assert.equal(canRetryReport(before,before,{...body,action:'progress_edit'}),false);
  assert.equal(canRetryReport(before,before,{...body,period_start:'2026-12-07'}),false);
  assert.equal(canRetryReport(before,{...before,members:[]},body),false);
  assert.equal(canRetryReport(before,{...before,workflow:{...before.workflow!,todos:[]}},body),false);
});
test('ignore corrupt draft options and keep intentional choices',()=>{
  assert.deepEqual(readReportOptions('not json'),initialOptions);
  assert.deepEqual(readReportOptions('{"ai":99,"waive":"true","response":true,"thinking":3}'),{ai:0,waive:false,response:true,thinking:3});
});

test("a report that was written across a period boundary cannot be filed against a new period implicitly", () => {
  const p=structuredClone(before);
  const task=p.tasks[0];
  task.progress=[];
  const state=()=>reportAvailability(p,task,5,"weekly","2026-12-14");
  assert.equal(state().state,"ready");
  p.workflow!.report_periods.weekly="2026-12-21";
  assert.equal(state().state,"moved");
  p.workflow!.todos=[];
  assert.equal(state().state,"ended");
  task.progress=[{id:"saved",user_id:5,report_kind:"weekly",body:"from desktop",created_at:"2026-12-14",period_start:"2026-12-14"}];
  assert.deepEqual(state(),{state:"submitted",entry:"saved"});
  task.progress=[];
  task.removed_report_submissions=[{user_id:5,report_kind:"weekly",period_start:"2026-12-14"}];
  assert.deepEqual(state(),{state:"submitted",entry:undefined});
  assert.notEqual(reportKey(5,1,"paper","weekly","2026-12-14"),reportKey(5,1,"paper","weekly","2026-12-21"));
  assert.notEqual(reportKey(5,1,"paper","weekly","2026-12-14"),reportKey(4,1,"paper","weekly","2026-12-14"));
});

test('handoff retries ignore concurrent discussion but never submit against new requirements or a changed decision',()=>{
  const review = {action:"review_delivery",task_id:"p",delivery_id:"v1"};
  const submit = {action:"submit_delivery",task_id:"p"};
  const data = {id:1,status:"active",members:[{id:1,owner:true},{id:2},{id:3}],
    tasks:[{id:"p",status:"active",requires_review:true,assignees:[2,3],deliveries:[{id:"v1",user_id:2,status:"pending"}]}]} as ResearchProject;
  const updated = structuredClone(data);
  updated.revision=10;
  updated.tasks[0].progress=[];
  assert.equal(canRetryDelivery(data,updated,review,1),true);
  assert.equal(canRetryDelivery(data,updated,submit,3),true);
  assert.equal(canRetryDelivery(data,updated,submit,2),false);
  assert.equal(canRetryDelivery(data,updated,review,2),false);
  updated.tasks[0].deliveries![0].status="accepted";
  assert.equal(canRetryDelivery(data,updated,review,1),false);
  assert.equal(canRetryDelivery(data,updated,submit,3),true);
  updated.tasks[0].title="Revised scope";
  assert.equal(canRetryDelivery(data,updated,submit,3),false);
});
