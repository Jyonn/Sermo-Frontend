import {useState} from 'react';
import {useI18n} from '../lib/language';
import {chatMonth,chatPeriod,type ChatDay} from '../lib/library';
import {BottomSheet} from './BottomSheet';
import {UserAvatar} from './UserAvatar';
import {CalendarDatePicker} from './CalendarDatePicker';

type People={name:string;avatar?:string|null;me?:{name:string;avatar_uri?:string|null}};
type Period=ReturnType<typeof chatPeriod>;

function Voices({period,index}:{period:Period;index?:number}){
  // Both sides use the same scale so a quiet reply is still visible next to a busy day.
  const height=(n:number)=>n?4+Math.sqrt(n/period.scale)*96+'%':'0';
  return <span className="voices" aria-hidden="true">
    {period.days.map(({day,total,mine},i)=><span key={day} className={i===index?'picked':''}>
      <i style={{height:height(mine)}}/><i style={{height:height(total-mine)}}/>
    </span>)}
  </span>;
}

function Totals({people,mine,total}:{people:People;mine:number;total:number}){
  const {t,language}=useI18n();
  return <span className="voice-totals">
    {[{label:t('pair.mine'),uri:people.me?.avatar_uri,count:mine},
      {label:people.name,uri:people.avatar,count:total-mine}].map(({label,uri,count},i)=>
      <span key={i}>
        <UserAvatar className="voice-face" name={label} uri={uri??undefined}/>
        <span>{label}</span><b>{count.toLocaleString(language)}</b>
      </span>)}
  </span>;
}

export function ChatFootprints({rows,today,since,people}:{rows:ChatDay[];today:string;since:string;people:People}){
  const {t,language}=useI18n();
  const [open,setOpen]=useState(false);
  const [view,browse]=useState('');
  const [selected,pick]=useState('');
  const [date,choose]=useState('');
  const last=rows[rows.length-1]?.day;
  if(!last)return null;
  const end=Date.parse(today)-Date.parse(last)>=30*86400000?last:today;
  const start=new Date(Date.parse(end)-29*86400000).toISOString().slice(0,10);
  const recent=chatPeriod(rows,start,end);
  const month=view||today.slice(0,7);
  const period=chatMonth(rows,month,since,today);
  const length=period.days.length;
  const index=selected?Math.max(0,period.days.findIndex(row=>row.day===selected)):period.peak;
  const focus=period.days[index];
  const format=(day:string,options:Intl.DateTimeFormatOptions={month:'short',day:'numeric'})=>
    new Date(day+'T12:00').toLocaleDateString(language,options);
  const summary=(value:Period)=>t('pair.monthly',{days:value.active,messages:value.total.toLocaleString(language)});
  function move(delta:number){
    const next=new Date(month+'-01');
    next.setUTCMonth(next.getUTCMonth()+delta);
    browse(next.toISOString().slice(0,7));
    pick('');
  }
  return <section className="pair-trail">
    <h3>{t('pair.rhythm')}</h3>
    <button type="button" className="trail-cover" onClick={()=>{
      browse(last.slice(0,7));pick('');setOpen(true);
    }}>
      <span className="trail-caption">
        <strong>{end===today?t('pair.recent'):format(start)+' – '+format(end,{year:'numeric',month:'short',day:'numeric'})}</strong>
        <small>{summary(recent)}</small>
        <span aria-hidden="true" className="material-symbols-outlined">chevron_right</span>
      </span>
      <Voices period={recent}/>
      <Totals people={people} {...recent}/>
    </button>
    <BottomSheet open={open} title={t('pair.rhythm')} onClose={()=>setOpen(false)} className="pair-sheet">
      <div className="pair-space trail-detail">
        <div className="pair-line pair-month">
          <button className="pair-icon" aria-label={t('datePicker.previousMonth')} disabled={month<=since.slice(0,7)} onClick={()=>move(-1)}>
            <span className="material-symbols-outlined">chevron_left</span>
          </button>
          <button className="trail-jump" onClick={()=>choose(focus?.day??today)}>
            <strong>{format(month+'-01',{year:'numeric',month:'long'})}</strong>
            <span aria-hidden="true" className="material-symbols-outlined">expand_more</span>
          </button>
          <button className="pair-icon" aria-label={t('datePicker.nextMonth')} disabled={month>=today.slice(0,7)} onClick={()=>move(1)}>
            <span className="material-symbols-outlined">chevron_right</span>
          </button>
        </div>
        <small>{period.total?summary(period):t('pair.empty')}</small>
        {focus&&period.total>0&&<>
          <div className="trail-scrub">
            <Voices period={period} index={index}/>
            {length>1&&<input type="range" min={0} max={length-1} value={index} aria-label={t('pair.scrub')}
              aria-valuetext={format(focus.day)+' · '+t('lib.count',{count:focus.total})}
              onChange={e=>pick(period.days[e.currentTarget.valueAsNumber].day)}/>}
          </div>
          <div className="trail-labels"><small>{format(period.days[0].day)}</small>
            {length>1&&<small>{format(period.days[length-1].day)}</small>}</div>
          <div className="trail-day" aria-live="polite">
            <div className="trail-caption">
              <strong>{format(focus.day,{month:'short',day:'numeric',weekday:'short'})}</strong>
              <small>{t('lib.count',{count:focus.total})}</small>
            </div>
            <Totals people={people} {...focus}/>
          </div>
          {length>1&&<div className="trail-caption">
            <small>{t('pair.scrub')}</small>
            <button className="pair-add" onClick={()=>pick('')} aria-pressed={index===period.peak}>{t('pair.peak')}</button>
          </div>}
        </>}
        <BottomSheet open={!!date} title={t('calendarDate.select')} onClose={()=>choose('')} className="selection-sheet calendar-date-sheet">
          <CalendarDatePicker value={date} min={since} max={today} onChange={choose}
            onDone={()=>{browse(date.slice(0,7));pick(date);choose('');}}/>
        </BottomSheet>
      </div>
    </BottomSheet>
  </section>;
}
