import type { ResearchAward, ResearchReimbursement } from "./research";

type DatedRecord = {created_at:string; user_id:number};
export type RecordFilter = {text:string;person:string;month:string};

export function recordTime(date:string) {
  // Periods and deadlines in this space follow the project's calendar (UTC+8).
  const time=Date.parse(date);
  return Number.isFinite(time) ? new Date(time+8*3600_000).toISOString().slice(0,19).replace("T", " ") : "";
}

export function recordMonth(date:string) {
  return recordTime(date).slice(0,7);
}

export function recordFilter<T extends DatedRecord>(
  rows:T[], criteria:RecordFilter, names:Map<number,string>, describe:(row:T)=>string
) {
  const words=criteria.text.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return rows.filter(row=>{
    if(criteria.person && String(row.user_id)!==criteria.person)return false;
    if(criteria.month && recordMonth(row.created_at)!==criteria.month)return false;
    if(!words.length)return true;
    const source=[names.get(row.user_id),describe(row)].join(" ").toLowerCase();
    return words.every(term=>source.includes(term));
  });
}

export function claimSum(rows:Pick<ResearchReimbursement,"amount">[]) {
  return rows.reduce((total,row)=>total+Math.round(Number(row.amount)*100),0)/100;
}

export function pointTotals(rows:Pick<ResearchAward,"amount"|"reward_type">[]) {
  const result=new Map<string,number>();
  for(const row of rows)result.set(row.reward_type,(result.get(row.reward_type)??0)+row.amount);
  return result;
}

export type RecordTable = { name: string; headings: string[]; rows: (string | number)[][] };

export function recordCsv({headings, rows}: RecordTable) {
  function cell(value: string | number) {
    const raw = String(value).replace(/\0/g, "");
    // A quoted cell can still be interpreted as a spreadsheet formula when opened.
    const prefix = typeof value === "string" && /^(?:[\r\n\t]|[\s\u0000-\u001f]*[=+@\-＝＋＠－])/u.test(raw) ? "'" : "";
    return '"' + prefix + raw.replace(/"/g, '""') + '"';
  }
  return "\ufeff" + [headings, ...rows].map(row => row.map(cell).join(",")).join("\r\n") + "\r\n";
}

export function claimRows(rows: ResearchReimbursement[], member: (id: number) => string, status: (value: string) => string) {
  return rows.map(row => [
    recordTime(row.created_at), member(row.user_id), row.title, row.start ?? "", row.end ?? "",
    row.amount, status(row.status), row.reviewed_at ? recordTime(row.reviewed_at) : "",
  ]);
}

export function awardRows(rows: ResearchAward[], member: (id: number) => string, reward: (id: string) => string, reason: (value: string) => string) {
  return rows.map(row => [recordTime(row.created_at), member(row.user_id), reward(row.reward_type), row.amount, reason(row.reason)]);
}
