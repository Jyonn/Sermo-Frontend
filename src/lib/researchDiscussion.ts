import type {ResearchProgress,ResearchProject} from './research';

const shanghaiDay = new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai'});
export function researchDiscussionDay(createdAt:string){return shanghaiDay.format(new Date(createdAt));}
export function matchesResearchDiscussion(entry:ResearchProgress,day:string,member:number|null){return (day==='all'||researchDiscussionDay(entry.created_at)===day)&&(member===null||entry.user_id===member);}

/** Only rewards linked to the newly accepted report qualify for its success toast. */
export function submittedReportRewards(previous:ResearchProject,next:ResearchProject,userId:number,taskId:string){
  const prior=new Set(previous.tasks.find(task=>task.id===taskId)?.progress.map(entry=>entry.id)||[]);
  const report=next.tasks.find(task=>task.id===taskId)?.progress.find(entry=>entry.user_id===userId&&entry.report_kind&&!prior.has(entry.id));
  return {report,awards:report?(next.workflow?.ledger||[]).filter(award=>award.user_id===userId&&award.origin==='report'&&award.source_id===report.id):[]};
}

export type DiscussionFilter = "all" | "awaiting" | "reports" | "myQuestions";
export function filterDiscussion(entry: ResearchProgress, mode: DiscussionFilter, viewer: number, text: string) {
  if (mode === "awaiting" && (entry.response_to !== viewer || entry.resolved_at)) return false;
  if (mode === "myQuestions" && (entry.user_id !== viewer || !entry.response_to || entry.resolved_at)) return false;
  if (mode === "reports" && !entry.report_kind) return false;
  if (!text.trim()) return true;
  const body = entry.body.toLocaleLowerCase();
  return text.trim().toLocaleLowerCase().split(/\s+/).every(token => body.includes(token));
}

export const pageThreads=24;

/** Locate a deep-linked reply without mounting every newer Markdown thread. */
export function discussionWindow(total:number,target:number,above=0,below=0){
  const position=Math.max(0,Math.min(total-1,target));
  const start=Math.max(0,Math.min(position-3,total-pageThreads)-above);
  const end=Math.min(total,Math.max(0,Math.min(position-3,total-pageThreads))+pageThreads+below);
  return {start,end};
}

export function recentReports(entries:ResearchProgress[]){
  return entries.filter(row=>row.report_kind&&row.period_start)
    .sort((a,b)=>b.period_start!.localeCompare(a.period_start!)||Date.parse(b.created_at)-Date.parse(a.created_at));
}

export function reportStatistics(rows:ResearchProgress[]){
  let ai=0,thinking=0,pending=0;
  const periods=new Set<string>();
  for(const row of rows){
    if(!row.report_kind||!row.period_start)continue;
    periods.add(row.report_kind+':'+row.period_start);
    if(row.report_kind==='daily'){
      ai+=(row.ai_slots||0)/2;
      thinking+=(row.thinking_slots||0)/2;
    }
    if(row.response_to&&!row.resolved_at)pending++;
  }
  return {periods:periods.size,pending,ai,thinking};
}
