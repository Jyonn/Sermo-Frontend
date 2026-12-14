import type {ResearchProject,ReportKind,ResearchTask} from './research';
import {reportForMember,reportKinds} from './researchWorkbench.ts';

export function recoverReport(project:ResearchProject,taskId:string|null,panel:string) {
  if(!taskId||!project.workflow?.reportable_task_ids.includes(taskId))return;
  const todo=project.workflow.todos.find(row=>row.task_id===taskId&&reportKinds.some(kind=>
    row.kind===kind&&(panel==='research-report'||panel==='research-report-'+kind)
  ));
  if(todo)return {taskId,kind:todo.kind as ReportKind};
}

/** Retry only a rejected append to the same open reporting period, never a change in requirements. */
export function canRetryReport(before:ResearchProject,after:ResearchProject,body:Record<string,unknown>) {
  if(before.id!==after.id||body.action!=='progress'||!reportKinds.some(kind=>kind===body.report_kind)
    ||typeof body.task_id!=='string'||!body.period_start)return false;
  const id=body.task_id,kind=body.report_kind as ReportKind;
  if(after.workflow?.report_periods[kind]!==body.period_start||!recoverReport(after,id,'research-report-'+kind))return false;
  const signature=(p:ResearchProject)=>{
    const task=p.tasks.find(row=>row.id===id);
    return JSON.stringify([task?.title,task?.body,task?.start,task?.end,task?.reporting?.[kind],
      p.members.find(m=>m.owner)?.id,p.workflow?.reward_types]);
  };
  return signature(before)===signature(after);
}

export type ReportOptions={ai:number;thinking:number;waive:boolean;response:boolean};
export const initialOptions:ReportOptions={ai:0,thinking:0,waive:false,response:false};
export function readReportOptions(raw:string|null):ReportOptions {
  if(!raw)return initialOptions;
  try{
    const value=JSON.parse(raw);
    const slots=(n:unknown)=>typeof n==='number'&&Number.isInteger(n)&&n>=0&&n<=48?n:0;
    return {ai:slots(value.ai),thinking:slots(value.thinking),response:value.response===true,waive:value.waive===true};
  }catch{return initialOptions;}
}

export function reportAvailability(project:ResearchProject, task:ResearchTask, user:number, kind:ReportKind, period:string) {
  const submitted=reportForMember(task,kind,period,user);
  const available=recoverReport(project,task.id,"research-report-"+kind);
  if(submitted.report||submitted.removed) return { state:"submitted" as const, entry:submitted.report?.id };
  if(!available) return { state:"ended" as const };
  if(project.workflow?.report_periods[kind]!==period) return { state:"moved" as const };
  return {state:"ready" as const};
}

export function reportKey(user:number, project:number, task:string, kind:ReportKind, period:string) {
  return `report:${user}:${project}:${task}:${kind}:${period}`;
}

/** A simultaneous discussion or another student's work shouldn't force a duplicate upload. */
export function canRetryDelivery(before: ResearchProject, after: ResearchProject, body: Record<string, unknown>, userId: number) {
  const review = body.action === "review_delivery";
  if ((!review && body.action !== "submit_delivery") || before.id !== after.id || after.status !== "active") return false;
  function snapshot(project: ResearchProject) {
    const task = project.tasks.find(row => row.id === body.task_id);
    if (!task?.requires_review || task.status !== "active" || project.status !== "active") return;
    const owner = project.members.find(member => member.owner)?.id;
    if (!owner || review !== (owner === userId)) return;
    const target = review ? task.deliveries?.find(row => row.id === body.delivery_id)?.user_id : userId;
    if (!target || !task.assignees.includes(target) || !project.members.some(member => member.id === target)) return;
    const current = task.deliveries?.find(row => row.user_id === target && !row.closed_at);
    if (review ? current?.id !== body.delivery_id || current?.status !== "pending" : current && current.status !== "changes") return;
    return JSON.stringify([owner, target, task.id, task.title, task.body, task.steps, task.start, task.end, task.assignees, current]);
  }
  const original = snapshot(before);
  return Boolean(original) && original === snapshot(after);
}
