import { useState } from 'react';
import type { ResearchMember } from '../lib/research';
import { useI18n } from '../lib/language';
import { SideDrawer } from "./SideDrawer";
import { PlainAvatar, UserAvatar } from './UserAvatar';
import { MemberPickerSheet } from './MemberPickerSheet';

export function ResearchMemberGrid({ members, onMember, onAdd, onRemove }: { members: ResearchMember[]; onMember?: (member: ResearchMember) => void; onAdd?: () => void; onRemove?: () => void }) {
  const { t } = useI18n();
  return <div className="chat-detail-member-grid research-member-grid">
    {members.map(member => <button type="button" key={member.id} className={`chat-detail-member-item${member.owner ? ' is-owner' : ''}`} disabled={!onMember} onClick={() => onMember?.(member)} title={member.name}>
      <UserAvatar className="chat-detail-member-avatar" name={member.name} uri={member.avatar_uri} cacheKey={member.avatar_cache_key} frame={member.avatar_frame_style}/>
      <span className="chat-detail-member-name"><span className="chat-detail-member-label">{member.name}</span></span>
    </button>)}
    {onAdd && <button className="chat-detail-member-item chat-detail-member-add" type="button" onClick={onAdd}><span className="chat-detail-member-avatar chat-detail-member-avatar-add"><span className="material-symbols-outlined" aria-hidden="true">add</span></span><span className="chat-detail-member-name">{t('common.add')}</span></button>}
    {onRemove && <button className="chat-detail-member-item chat-detail-member-add" type="button" onClick={onRemove}><span className="chat-detail-member-avatar chat-detail-member-avatar-add chat-detail-member-avatar-remove"><svg aria-hidden="true" className="chat-detail-member-remove-icon" fill="none" viewBox="0 0 24 24"><path d="M6.5 12h11" stroke="currentColor" strokeLinecap="round" strokeWidth="2.2"/></svg></span><span className="chat-detail-member-name">{t('research.remove')}</span></button>}
  </div>;
}

export function ResearchAssigneesField({ members, selected, onChange, disabled }: {
  members: ResearchMember[]; selected: number[]; onChange: (ids: number[]) => void; disabled?: boolean;
}) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const people = members.filter(member => selected.includes(member.id));
  return <div className="research-assignees-field">
    <button className="research-assignees-trigger" type="button" disabled={disabled} onClick={() => setOpen(true)}>
      <span><strong>{t('research.assignees')}</strong><small>{people.length > 3 ? t("lab.assigneeSummary",{names:people.slice(0,2).map(person => person.name).join(" · "),count: people.length}) : people.length ? people.map(member => member.name).join(' · ') : t('research.selectMembers')}</small></span>
      <span className="material-symbols-outlined" aria-hidden="true">chevron_right</span>
    </button>
    {open && <MemberPickerSheet title={t('research.assignees')} members={members.map(member => ({ ...member, description: member.owner ? t('research.owner') : undefined }))}
      bulk={{ ids:members.filter(row => !row.owner).map(row => row.id),label:t("lab.allStudents") }}
      initial={people.map(row => row.id)} onClose={() => setOpen(false)} onApply={onChange}/>}
  </div>;
}

export function TaskMembers({ids, members, onMember, open, setOpen}: {
  open:boolean; setOpen:(open:boolean)=>void;
  ids:number[]; members:ResearchMember[]; onMember:(id:number)=>void;
}) {
  const {t}=useI18n();
  const [query,setQuery]=useState("");
  const active=members.filter(member=>ids.includes(member.id));
  const matches=active.filter(member=>member.name.toLowerCase().includes(query.trim().toLowerCase()));
  const names = active.map(person => person.name);
  const icon=<span className="material-symbols-outlined" aria-hidden="true">group</span>;
  if(!active.length) return <span>{icon}{t("research.unassigned")}</span>;
  return <>
    <button className="lab-task-people" type="button" onClick={()=>{setQuery("");setOpen(true)}}>
      {icon}<bdi>{names.length>2 ? t("lab.assignees",{count:names.length}) : names.join(" · ")}</bdi>
      <span className="material-symbols-outlined" aria-hidden="true">chevron_right</span>
    </button>
    <SideDrawer requireOpen open={open} historyKey="research-task-people" showTitle title={t("lab.assignees",{count:names.length})}
      className="research-workflow-drawer" onClose={()=>setOpen(false)}>
      <div className="lab-picker-list">
        {active.length>5&&<label className="research-task-search">
          <span className="material-symbols-outlined" aria-hidden="true">search</span>
          <input type="search" value={query} placeholder={t("research.searchMembers")} aria-label={t("research.searchMembers")} onChange={e=>setQuery(e.target.value)}/>
        </label>}
        {matches.map(person=><button key={person.id} type="button" className="lab-task-person"
          onClick={()=>onMember(person.id)}>
          <PlainAvatar className="research-workbench-avatar" name={person.name} uri={person.avatar_uri} cacheKey={person.avatar_cache_key} />
          <strong>{person.name}</strong>
          <span className="material-symbols-outlined" aria-hidden="true">chevron_right</span>
        </button>)}
        {!matches.length&&<p role="status">{t("research.noMatchingMembers")}</p>}
      </div>
    </SideDrawer>
  </>;
}
