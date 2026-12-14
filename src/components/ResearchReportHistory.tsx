import {useState} from "react";
import {useI18n} from "../lib/language";
import type {ResearchMember, ResearchTask} from "../lib/research";
import {recentReports, reportStatistics} from "../lib/researchDiscussion";
import {researchDate,briefExcerpt} from "../lib/researchWorkbench";
import {RecordSearch, useRecordList} from "./ResearchRecords";
import {SideDrawer} from "./SideDrawer";
import {PlainAvatar} from "./UserAvatar";
import {Markdown} from "./ResearchMarkdown";

export function ReportHistory({task, members, viewer, close, locate}:{
  task:ResearchTask;members:ResearchMember[];viewer:number;close:()=>void;locate:(id:string)=>void;
}) {
  const {t,language}=useI18n();
  const [opened,open]=useState("");
  const people=new Map(members.map(row=>[row.id,row]));
  // Group by the period being reported, even if the submission was written the following month.
  const history=recentReports(task.progress).map(row=>({...row,created_at:row.period_start!}));
  const records=useRecordList(history,members,row=>t(`researchFlow.${row.report_kind!}`)+" "+row.body);
  const {matches,limit,controls}=records;
  const summary=reportStatistics(matches);
  const mine=history.some(row=>row.user_id===viewer);
  const current=controls.filter.person===String(viewer);
  return <SideDrawer open showTitle title={t('lab.history')} className="lab-inbox" historyKey="research-report-history" onClose={close}>
    <div className="lab-inbox-content lab-report-history">
      <header><strong>{task.title}</strong>
        {mine&&controls.people.length>1&&<button type="button" className="research-inline-action" aria-pressed={current}
          onClick={()=>controls.change({person:current?"":String(viewer)})}>{t(current?"lab.allMembers":"lab.justMe")}</button>}
      </header>
      <RecordSearch controls={controls} label={t("lab.findReport")} owner
        summary={<>
          {t("lab.periods",{count:summary.periods})}
          <b>{t("lab.reportCount",{count:matches.length})}</b>
          {summary.pending>0&&<span>{t("lab.questionsPending",{count:summary.pending})}</span>}
          {summary.ai+summary.thinking>0&&<>
            <span>{t("researchFlow.aiTime")} {summary.ai} h</span>
            <span>{t("researchFlow.thinkingTime")} {summary.thinking} h</span>
          </>}
        </>}/>
      {!matches.length&&<p className="research-muted">{t('lab.noRecords')}</p>}
      {matches.slice(0,limit).map((row,index)=>{
        const author=people.get(row.user_id);
        const samePeriod=matches[index-1]?.period_start===row.period_start && matches[index-1]?.report_kind===row.report_kind;
        const selected=opened===row.id;
        return <section key={row.id}>
          {!samePeriod&&<h3>{t(`researchFlow.${row.report_kind!}`)} · {researchDate(row.period_start!,language)}</h3>}
          <button className="lab-read-report" type="button" aria-expanded={selected} onClick={()=>open(selected?"":row.id)}>
            {author&&<PlainAvatar className="research-workbench-avatar" name={author.name} uri={author.avatar_uri} cacheKey={author.avatar_cache_key}/>}
            <strong>{author?.name??row.user_id}</strong>
            {!!row.response_to&&!row.resolved_at&&<small>{t("lab.needsReply")}</small>}
            <span className="material-symbols-outlined" aria-hidden="true">{selected?"expand_less":"expand_more"}</span>
          </button>
          {selected?<Markdown body={row.body}/>:<p>{briefExcerpt(row)}</p>}
          <button type="button" className="research-inline-action" onClick={()=>locate(row.id)}>
            {t("lab.goThread")}<span className="material-symbols-outlined" aria-hidden="true">arrow_forward</span>
          </button>
        </section>;
      })}
      {matches.length>limit&&<button className="ghost-button" type="button" onClick={records.more}>{t("common.loadMore")}</button>}
    </div>
  </SideDrawer>;
}
