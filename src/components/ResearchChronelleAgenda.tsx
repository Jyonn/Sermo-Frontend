import {useEffect, useMemo, useRef, useState} from 'react';
import {calendarWeek} from '../lib/researchSchedule';
import {useResearchSchedule} from '../lib/useResearchSchedule';
import {CalendarFrame} from './ChronelleFrame';
import {ResearchScheduleGrid} from './ResearchScheduleGrid';
import './ResearchSchedule.css';
import {useI18n} from '../lib/language';
import {eventOverlapsDay, eventDateRange, defaultTimezone, eventScope, useChronelleCopy, useChronelleQuery, useChronelleWrite, type CalendarEvent, type ChronelleGroup, type RecurrenceScope} from '../lib/researchChronelle';
import {meetingLocalTime, meetingRangeFromFields, newMeetingRange, shiftMeetingDay} from '../lib/researchMeetingTime';
import type {CalendarRange} from '../lib/chronelleBridge';
import type {CalendarSync} from './ResearchChronelleManage';
import {DatePickerField} from './DatePickerField';
import {SettingSelect} from './SettingRow';
import {QuietState} from './BoundaryState';
import {ConfirmDialog} from './ConfirmDialog';
import {SettingsDialog} from './SettingsDialog';
import {SideDrawer} from './SideDrawer';
import {EventOverview, ResearchChronelleEditor, type CalendarEventDraft} from './ResearchChronelleEvent';

type Intent = 'edit'|'delete'|'invite';
export type InvitationSelection = {id:string; occurrence?:string};
const dateUTC=(day:string)=>new Date(day+'T12:00:00Z');

export function ChronelleLoad({loading,error,onRetry,children}:{loading:boolean;error?:unknown;onRetry:()=>void;children:React.ReactNode}) {
  const {t}=useI18n();
  const {copy,errorText}=useChronelleCopy();
  if(loading)return <p className="research-muted" role="status">{t('common.loading')}</p>;
  if(error)return <QuietState icon="event_busy" title={copy('failed')} description={errorText(error)}
    action={<button type="button" className="ghost-button" onClick={onRetry}>{t('common.retry')}</button>}/>;
  return children;
}

export function ResearchChronelleAgenda({project,groups,writable,revision,reload,openInvitation,zone=defaultTimezone,weekStart=1,sync,members,onMeeting}:{
  project:number;groups:ChronelleGroup[];writable:boolean;revision:number;reload:()=>void;
  openInvitation:(item:InvitationSelection)=>void; zone?:string;weekStart?:number;sync?:CalendarSync;
  members:number[];onMeeting:(range:CalendarRange)=>void;
}) {
  const {t,language}=useI18n();
  const {copy,errorText}=useChronelleCopy();
  const today=meetingLocalTime(new Date().toISOString(),zone).slice(0,10);
  const [day,setDay]=useState(today);
  const position=useRef({hour:7.5,left:0});
  const [group,setGroup]=useState('');
  const [search,setSearch]=useState('');
  const [filter,setFilter]=useState('');
  const [mode,setMode]=useState<'day'|'week'|'list'>(()=>window.matchMedia('(max-width: 719px)').matches?'day':'week');
  const [drag,setDrag]=useState(false);
  const [newRange,setNewRange]=useState<CalendarRange>();
  const [selected,setSelected]=useState<CalendarEvent>();
  const selection=members.join(',');
  const shared=members.length>0;
  const week=useMemo(()=>calendarWeek(day,weekStart),[day,weekStart]);
  const dateRange=meetingRangeFromFields({from:week[0],to:week[6],startTime:'00:00',endTime:'00:00'},zone,true,Infinity);
  const team=useResearchSchedule(project,members,day,zone,dateRange,revision);
  const view=team.filtered && mode==='week' ? 'day' : mode;
  const list=view==='list';
  const period=view==='week'?week:[day];
  const result=useChronelleQuery<CalendarEvent[]>(project,shared?null:'events',{
    start:dateRange.start,end:dateRange.end,...(list&&group?{group_id:group}:{}),...(list&&filter?{q:filter}:{}),
  },revision);
  const write=useChronelleWrite(project);
  const rows:CalendarEvent[]=shared ? (team.value?.events??[]).map(entry=>({
    ...entry, title:entry.locked?t('chronelle.busy'):entry.title||t('chronelle.untitled'),timezone:zone,
  })) : result.value??[];
  const format=(date:string,options:Intl.DateTimeFormatOptions)=>new Intl.DateTimeFormat(language,{...options,timeZone:'UTC'}).format(dateUTC(date));
  const visible=rows.filter(event=>eventOverlapsDay(event,day,zone));
  const stopSelect=()=>setSelected(undefined);
  const open=(event:CalendarEvent)=>!shared && event.invitation_id
    ?openInvitation({id:event.invitation_id,occurrence:event.recurring?event.start:undefined}):setSelected(event);
  const single=view==='day'||team.filtered;
  const change=(direction:number)=>setDay(shiftMeetingDay(day,direction*(single?1:7)));
  const previous=single?t('chronelle.previousDay'):copy('previousWeek');
  const next=single?t('chronelle.nextDay'):copy('nextWeek');
  const loading=shared?!team.value&&!team.error:result.loading;
  const error=shared?team.error:result.error;
  const incomplete=shared && team.value && !team.value.known;
  useEffect(()=>{setSelected(undefined);setDrag(false);},[selection]);
  useEffect(()=>{if(shared&&!team.value)setSelected(undefined);},[shared,team.value]);
  const fallback=team.fallback;
  if (fallback?.length) return <CalendarFrame url={fallback[0].url} tokens={fallback.map(d=>d.token)}
    date={day} onRange={onMeeting} onRenew={team.retry}/>;
  return <section className="research-native-agenda" aria-label={copy('schedule')}>
    <header className="schedule-toolbar">
      <div className="schedule-navigation">
        <button type="button" className="research-schedule-tool" aria-label={previous} title={previous} onClick={()=>change(-1)}><span aria-hidden="true" className="material-symbols-outlined">chevron_left</span></button>
        <DatePickerField label={copy('selectDate')} required value={day} onChange={setDay}/>
        <button type="button" className="research-schedule-tool" aria-label={next} title={next} onClick={()=>change(1)}><span aria-hidden="true" className="material-symbols-outlined">chevron_right</span></button>
        <button type="button" className="schedule-today" onClick={()=>setDay(today)}>{copy('today')}</button>
      </div>
      <div className="schedule-mode" role="group" aria-label={copy('schedule')}>
        {(['day','week','list'] as const).map(option=>option==='week' && team.filtered?null:
          <button type="button" key={option} aria-pressed={option===view} onClick={()=>{setMode(option);setDrag(false);}}>{copy('view.'+option)}</button>)}
      </div>
      <div className="schedule-actions">
        <button type="button" className="research-schedule-tool" title={t('research.calendarFrame.calendarRefresh')}
          aria-label={t('research.calendarFrame.calendarRefresh')} onClick={shared?(error?team.retry:team.refresh):result.refresh}>
          <span aria-hidden="true" className="material-symbols-outlined">refresh</span>
        </button>
        {!list && writable && <button type="button" aria-pressed={drag} className="schedule-drag" title={copy('touchDrag')}
          onClick={()=>setDrag(value=>!value)}>{copy(drag?'scroll':'drag')}</button>}
        {!shared && writable && <button type="button" aria-label={copy('newEvent')} title={copy('newEvent')} className="schedule-new" onClick={()=>{
          const range=day===today?newMeetingRange(Date.now(),zone):meetingRangeFromFields({from:day,to:day,startTime:'09:00',endTime:'09:30'},zone,false);
          setNewRange(range);
        }}><span className="material-symbols-outlined" aria-hidden="true">add</span>{copy('newEvent')}</button>}
      </div>
    </header>
    {incomplete && <div role="status" className="schedule-limited">{t('research.calendarFrame.embedPartial')}</div>}
    {list && <>
      <div className="research-agenda-week" role="group" aria-label={copy('week')}>
        {week.map(date=><button type="button" key={date} aria-pressed={date===day} aria-current={date===today?'date':undefined}
          aria-label={format(date,{dateStyle:'full'})} onClick={()=>setDay(date)}>
          <span>{format(date,{weekday:'short'})}</span><strong>{dateUTC(date).getUTCDate()}</strong>
          <i data-has-event={rows.some(event=>eventOverlapsDay(event,date,zone))} aria-hidden="true"/>
        </button>)}
      </div>
      {!shared && <div className="research-agenda-filters">
        <form className="research-task-search" onSubmit={event=>{event.preventDefault();setFilter(search.trim());}}>
          <span className="material-symbols-outlined" aria-hidden="true">search</span>
          <input aria-label={copy('search')} placeholder={copy('search')} type="search" maxLength={200} value={search}
            onChange={event=>{setSearch(event.target.value);if(!event.target.value)setFilter('');}}/>
          {search&&<button type="submit" className="ghost-button">{copy('searchAction')}</button>}
        </form>
        <SettingSelect compact label={copy('calendarGroup')} value={group}
          options={[{value:'',label:copy('allCalendars')},...groups.map(item=>({value:String(item.id),label:item.name}))]} onChange={setGroup}/>
      </div>}
    </>}
    {loading ? <p className="research-muted" role="status">{t('common.loading')}</p> :
      error ? <QuietState icon="event_busy" title={t('research.calendarFrame.embedFailed')} description={errorText(error)}
        action={<button type="button" className="ghost-button" onClick={shared?team.retry:result.refresh}>{t('common.retry')}</button>}/> :
      !list ? <ResearchScheduleGrid position={position} key={selection+':'+view+':'+period[0]} days={period} day={day} zone={zone} rows={rows}
        shared={shared} writable={writable} drag={drag} onDay={setDay} onOpen={open} onMeeting={onMeeting} onCreate={setNewRange}/> :
      <div className="research-agenda-list">
        {visible.length ? visible.map(event=><button type="button" className="research-agenda-row" key={event.id+':'+event.start}
          onClick={()=>open(event)}>
          <time>{event.all_day?copy('allDay'):new Intl.DateTimeFormat(language,{timeStyle:'short',timeZone:zone}).format(new Date(event.start))}</time>
          <span className="research-agenda-accent" style={{backgroundColor:event.color}} aria-hidden="true"/>
          <span className="research-agenda-copy"><strong>{event.title}</strong><small>{event.location||groups.find(group=>group.id===event.group_id)?.name||eventDateRange(event,language,zone)}</small></span>
          {event.conflict&&<span className="research-agenda-tag">{copy('syncConflict')}</span>}
          {event.tentative&&<span className="research-agenda-tag">{copy('tentative')}</span>}
          {event.recurring&&<span className="material-symbols-outlined" aria-label={copy('recurring')}>repeat</span>}
          <span className="material-symbols-outlined" aria-hidden="true">chevron_right</span>
        </button>):<QuietState icon="event_available" title={incomplete?t('chronelle.limitedVisibility'):copy(!shared&&filter?'noSearchResults':'emptyDay')}/>}
      </div>}
    {newRange&&<SideDrawer open showTitle title={copy('newEvent')} historyKey="research-new-event" onClose={()=>setNewRange(undefined)} className="research-workflow-drawer">
      <ResearchChronelleEditor range={newRange} groups={groups} calendarId={list&&group?Number(group):null} remoteCalendars={sync?.calendars}
        onSave={async draft=>{await write('events','POST',draft);setNewRange(undefined);reload();}}/>
    </SideDrawer>}
    {selected && (shared ? <SideDrawer open showTitle title={copy('eventDetails')} historyKey="research-shared-event"
      onClose={stopSelect} className="research-workflow-drawer">
      <div className="schedule-shared-detail"><EventOverview event={selected} groups={[]}/></div>
    </SideDrawer> : <EventDetail key={selected.id+':'+selected.start} project={project} entry={selected} groups={groups} writable={writable}
      sync={sync} onClose={stopSelect} onChanged={()=>{stopSelect();reload();}} openInvitation={openInvitation}/>)}
  </section>;
}

function EventDetail({project,entry,groups,writable,sync,onClose,onChanged,openInvitation}:{
  project:number;entry:CalendarEvent;groups:ChronelleGroup[];writable:boolean;sync?:CalendarSync;
  onClose:()=>void;onChanged:()=>void;openInvitation:(item:InvitationSelection)=>void;
}) {
  const {t}=useI18n();
  const {copy,errorText}=useChronelleCopy();
  const [intent,setIntent]=useState<Intent>();
  const [scoping,setScoping]=useState<Intent>();
  const [scope,setScope]=useState<RecurrenceScope>('all');
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [remoteChoice,setRemoteChoice]=useState<'local'|'remote'>();
  const rangeDetail=useChronelleQuery<CalendarEvent>(project,entry.holiday?null:`event/${entry.id}`,entry.recurring?{occurrence_start:entry.start}:undefined);
  const allDetail=useChronelleQuery<CalendarEvent>(project,intent==='edit'&&scope==='all'&&entry.recurring?`event/${entry.id}`:null);
  const event=entry.holiday?entry:rangeDetail.value;
  const writableEvent=event&&!entry.holiday&&writable;
  const repeating=Boolean(entry.recurring||event?.rrule);
  const editing=intent==='edit'||intent==='invite';
  const editSource=(intent==='edit'&&scope==='all'&&entry.recurring)?allDetail.value:event;
  const change=useChronelleWrite(project);
  function choose(action:Intent) {
    setError('');
    if(repeating)setScoping(action);
    else {setScope('all');setIntent(action);}
  }
  async function saveEvent(draft:CalendarEventDraft,emails:string[]) {
    if(!event?.revision)return;
    const context={revision:event.revision,...eventScope(scope,entry.start)};
    if(intent==='invite') {
      const result=await change<{id:string}>('invitations','POST',{...draft,event_uid:event.id,
        client_id:invitationKey,emails,revision:event.revision,...(repeating?eventScope(scope,entry.start):{})});
      onChanged();openInvitation({id:result.id});
      return;
    }
    await change(`event/${event.id}`,'PATCH',{...draft,...context});
    onChanged();
  }
  const [invitationKey]=useState(()=>crypto.randomUUID());
  async function confirmAction() {
    if(busy||!event?.revision)return;
    setBusy(true);setError('');
    try{
      if(remoteChoice)await change(`resolve/${event.id}`,'POST',{choice:remoteChoice,revision:event.revision});
      else await change(`event/${event.id}`,'DELETE',{revision:event.revision,...eventScope(scope,entry.start)});
      onChanged();
    }catch(cause){setError(errorText(cause));}
    finally{setBusy(false);}
  }
  return <SideDrawer open showTitle title={copy(intent==='invite'?'sendInvitation':editing?'editEvent':'eventDetails')}
    historyKey="research-event" className="research-workflow-drawer" onClose={onClose}>
    <ChronelleLoad loading={rangeDetail.loading} error={rangeDetail.error} onRetry={rangeDetail.refresh}>
      {event&&(!editing ? <EventOverview event={event} groups={groups}>
        {writableEvent&&<div className="research-chronelle-actions">
          {event.conflict ? <>
            <button type="button" className="ghost-button" onClick={()=>setRemoteChoice('remote')}>{copy('useRemote')}</button>
            <button type="button" className="button" onClick={()=>setRemoteChoice('local')}>{copy('useLocal')}</button>
          </> : <>
            <button type="button" className="ghost-button research-chronelle-danger" onClick={()=>choose('delete')}>{copy('deleteEvent')}</button>
            <button type="button" className="ghost-button" onClick={()=>choose('invite')}>{copy('addGuests')}</button>
            <button type="button" className="button" onClick={()=>choose('edit')}>{copy('editEvent')}</button>
          </>}
        </div>}
      </EventOverview> : <ChronelleLoad loading={allDetail.loading} error={allDetail.error} onRetry={allDetail.refresh}>
        {editSource&&<ResearchChronelleEditor key={intent+scope} initial={editSource} range={{...editSource,timezone:editSource.timezone||defaultTimezone}}
          groups={groups} remoteCalendars={sync?.calendars} repeat={scope!=='single'} invitationEmails={intent==='invite'}
          onCancel={()=>setIntent(undefined)} onSave={saveEvent}/>}
      </ChronelleLoad>)}
    </ChronelleLoad>
    <SettingsDialog open={!!scoping} title={copy('scope')} onClose={()=>setScoping(undefined)}>
      <div className="research-chronelle-scope">
        {(scoping==='invite'?['single','future']:['single','future','all']).map(value=><button key={value} type="button" className="ghost-button" onClick={()=>{
          setScope(value as RecurrenceScope);setIntent(scoping);setScoping(undefined);
        }}>{copy('scope.'+value)}</button>)}
      </div>
    </SettingsDialog>
    <ConfirmDialog open={intent==='delete'||!!remoteChoice} danger={intent==='delete'} busy={busy} title={remoteChoice?copy('syncConflict'):copy('deleteEvent')}
      description={remoteChoice?copy(remoteChoice==='remote'?'useRemote':'useLocal'):copy('scope.'+scope)}
      onClose={()=>{setIntent(undefined);setRemoteChoice(undefined);setError('');}} onConfirm={()=>void confirmAction()}>
      {error&&<p role="alert" className="research-form-error">{error}</p>}
    </ConfirmDialog>
  </SideDrawer>;
}
