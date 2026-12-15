import {useEffect, useLayoutEffect, useMemo, useRef, useState, type MutableRefObject} from 'react';
import {useI18n} from '../lib/language';
import type {CalendarRange} from '../lib/chronelleBridge';
import {eventDateRange, useChronelleCopy, type CalendarEvent} from '../lib/researchChronelle';
import {calendarColumns, calendarSlot, clockLabel} from '../lib/researchSchedule';
import {meetingLocalTime, shiftMeetingDay} from '../lib/researchMeetingTime';
import {showToast} from '../lib/toast';

type Slot = {date:string; first:number; last:number};
const hours = Array.from({length:24}, (_,i) => i);
const clampSlot = (n:number) => Math.max(0, Math.min(47, n));

export function ResearchScheduleGrid({days, day, zone, rows, writable, shared, drag, onDay, onOpen, onMeeting, onCreate, position}:{
  position:MutableRefObject<{hour:number; left:number}>;
  days:string[]; day:string; zone:string; rows:CalendarEvent[]; writable:boolean; shared:boolean; drag:boolean;
  onDay:(date:string)=>void; onOpen:(event:CalendarEvent)=>void;
  onMeeting:(range:CalendarRange)=>void; onCreate:(range:CalendarRange)=>void;
}) {
  const {t,language} = useI18n();
  const {copy} = useChronelleCopy();
  const viewport = useRef<HTMLDivElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [draft, setDraft] = useState<Slot>();
  const gesture = useRef<{id:number; slot:Slot; tapOnly:boolean}>();
  const preview = useRef<HTMLDivElement>(null);
  // WebKit may retarget the synthetic click after a blank-slot tap to a nearby event.
  const pickedSlot = useRef(false);
  const [now,setNow] = useState(Date.now);
  useEffect(() => {
    const timer = window.setInterval(()=>setNow(Date.now()),60000);
    return () => window.clearInterval(timer);
  }, []);
  const wall = meetingLocalTime(new Date(now).toISOString(),zone);
  const today = wall.slice(0,10);
  const minute = Number(wall.slice(11,13))*60 + Number(wall.slice(14,16));
  const columns = useMemo(()=>calendarColumns(rows, days, zone),[rows, days, zone]);
  const weekday = new Intl.DateTimeFormat(language,{weekday:'short',timeZone:'UTC'});
  const extra = Math.max(...columns.map(c=>c.allDay.length))-1;
  const multi = days.length > 1;
  useLayoutEffect(() => {
    const scroller = viewport.current!;
    const track = scroller.querySelector<HTMLElement>('.schedule-hours')!;
    scroller.scrollTop = track.offsetHeight * position.current.hour/24;
    if (multi) scroller.scrollLeft = position.current.left;
    const page = scroller.closest<HTMLElement>('.research-direct-workspace');
    const board = scroller.closest<HTMLElement>('.research-native-agenda');
    if (page && board && window.matchMedia('(max-height: 560px)').matches) {
      const hidden = board.getBoundingClientRect().bottom - page.getBoundingClientRect().bottom;
      if (hidden > 0) page.scrollTop += hidden;
    }
  }, [position,multi]);
  useLayoutEffect(() => {
    const scroller = viewport.current!;
    const cell = scroller.querySelector<HTMLElement>('[aria-pressed="true"].schedule-date');
    if (!cell) return;
    const left = cell.offsetLeft, right = left + cell.offsetWidth;
    if (left < scroller.scrollLeft + 48 || right > scroller.scrollLeft + scroller.clientWidth) {
      scroller.scrollLeft = left - (scroller.clientWidth-cell.offsetWidth)/2;
    }
  }, [day,multi]);

  function choose(slot:Slot, meeting:boolean) {
    try {
      const allDay = slot.first === -1;
      const range = calendarSlot(slot.date,Math.max(0,slot.first),Math.max(0,slot.last),zone,allDay);
      onDay(slot.date);
      // Meeting slots are instants. Chronelle's all-day editor expects floating dates.
      if (meeting) onMeeting(range);
      else onCreate(allDay ? {...range, start:slot.date, end:shiftMeetingDay(slot.date,1)} : range);
      setDraft(undefined);
    } catch {showToast(t('research.calendarUI.invalidTime'));}
  }

  function trackSlot(element:HTMLDivElement, y:number) {
    const box = element.getBoundingClientRect();
    return clampSlot(Math.floor((y-box.top)*48/box.height));
  }
  const summary = (event:CalendarEvent) => event.title + ' · ' + eventDateRange(event,language,zone);
  const slotText = draft && (draft.first === -1 ? copy('allDay') :
    clockLabel(Math.min(draft.first,draft.last)*30)+' – '+clockLabel((Math.max(draft.first,draft.last)+1)*30));

  return <>
    {draft && <div ref={preview} className="schedule-preview" role="group" aria-label={copy('preview')}>
      <strong aria-live="polite">{draft.date.slice(5)} · {slotText}</strong>
      {!shared && <button type="button" onClick={()=>choose(draft,false)}>{copy('newEvent')}</button>}
      <button type="button" onClick={()=>choose(draft,true)}>{t('lab.meetingNew')}</button>
      <button type="button" aria-label={t('common.cancel')} onClick={()=>setDraft(undefined)}>
        <span className="material-symbols-outlined" aria-hidden="true">close</span>
      </button>
    </div>}
    <div className="schedule-scroll" ref={viewport} tabIndex={0} role="region" aria-label={copy('schedule')}
      onScroll={e=>{
        const el=e.currentTarget;
        const height=el.querySelector<HTMLElement>('.schedule-hours')?.offsetHeight;
        if (height) position.current.hour=24*el.scrollTop/height;
        if (multi) position.current.left=el.scrollLeft;
      }}
      onPointerDownCapture={()=>{pickedSlot.current=false;}}
      onClickCapture={e=>{
        if (pickedSlot.current && e.detail>0) {
          pickedSlot.current=false;
          e.stopPropagation();
        }
      }}
      onKeyDown={e=>{if(e.key==='Escape')setDraft(undefined);}}>
      <div className="schedule-track" data-week={multi}>
        <div className="schedule-cap">
          <div className="schedule-row schedule-dates">
            <span className="schedule-axis">{copy('timeAxis')}</span>
            {days.map(date=><button className="schedule-date" key={date} type="button" aria-pressed={date===day}
              aria-current={date===today?'date':undefined} aria-label={date} onClick={()=>onDay(date)}>
              <span>{weekday.format(new Date(date+'T12:00Z'))}</span><strong>{Number(date.slice(8))}</strong>
            </button>)}
          </div>
          <div className="schedule-row schedule-all" data-expanded={expanded}>
            <div className="schedule-axis">
              {extra>0 ? <button type="button" aria-expanded={expanded} onClick={()=>setExpanded(v=>!v)}>
                {copy('allDay')}<span aria-hidden="true" className="material-symbols-outlined">{expanded?'expand_less':'expand_more'}</span>
              </button> : copy('allDay')}
            </div>
            {columns.map(({date,allDay})=><div key={date} className="schedule-all-day">
              {allDay.slice(0,expanded?undefined:1).map((event,i)=><button type="button" key={i}
                className="schedule-all-event" onClick={()=>onOpen(event)} title={summary(event)}>{event.title}</button>)}
              {!expanded && allDay.length>1 && <button type="button" className="schedule-count" onClick={()=>setExpanded(true)}
                aria-label={copy('moreEvents',{count:allDay.length-1})}>+{allDay.length-1}</button>}
              {writable && <button type="button" className="schedule-add" aria-label={date+' '+copy('addAllDay')}
                aria-pressed={draft?.date===date && draft.first===-1}
                onClick={()=>setDraft({date,first:-1,last:-1})}>+</button>}
            </div>)}
          </div>
        </div>
        <div className="schedule-row schedule-body">
          <div className="schedule-hours" aria-hidden="true">
            {hours.map(h=><span key={h}>{clockLabel(h*60)}</span>)}
          </div>
          {columns.map(({date,timed})=><div key={date} className="schedule-column" data-date={date}
            data-drag={drag && writable} tabIndex={writable?0:undefined} role="group" aria-label={date+' · '+copy('pickTime')}
            onPointerDown={e=>{
              if (!writable || !e.isPrimary || e.button!==0 || e.target!==e.currentTarget) return;
              const first = trackSlot(e.currentTarget,e.clientY);
              gesture.current = {id:e.pointerId,slot:{date,first,last:first},tapOnly:e.pointerType==='touch'&&!drag};
              e.currentTarget.setPointerCapture(e.pointerId);
            }}
            onPointerMove={e=>{
              const state=gesture.current;
              if (!state || state.tapOnly || state.id!==e.pointerId) return;
              const last=trackSlot(e.currentTarget,e.clientY);
              if (state.slot.last!==last) {
                state.slot={...state.slot,last};
                setDraft(state.slot);
              }
            }}
            onPointerUp={e=>{
              if (gesture.current?.id===e.pointerId) {
                pickedSlot.current = true;
                setDraft(gesture.current.slot);
                gesture.current=undefined;
              }
            }}
            onPointerCancel={()=>{
              if (gesture.current && !gesture.current.tapOnly) setDraft(undefined);
              gesture.current=undefined;
            }}
            onKeyDown={e=>{
              if (!writable || e.target!==e.currentTarget || !['ArrowUp','ArrowDown','Enter',' '].includes(e.key)) return;
              e.preventDefault();
              const prev=draft?.date===date && draft.first>=0 ? draft : undefined;
              if (prev && (e.key==='Enter'||e.key===' ')) {
                preview.current?.querySelector('button')?.focus();
                return;
              }
              const last=prev ? clampSlot(prev.last+(e.key==='ArrowDown'?1:-1)) : 18;
              setDraft({date,first:e.shiftKey&&prev ? prev.first : last,last});
              const scroller=viewport.current!;
              scroller.scrollTop=Math.max(0,last*e.currentTarget.offsetHeight/48-scroller.clientHeight/3);
            }}>
            {timed.map(({event,start,end,until,lane,lanes},i)=><button type="button" key={i} className="schedule-entry" data-narrow={lanes>1 && multi}
              data-busy={'locked' in event && event.locked===true} title={summary(event)} aria-label={summary(event)} onClick={()=>onOpen(event)}
              style={{top:start/14.4+'%',height:(end-start)/14.4+'%',insetInlineStart:lane*100/lanes+'%',
                width:100/lanes+'%',borderInlineStartColor:event.color}}>
              <strong>{event.title}</strong><span>{clockLabel(start)}<span> – {clockLabel(until)}</span>{event.location?' · '+event.location:''}</span>
            </button>)}
            {date===today && <div className="schedule-now" style={{top:minute/14.4+'%'}}/>}
            {draft?.date===date && draft.first>=0 && <div className="schedule-draft"
              style={{top:Math.min(draft.first,draft.last)/48*100+'%',height:(Math.abs(draft.first-draft.last)+1)/48*100+'%'}}>
              {slotText}
            </div>}
          </div>)}
        </div>
      </div>
    </div>
  </>;
}
