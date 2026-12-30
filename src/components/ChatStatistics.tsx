import {useEffect,useState} from 'react';
import {api} from '../lib/api';
import {averageWeek,formats,peakIndex,type ChatStats,type Counts,type StatsPeriod,shanghaiDay} from '../lib/library';
import {useI18n} from '../lib/language';
import {BottomSheet} from './BottomSheet';
import {UserAvatar} from './UserAvatar';
import {StickerImage} from './StickerImage';
import './ChatStatistics.css';

type People={name:string;avatar?:string|null;me?:{name:string;avatar_uri?:string|null}};
const periods:StatsPeriod[]=['30','90','year','all'];
const sum=([a,b]:Counts)=>a+b;
const time=(hour:number)=>String(hour).padStart(2,'0')+':00';
const hourRange=(hour:number)=>time(hour)+' – '+time((hour+1)%24);

function Clock({hours,index,select}:{hours:Counts[];index:number;select?:(hour:number)=>void}){
  const {t,language}=useI18n();
  const max=Math.max(1,...hours.flat());
  const choose=(x:number,y:number)=>{
    if(Math.hypot(x,y)>49)select?.((Math.round(Math.atan2(x,-y)*12/Math.PI)+24)%24);
  };
  return <svg className="duet-clock" viewBox="-136 -136 272 272"
    aria-hidden={!select} tabIndex={select?0:undefined} role={select?'slider':undefined}
    aria-label={t('chatStats.hourSelect')} aria-valuemin={0} aria-valuemax={23}
    aria-valuenow={index} aria-valuetext={hourRange(index)+' '+t('lib.count',{count:sum(hours[index])})}
    onKeyDown={e=>{
      const keys:Record<string,number>={ArrowRight:(index+1)%24,ArrowUp:(index+1)%24,ArrowLeft:(index+23)%24,ArrowDown:(index+23)%24,Home:0,End:23};
      if(select&&Object.prototype.hasOwnProperty.call(keys,e.key)){e.preventDefault();select(keys[e.key]);}
    }}
    onPointerDown={e=>{
      if(!select)return;
      const rect=e.currentTarget.getBoundingClientRect();
      choose((e.clientX-rect.left)*272/rect.width-136,(e.clientY-rect.top)*272/rect.height-136);
    }}>
    <circle r="109" fill="none" stroke="currentColor" strokeOpacity=".1"/>
    {hours.map((counts,h)=><g key={h} transform={'rotate('+h*15+')'}>
      {index===h&&<path d="M-7 -55 L-14 -106 Q0 -110 14 -106 L7 -55Z" fill="currentColor" opacity=".1"/>}
      <circle cy="-109" r={index===h?3:1.2} fill="currentColor" opacity={index===h?1:.36}/>
      {counts.map((v,i)=><line key={i} x1={i?3.4:-3.4} x2={i?3.4:-3.4} y1="-60"
        y2={-60-42*v/max} stroke={i?'var(--peer)':'var(--me)'} strokeLinecap="round"
        strokeWidth="5.4" opacity={!v ? .14 : index===h ? 1 : .82}/>)}
      {h%3===0&&<text y="-124" transform={'rotate('+(-h*15)+' 0 -124)'}>{h}</text>}
    </g>)}
    <text className="clock-time" y={select?-9:0}>{time(index)}</text>
    {select&&<text y="15">{t('chatStats.together',{n:sum(hours[index]).toLocaleString(language)})}</text>}
  </svg>;
}

export function ChatStatistics({scope,peer,hours,people}:{scope:string;peer:number;hours:Counts[];people:People}){
  const {t}=useI18n();
  const [open,show]=useState(false);
  const peak=peakIndex(hours);
  return <section className="duet">
    <h3>{t('chatStats.title')}
      <button className="pair-add" onClick={()=>show(true)}>{t('chatStats.open')}<span aria-hidden="true" className="material-symbols-outlined">chevron_right</span></button>
    </h3>
    <button className="duet-preview" onClick={()=>show(true)}>
      <Clock hours={hours} index={peak}/>
      <span><small>{t('chatStats.lifetime')}</small><strong>{hourRange(peak)}</strong>{t('chatStats.most')}</span>
    </button>
    <BottomSheet open={open} title={t('chatStats.title')} className="duet-sheet" onClose={()=>show(false)}>
      {open&&<Report scope={scope} peer={peer} people={people}/>}
    </BottomSheet>
  </section>;
}

function Report({scope,peer,people}:{scope:string;peer:number;people:People}){
  const {t}=useI18n();
  const [period,setPeriod]=useState<StatsPeriod>('all');
  const [loaded,setLoaded]=useState<{period:StatsPeriod;data:ChatStats}>();
  const [failed,fail]=useState(false);
  const [refresh,retry]=useState(0);
  const pending=loaded?.period!==period;
  useEffect(()=>{
    if(!pending)return;
    let active=true;
    api.chatStats(scope,peer,period).then(data=>{
      if(!data.hours)throw new Error('Unavailable statistics');
      if(active)setLoaded({data,period});
    }).catch(()=>{if(active)fail(true);});
    return ()=>{active=false;};
  },[scope,peer,period,pending,refresh]);
  return <div className="pair-space duet">
    <div className="duet-filters" role="group" aria-label={t('chatStats.range')}>
      {periods.map(p=><button key={p} aria-pressed={period===p} onClick={e=>{
        e.currentTarget.closest('.sheet-body')?.scrollTo(0,0);
        fail(false);setPeriod(p);retry(n=>n+1);
      }}>{t(`chatStats.${p}`)}</button>)}
    </div>
    {failed?<button className="duet-retry" onClick={()=>{fail(false);retry(n=>n+1);}}>{t('lib.error')} · {t('common.retry')}</button>
      :<div aria-busy={pending}>
        {pending&&<progress/>}
        {loaded&&(loaded.data.hours.some(sum)?<Charts key={loaded.period} people={people} data={loaded.data}/>:<p>{t('chatStats.empty')}</p>)}
      </div>}
  </div>;
}

function Comparison({people,values}:{people:People;values:Counts}){
  const {t,language}=useI18n();
  return <div className="duet-pair">
    {values.map((v,i)=><span key={i}>
      <UserAvatar className="duet-face" name={i?people.name:people.me?.name??t('pair.mine')}
        uri={(i?people.avatar:people.me?.avatar_uri)??undefined}/>
      <span>{i?people.name:t('pair.mine')}</span>
      <b>{v.toLocaleString(language,{maximumFractionDigits:1})}</b>
    </span>)}
  </div>;
}

function Charts({people,data}:{people:People;data:ChatStats}){
  const {t,language}=useI18n();
  const {hours,openers,longest,busiest,stickers}=data;
  const [hour,pick]=useState(()=>peakIndex(hours));
  const week=averageWeek(data);
  const [day,choose]=useState(()=>peakIndex(week));
  const max=Math.max(...week.flat());
  const totals=[0,1].map(i=>hours.reduce((n,row)=>n+row[i],0));
  const weekday=(d:number,style:'long'|'narrow'='long')=>new Date(2024,0,1+d).toLocaleDateString(language,{weekday:style});
  const number=(n:number)=>n.toLocaleString(language,{maximumFractionDigits:1});
  const when=(ts:number)=>new Date(ts*1000).toLocaleString(language,{timeZone:'Asia/Shanghai',year:'numeric',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  const endTime=longest&&shanghaiDay(longest.start*1000)===shanghaiDay(longest.end*1000)
    ?new Date(longest.end*1000).toLocaleTimeString(language,{timeZone:'Asia/Shanghai',hour:'2-digit',minute:'2-digit',hourCycle:'h23'})
    :longest&&when(longest.end);
  const duration=longest?Math.floor((longest.end-longest.start)/60):0;
  const items=formats.map((key,i)=>({key,i,values:data.formats[key]})).filter(row=>sum(row.values)>0);
  const leaders=peakIndex(week);
  const rankGroups=['shared','mine','peer'] as const;
  return <>
    <small className="duet-range">{data.first} — {data.today}</small>
    <section className="duet-block">
      <h3>{t('chatStats.clock')}</h3>
      <div className="duet-dial">
        <button className="pair-icon" aria-label={time((hour+23)%24)} onClick={()=>pick((hour+23)%24)}><span className="material-symbols-outlined">chevron_left</span></button>
        <Clock hours={hours} index={hour} select={pick}/>
        <button className="pair-icon" aria-label={time((hour+1)%24)} onClick={()=>pick((hour+1)%24)}><span className="material-symbols-outlined">chevron_right</span></button>
      </div>
      <Comparison people={people} values={hours[hour]}/>
    </section>
    <section className="duet-block">
      <h3>{t('chatStats.week')}</h3>
      <p>{t('chatStats.average',{day:weekday(leaders),count:number(sum(week[leaders]))})}</p>
      <div className="duet-week">
        {week.map((row,i)=><button key={i} aria-pressed={i===day} aria-label={weekday(i)+' '+t('chatStats.perDay',{count:number(sum(row))})} onClick={()=>choose(i)}>
          <span>{row.map((v,j)=><i key={j} style={{height:(v?Math.max(3,v/max*100):0)+'%'}}/>)}</span>
          {weekday(i,'narrow')}
        </button>)}
      </div>
      <small>{weekday(day)} · {t('chatStats.perDay',{count:number(sum(week[day]))})}</small>
      <Comparison people={people} values={week[day]}/>
    </section>
    <section className="duet-block">
      <h3>{t('chatStats.starts')}</h3>
      <div className="duet-labels"><span>{t('pair.mine')}</span><span>{people.name}</span></div>
      {(['sessions','days','weekend','late'] as const).map(key=>{
        const counts=openers[key];
        return sum(counts)>0?<div key={key} className="duet-split">
          <strong>{number(counts[0])}</strong><span>{t(`chatStats.${key}`)}</span><strong>{number(counts[1])}</strong>
          <span><i style={{width:counts[0]/sum(counts)*100+'%'}}/></span>
        </div>:null;
      })}
      {!sum(openers.sessions)&&!sum(openers.days)&&<p>{t('chatStats.none')}</p>}
      <small>{t('chatStats.policy')}</small>
    </section>
    <section className="duet-block">
      <h3>{t('chatStats.records')}</h3>
      {longest&&<div className="duet-night">
        <span>{t('chatStats.long')}</span>
        <strong>{duration>=60?t('chatStats.duration',{h:Math.floor(duration/60),m:duration%60}):duration?t('chatStats.minutes',{m:duration}):t('chatStats.short')}</strong>
        <span>{when(longest.start)} – {endTime}</span>
      </div>}
      {busiest&&<div className="duet-record"><span>{t('chatStats.busy')}<small>{when(busiest.start)}</small></span><b>{t('chatStats.together',{n:number(busiest.count)})}</b></div>}
      {(['streak','nights','crossings'] as const).map(key=><div key={key} className="duet-record">
        <span>{t(key==='crossings'?'chatStats.cross':`chatStats.${key}`)}</span>
        <b>{t(key==='streak'?'chatStats.dayCount':'chatStats.nightCount',{n:data[key]})}</b>
      </div>)}
    </section>
    <section className="duet-block">
      <h3>{t('chatStats.recipe')}</h3>
      <Comparison people={people} values={[totals[0],totals[1]]}/>
      <div className="duet-blends">
        {totals.map((n,i)=><span key={i}>{n>0&&items.map(({values,i:color})=>
          <i key={color} className={'blend-'+color} style={{width:values[i]/n*100+'%'}}/>)}</span>)}
      </div>
      {items.map(({key,values,i})=><div className="duet-format" key={key}>
        <span><i className={'blend-'+i}/>{t(key==='other'?'chatStats.other':`lib.${key}`)}</span>
        {values.map((v,j)=><span key={j}>{number(v)} <small>{totals[j]?number(100*v/totals[j])+'%':'—'}</small></span>)}
      </div>)}
    </section>
    <section className="duet-block">
      <h3>{t('chatStats.stickers')}</h3>
      {!stickers.mine.length&&!stickers.peer.length?<p>{t('chatStats.noSticker')}</p>:
        rankGroups.map(key=>stickers[key].length?<div key={key} className="duet-stickers">
          <strong>{key==='shared'?t('chatStats.shared'):key==='mine'?t('chatStats.mine'):t('chatStats.from',{name:people.name})}</strong>
          <div>{stickers[key].map(item=><span key={item.uri}>
            <StickerImage src={item.uri} alt={t('lib.sticker')}/><small>{t('chatStats.sent',{n:number(item.count)})}</small>
          </span>)}</div>
        </div>:key==='shared'?<small key={key}>{t('chatStats.noMutual')}</small>:null)}
    </section>
    <small className="duet-range">{t('chatStats.zone')}</small>
  </>;
}
