import { useEffect, useState } from 'react';
import { api, ApiError } from '../lib/api';
import { useI18n, type TranslationKey } from '../lib/language';
import type { ResearchProject } from '../lib/research';
import type { CalendarSetup, ResearchMeeting } from '../lib/researchCalendar';
import type { CalendarRange } from '../lib/chronelleBridge';
import { meetingRangeFromFields, meetingTimeFields, newMeetingRange } from '../lib/researchMeetingTime';
import { showToast } from '../lib/toast';
import { MemberAvatarStack } from './MemberAvatarStack';
import { ResearchMeetings } from './ResearchMeetings';
import { ResearchPlan, type PlanSelection } from './ResearchPlan';
import { ChronellePluginDialog } from './ChronellePluginDialog';
import { SideDrawer } from './SideDrawer';
import { SettingRow, SettingSwitch } from './SettingRow';
import { DatePickerField } from './DatePickerField';
import { ChronellePermissionsDrawer } from './ChronellePermissionsDrawer';
import { QuietState } from './BoundaryState';
import { MarkdownInput } from './ResearchMarkdownInput';
import { PageTabs } from './PageTabs';
import { UserAvatar } from './UserAvatar';
import { MemberPickerSheet } from './MemberPickerSheet';
import { ResearchChronelleAgenda, ChronelleLoad, type InvitationSelection } from './ResearchChronelleAgenda';
import { ResearchChronelleInbox, ResearchChronelleInvitation } from './ResearchChronelleInbox';
import { ResearchChronelleManage, type CalendarDefaults, type CalendarPreferences, type CalendarSync } from './ResearchChronelleManage';
import { CalendarDestination, CalendarRepeat, type Destination } from './ResearchChronelleFields';
import { calendarTimezone, useChronelleCopy, useChronelleQuery, type ChronelleGroup } from '../lib/researchChronelle';
import type { Recurrence } from '../lib/chronelleRecurrence';
import './ResearchCalendar.css';
import './ResearchChronelle.css';

export function ResearchCalendar({ project, userId, latest, initialInvitation, onboarding=false, onOnboarded, plan, changePlan, openTask }: { latest?: number | null; plan: PlanSelection; changePlan: (value: PlanSelection) => void; openTask: (id: string) => void; project: ResearchProject; userId: number; initialInvitation?: string; onboarding?:boolean;onOnboarded?:()=>void }) {
  const { t } = useI18n();
  const {copy}=useChronelleCopy();
  const tr = (key: string) => t(('research.calendarUI.' + key) as TranslationKey);
  const [setup, setSetup] = useState<CalendarSetup | null>(null);
  const [selected, setSelected] = useState<number[]>([userId]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [tick, setTick] = useState(0);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [consent, setConsent] = useState(false);
  const [range, setRange] = useState<CalendarRange | null>(null);
  const [prefilledInvitees, setPrefilledInvitees] = useState<number[]>([]);
  const [meetings,setMeetings]=useState<ResearchMeeting[]>([]);
  const [loadingMeetings, setLoadingMeetings] = useState(true);
  const [meetingError, setMeetingError] = useState('');
  const [resume,setResume]=useState<ResearchMeeting|null>(null);
  const [view,setView]=useState(initialInvitation ? 'meetings' : onboarding ? 'schedule' : 'plan');
  const [invitation,setInvitation]=useState<InvitationSelection | undefined>(initialInvitation ? {id:initialInvitation} : undefined);
  const [calendarTools,setCalendarTools]=useState(false);
  const [personalRevision,setPersonalRevision]=useState(0);
  const [memberPicker,setMemberPicker]=useState(false);
  const useExternal = view !== 'plan';
  useEffect(()=>{const reload=()=>setTick(n=>n+1);window.addEventListener('chronelle:bound',reload);return()=>window.removeEventListener('chronelle:bound',reload);},[]);
  useEffect(()=>{const reload=()=>{setTick(n=>n+1);if(onboarding)onOnboarded?.();};window.addEventListener('chronelle:permissions-saved',reload);return()=>window.removeEventListener('chronelle:permissions-saved',reload);},[onboarding,onOnboarded]);
  const errorText = (code: string) => {
    const key = 'research.calendarUI.error.' + code;
    const message = t(key as TranslationKey);
    return message === key ? tr('unavailable') : message;
  };

  useEffect(() => {
    if (!useExternal) return;
    const controller = new AbortController();
    setLoading(true); setError('');
    api.researchCalendar(project.id, controller.signal).then(value => {
      if (controller.signal.aborted) return;
      setSetup(value);
    }).catch(e => { if (!controller.signal.aborted) { setSetup(null); setError(errorText(e.message)); } })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [project.id, tick, userId, useExternal]);

  useEffect(()=>{
    const controller=new AbortController();
    if (view !== 'meetings') return;
    setLoadingMeetings(!meetings.length);
    setMeetingError('');
    api.researchMeetings(project.id,controller.signal).then(rows => {
      if (!controller.signal.aborted) setMeetings(rows);
    }).catch(e => {
      if (!controller.signal.aborted) setMeetingError(errorText(e.message));
    }).finally(() => {
      if (!controller.signal.aborted) setLoadingMeetings(false);
    });
    return()=>controller.abort();
  },[project.id,tick,view,latest]);
  const active = useExternal && setup?.status === 'active';
  const writable = project.status === 'active';
  const groupsResult=useChronelleQuery<ChronelleGroup[]>(project.id,active?'groups':null,undefined,personalRevision+tick);
  const preferences=useChronelleQuery<CalendarPreferences>(project.id,active&&view==='schedule'?'calendar':null,undefined,personalRevision+tick);
  const defaults=useChronelleQuery<CalendarDefaults>(project.id,active&&view==='schedule'?'reminder-preferences':null,undefined,personalRevision+tick);
  const sync=useChronelleQuery<CalendarSync>(project.id,active&&view==='schedule'?'sync':null,undefined,personalRevision+tick);
  const groups=groupsResult.value??[];
  const reloadPersonal=()=>setPersonalRevision(n=>n+1);
  const newTeamMeeting=()=>openMeeting(newMeetingRange(),view==='schedule' ? selected : []);
  const openMeeting = (value: CalendarRange, peers: number[]) => {
    if (!writable) return;
    setResume(null);
    setPrefilledInvitees(peers.filter(id => id !== userId));
    setRange(value);
  };
  const people = project.members.filter(member => selected.includes(member.id));
  const personal = selected.length === 1 && selected[0] === userId;
  const names = people.map(member => member.id === userId ? tr('self') : member.name).join(' · ');
  return <section className="research-calendar" data-view={view}>
    <header className="research-calendar-controls">
      <PageTabs label={t('research.calendar')} value={view} onChange={setView}
        items={[{value:'plan',label:t('lab.plan')},{value:'schedule',label:copy('schedule')},{value:'inbox',label:copy('inbox')},{value:'meetings',label:t('lab.meetingTab')}]} />
      <div className="research-calendar-tools">
        {active && view === 'schedule' && <>
          <MemberAvatarStack className="research-schedule-members" size={26} limit={3}
            members={people.map(member => ({id:member.id,name:member.name,uri:member.avatar_uri,cacheKey:member.avatar_cache_key}))}
            label={personal ? copy('addMembers') : selected.length === 1 ? names : copy('overlayCount',{count:selected.length})}
            ariaLabel={tr('members') + ' · ' + names} onClick={() => setMemberPicker(true)}/>
          {!personal && <button type="button" className="ghost-button research-schedule-mine"
            onClick={() => setSelected([userId])}>{copy('onlyMe')}</button>}
          <button type="button" className="research-schedule-tool" onClick={() => setSettingsOpen(true)}
            title={tr('visibility')} aria-label={tr('visibility')}>
            <span className="material-symbols-outlined" aria-hidden="true">visibility</span>
          </button>
          <button type="button" className="research-schedule-tool" onClick={() => setCalendarTools(true)}
            title={copy('more')} aria-label={copy('more')}>
            <span className="material-symbols-outlined" aria-hidden="true">settings</span>
          </button>
        </>}
        {active && writable && (view==='schedule'||view==='meetings') && <button type="button" className="button research-meeting-create"
          onClick={newTeamMeeting} aria-label={t('lab.meetingNew')}>
          <span className="material-symbols-outlined" aria-hidden="true">add</span>
          <span className="schedule-meeting-long">{t('lab.meetingNew')}</span>
          <span className="schedule-meeting-short">{t('lab.meetingTab')}</span>
        </button>}
      </div>
    </header>
    {view === 'plan' && <ResearchPlan project={project} userId={userId} value={plan} change={changePlan} open={openTask}/>}
    {(view==='schedule'||view==='inbox')&&<ChronelleLoad loading={loading || (active && (groupsResult.loading || (view==='schedule' && (preferences.loading || defaults.loading))))} error={error || groupsResult.error} onRetry={()=>setTick(n=>n+1)}>
      {!active?<QuietState icon="calendar_month" title={setup?.status==='binding_required'?t('research.connectCalendar'):errorText(setup?.status||'chronelle_unavailable')}
        description={setup?.status==='binding_required'?t('researchWorkbench.calendarConnection'):undefined}
        action={setup?.status!=='integration_not_configured'?<button type="button" className="button" onClick={()=>setConsent(true)}>{tr('bind')}</button>:undefined}/>
      :view==='schedule'?<ResearchChronelleAgenda project={project.id} groups={groups} writable={writable} revision={personalRevision}
        members={personal ? [] : selected} onMeeting={value=>openMeeting(value,selected)}
        zone={calendarTimezone(defaults.value?.timezone)} weekStart={preferences.value?.week_start} sync={sync.value} reload={reloadPersonal} openInvitation={setInvitation}/>
      :<ResearchChronelleInbox project={project.id} groups={groups} writable={writable} revision={personalRevision}
        onChanged={reloadPersonal} onOpen={setInvitation} openTeamInvitation={newTeamMeeting}/>}
    </ChronelleLoad>}
    {view === 'meetings' && loadingMeetings && <p className="research-muted" role="status">{t('common.loading')}</p>}
    {view === 'meetings' && meetingError && <QuietState icon="event_busy" title={tr('unavailable')} description={meetingError}
      action={<button className="ghost-button" onClick={() => setTick(n => n + 1)}>{t('common.retry')}</button>} />}
    {view === 'meetings' && !loading && !active && <div className="lab-meeting-connection" role="status">
      <span>{setup?.status === 'binding_required' && !error ? t('lab.meetingConnections') : error || errorText(setup?.status || 'chronelle_unavailable')}</span>
      {setup?.status === 'binding_required' && !error
        ? <button type="button" className="ghost-button" onClick={()=>setConsent(true)}>{tr('bind')}</button>
        : <button type="button" className="ghost-button" onClick={()=>setTick(n=>n+1)}>{t('common.retry')}</button>}
    </div>}
    {view === 'meetings' && !loadingMeetings && (!meetingError || meetings.length > 0) && <ResearchMeetings project={project} userId={userId}
      meetings={meetings} schedule={() => setView('schedule')} view={id => active ? setInvitation({id}) : setView('inbox')}
      resume={item => {
        setResume(item);
        setRange({start:item.start,end:item.end,timezone:item.timezone,all_day:item.all_day});
      }} />}

    {memberPicker&&<MemberPickerSheet title={tr('members')} initial={selected} members={project.members.map(member=>({...member,description:member.id===userId?tr('self'):undefined}))} allowEmpty={false} limit={20}
      bulk={{ids:project.members.map(member=>member.id),label:copy('selectAllMembers')}}
      onClose={()=>setMemberPicker(false)} onApply={setSelected}/>}
    <ChronellePermissionsDrawer open={settingsOpen} onClose={()=>setSettingsOpen(false)} onRebind={()=>{setSettingsOpen(false);setConsent(true);}}/>
    <ChronellePluginDialog open={consent} onClose={()=>setConsent(false)} userId={userId}
      context={{entry:"research",project:project.id,onboarding}} onChange={()=>setTick(n=>n+1)}/>
    {invitation&&<ResearchChronelleInvitation key={invitation.id+invitation.occurrence} project={project.id} selection={invitation}
      groups={groups} writable={writable} onClose={()=>setInvitation(undefined)}
      onChanged={()=>{setInvitation(undefined);reloadPersonal();}}/>}
    {calendarTools&&<ResearchChronelleManage project={project.id} writable={writable} groups={groups} revision={personalRevision}
      onClose={()=>setCalendarTools(false)} onChanged={reloadPersonal}/>}
    <SideDrawer requireOpen showTitle className="research-workflow-drawer research-meeting-drawer" historyKey="research-meeting-create"
      open={!!range} onClose={() => setRange(null)} title={resume ? tr('editInvitation') : t('lab.meetingNew')}>
      {range && <MeetingForm key={resume?.id || range.start} range={range} project={project} userId={userId}
        initialInvitees={prefilledInvitees} groups={groups} eligible={setup?.invitable_member_ids}
        resume={resume} errorText={errorText} onDone={() => {
          setRange(null);
          showToast(tr('invitationSent'));
          setView('meetings');
          setTick(n => n + 1);
          reloadPersonal();
        }} onAttempt={() => {
          void api.researchMeetings(project.id).then(setMeetings).catch(() => {});
        }} />}
    </SideDrawer>
  </section>;
}

function MeetingForm({
  range, project, userId, initialInvitees, groups, eligible, resume, errorText, onDone, onAttempt,
}: {
  range: CalendarRange; project: ResearchProject; userId: number; initialInvitees: number[];
  groups: ChronelleGroup[]; eligible?: number[]; resume: ResearchMeeting | null;
  errorText: (code: string) => string; onDone: () => void; onAttempt: () => void;
}) {
  const { t } = useI18n();
  const tr = (key: string) => t(('research.calendarUI.' + key) as TranslationKey);
  const [command, setCommand] = useState(() => crypto.randomUUID());
  const [fields, setFields] = useState(() => {
    const initial = meetingTimeFields(range);
    return range.all_day ? { ...initial, startTime: '09:00', endTime: '09:30' } : initial;
  });
  const [allDay, setAllDay] = useState(range.all_day);
  const [description, setDescription] = useState(resume?.description ?? '');
  const [destination, setDestination] = useState<Destination>({group_id:resume?.group_id??groups[0]?.id??null,category_id:resume?.category_id??null});
  const [recurrence,setRecurrence]=useState<Recurrence|undefined>(resume?.recurrence);
  const group=destination.group_id??groups[0]?.id;
  const [invitees, setInvitees] = useState(() => (resume?.members ?? initialInvitees).filter(id => id !== userId));
  const [picking, setPicking] = useState(false);
  const [attempt, setAttempt] = useState<Record<string, unknown> | null>(() =>
    resume && resume.status !== 'failed' ? { ...resume, command_id: resume.id } : null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const selected = new Set(invitees);
  const ready = eligible && new Set(eligible);
  const candidates = project.members.filter(member => member.id !== userId);
  const people = candidates.filter(member => selected.has(member.id));
  const cannotSend = people.some(member => ready && !ready.has(member.id));
  const locked = busy || Boolean(attempt);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || (!attempt && (!group || !people.length || cannotSend))) return;
    let body = attempt;
    if (!body) {
      const form = new FormData(event.currentTarget);
      const title = String(form.get('title') ?? '').trim();
      if (!title) {
        setError(tr('titleRequired'));
        return;
      }
      try {
        body = {
          ...meetingRangeFromFields(fields, range.timezone, allDay),
          command_id: command,
          title,
          location: String(form.get('location') ?? ''),
          description, group_id: Number(group), members: [userId, ...people.map(member => member.id)],
          ...(destination.category_id?{category_id:destination.category_id}:{}),...(recurrence?{recurrence}:{}),
        };
      } catch {
        setError(tr('invalidTime'));
        return;
      }
    }
    setBusy(true);
    setError('');
    try {
      await api.researchBookMeeting(project.id, body);
      onDone();
    } catch (cause) {
      const code = cause instanceof ApiError ? cause.message : 'meeting_result_unknown';
      setError(errorText(code));
      if (attempt || !(cause instanceof ApiError) || cause.status >= 500 || code === 'meeting_processing') {
        setAttempt(body);
      } else {
        setCommand(crypto.randomUUID());
      }
      onAttempt();
    } finally {
      setBusy(false);
    }
  }

  return <form className="research-form research-meeting-form" onSubmit={submit}>
    <fieldset disabled={locked}>
      <label>{tr('meetingTitle')}<input name="title" required maxLength={160} placeholder={tr('titleExample')} defaultValue={resume?.title} /></label>
      <section className="research-meeting-invitees">
        <div className="research-meeting-section-heading">
          <strong>{tr('invitees')}{people.length ? ` · ${people.length}` : ''}</strong>
          <button className="ghost-button" type="button" onClick={() => setPicking(true)}>
            <span className="material-symbols-outlined" aria-hidden="true">person_add</span>
            {tr(people.length ? 'changeInvitees' : 'choosePeople')}
          </button>
        </div>
        {people.length ? <ul className="research-meeting-people">{people.map(member => <li key={member.id}>
          <UserAvatar className="research-calendar-avatar" name={member.name} uri={member.avatar_uri}
            cacheKey={member.avatar_cache_key} frame={member.avatar_frame_style} />
          <span>{member.name}</span>
          {!attempt && <button type="button" className="icon-button" aria-label={tr('removeInvitee') + ' ' + member.name}
            onClick={() => setInvitees(ids => ids.filter(id => id !== member.id))}>
            <span className="material-symbols-outlined" aria-hidden="true">close</span>
          </button>}
        </li>)}</ul> : <p className="research-muted">{tr('chooseInvitees')}</p>}
        {cannotSend && !attempt && <p className="research-error" role="status">{tr('inviteeLinkRequired')}</p>}
      </section>

      <section className="research-meeting-time">
        <SettingRow title={tr('allDay')} description={range.timezone} trailing={<SettingSwitch label={tr('allDay')} checked={allDay}
          onChange={setAllDay} disabled={locked} />} />
        <div className="research-meeting-time-grid">
          <div>
            <DatePickerField label={t('research.start')} value={fields.from} required onChange={from =>
              setFields(previous => ({ ...previous, from, to: previous.to === previous.from || previous.to < from ? from : previous.to }))} />
            {!allDay && <input type="time" required aria-label={tr('startTime')} value={fields.startTime}
              onChange={event => setFields(previous => ({ ...previous, startTime: event.target.value }))} />}
          </div>
          <div>
            <DatePickerField label={t('research.end')} value={fields.to} min={fields.from} required
              onChange={to => setFields(previous => ({ ...previous, to }))} />
            {!allDay && <input type="time" required aria-label={tr('endTime')} value={fields.endTime}
              onChange={event => setFields(previous => ({ ...previous, endTime: event.target.value }))} />}
          </div>
        </div>
      </section>

      <details className="research-form-options" open={Boolean(resume?.location || resume?.description) || undefined}>
        <summary>{tr('meetingOptions')}</summary>
        <label>{tr('location')}<input name="location" maxLength={1000} defaultValue={resume?.location} /></label>
        <MarkdownInput value={description} onChange={setDescription} rows={4} mobileImmersive={false} workspace />
      </details>
      <CalendarDestination groups={groups} value={{...destination,group_id:group??null}} onChange={setDestination}/>
      {!locked&&<CalendarRepeat start={fields.from||range.start.slice(0,10)} allDay zone={range.timezone} rule="" value={recurrence} onChange={setRecurrence}/>}
    </fieldset>
    <footer className="research-task-editor-footer research-meeting-submit">
      {error && <p className="research-form-error" role="alert">{error}</p>}
      <p className="research-muted">{tr(attempt ? 'sameRequest' : !groups.length ? 'noDestination' : 'inviteConfirmation')}</p>
      <button className="button" disabled={busy || (!attempt && (!group || !people.length || cannotSend))}>
        {tr(busy ? 'sending' : attempt ? 'retryMeeting' : 'sendInvitations')}{!attempt && people.length > 0 ? ` · ${people.length}` : ''}
      </button>
    </footer>
    {picking && <MemberPickerSheet title={tr('choosePeople')} initial={invitees.filter(id => !ready || ready.has(id))}
      members={candidates.map(member => ({
        ...member,
        locked: ready ? !ready.has(member.id) : false,
        lockedLabel: tr('notLinked'),
      }))} bulk={{ids:candidates.map(member=>member.id),label:t("lab.inviteReady")}} limit={19} onClose={() => setPicking(false)} onApply={setInvitees} />}
  </form>;
}
