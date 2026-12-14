import {useState,type ReactNode} from "react";
import {useI18n} from "../lib/language";
import {recordFilter,recordMonth,recordCsv,type RecordTable,type RecordFilter} from "../lib/researchRecords";
import type { ResearchMember } from "../lib/research";
import {SelectControl} from "./SettingRow";
import { ConfirmDialog } from "./ConfirmDialog";
import "./ResearchRecords.css";

const blank:RecordFilter={text:"",person:"",month:""};
const pageSize=25;

export function useRecordList<T extends {created_at:string; user_id:number}>(
  rows:T[],members:ResearchMember[],describe:(row:T)=>string
){
  const [filter,setFilter]=useState(blank);
  const [limit,setLimit]=useState(pageSize);
  const names=new Map(members.map(person=>[person.id,person.name]));
  const matches=recordFilter(rows,filter,names,describe);
  const people=[...new Set(rows.map(row=>row.user_id))].map(id=>({value:String(id),label:names.get(id)||String(id)}));
  const months=[...new Set(rows.map(row=>recordMonth(row.created_at)))].filter(Boolean).sort().reverse();
  function change(next:Partial<RecordFilter>){
    setFilter(current=>({...current,...next}));
    setLimit(pageSize);
  }
  return {
    matches,limit,reset:()=>change(blank),restart:()=>setLimit(pageSize),
    controls:{filter,change,people,months},
    more:()=>setLimit(current=>current+pageSize)
  };
}

function ExportRecords({prepare}: {prepare: () => RecordTable}) {
  const { t } = useI18n();
  // Freeze the visible selection while the user confirms, even if a refresh adds more rows.
  const [snapshot,setSnapshot] = useState<RecordTable>();
  function download() {
    if (!snapshot) return;
    const link = document.createElement("a");
    const blob = new Blob([recordCsv(snapshot)], { type: "text/csv;charset=utf-8" });
    link.href = URL.createObjectURL(blob);
    link.download = snapshot.name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_") + ".csv";
    document.body.append(link);
    try { link.click(); }
    finally {
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
      setSnapshot(undefined);
    }
  }
  return <>
    <button type="button" className="lab-export-records" onClick={() => setSnapshot(prepare())}>
      <span className="material-symbols-outlined" aria-hidden="true">download</span>{t("lab.exportRecords")}
    </button>
    <ConfirmDialog className="lab-export-dialog" open={!!snapshot} title={t("lab.exportTitle", { count: snapshot?.rows.length ?? 0 })}
      description={snapshot?.name}
      confirmLabel={t("lab.saveCsv")} onConfirm={download} onClose={() => setSnapshot(undefined)}>
      <small>{t("lab.exportHint")}</small>
    </ConfirmDialog>
  </>;
}

export function RecordSearch({controls,label,summary,owner,prepare}:{
  prepare?: () => RecordTable;
  controls:ReturnType<typeof useRecordList>["controls"];label:string;summary:ReactNode;owner:boolean;
}){
  const {t}=useI18n();
  const {filter,people,months,change}=controls;
  const narrowed=filter.text||filter.person||filter.month;
  return <section className="lab-record-search">
    <label><span className="material-symbols-outlined" aria-hidden="true">search</span>
      <input type="search" value={filter.text} onChange={e=>change({text:e.target.value})}
        placeholder={label} aria-label={label}/>
    </label>
    {((owner&&people.length>1)||months.length>1)&&<div className="lab-record-pickers">
      {owner&&people.length>1&&<SelectControl compact triggerLabel={people.find(p=>p.value===filter.person)?.label??t("lab.allMembers")} label={t("lab.byPerson")} value={filter.person}
        options={[{value:"",label:t("lab.all")},...people]} onChange={person=>change({person})}/>}
      {months.length>1&&<SelectControl compact triggerLabel={filter.month||t("lab.allMonths")} label={t("lab.byMonth")} value={filter.month}
        options={[{value:"",label:t("lab.all")},...months.map(value=>({value,label:value}))]} onChange={month=>change({month})}/>}
    </div>}
    <div className="lab-record-summary">
      <span role="status">{summary}</span>
      {prepare&&<ExportRecords prepare={prepare}/>}
      {narrowed&&<button type="button" onClick={()=>change(blank)}>{t("lab.clearFilters")}</button>}
    </div>
  </section>;
}
