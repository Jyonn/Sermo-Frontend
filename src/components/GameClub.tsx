import {useEffect,useState} from 'react';
import {api} from '../lib/api';
import {type Club,type Reservation,type Stats,localTime,reservationState} from '../lib/club';
import {useI18n} from '../lib/language';
import type {ActivityCatalogItem} from '../types';
import {MemberAvatarStack} from './MemberAvatarStack';
import {SelectControl} from './SettingRow';
import {UserAvatar} from './UserAvatar';
import {showToast} from '../lib/toast';
import './FriendLibrary.css';
import './GameClub.css';

const tabs=['lobby','calendar','history'] as const;
type Tab=typeof tabs[number];
export function GameClub({scope,games,tab,onTab,onPlay}:{
  scope:string;games:ActivityCatalogItem[];tab:Tab;onTab:(tab:Tab)=>void;onPlay:(key:string)=>void
}){
  const {t,language}=useI18n();
  const [club,setClub]=useState<Club>();
  const [stats,setStats]=useState<{key:string;data:Stats}>();
  const [selected,select]=useState('');
  const [draft,setDraft]=useState(false);
  const [seats,setSeats]=useState('4');
  const [saving,setSaving]=useState(false);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState(false);
  const [revision,bump]=useState(0);
  const game=games.find(g=>g.key===selected)??games[0];
  const key=game?.key;
  const title=(g:{title:string;title_en?:string})=>language.startsWith('zh')?g.title:g.title_en||g.title;
  const active=tab==='history'?key:'';
  useEffect(()=>{
    let live=true;
    setLoading(true);
    setError(false);
    const load=async()=>{
      if(active){
        const data=await api.clubStats(scope,active);
        if(live)setStats({key:active,data});
      }else{
        const data=await api.club(scope);
        if(live)setClub(data);
      }
    };
    load().catch(()=>{if(live)setError(true);}).finally(()=>{if(live)setLoading(false);});
    return ()=>{live=false;};
  },[scope,revision,active,tab]);
  useEffect(()=>{
    if(tab==='history'||draft)return;
    const refresh=()=>{if(!document.hidden)bump(v=>v+1);};
    const timer=setInterval(refresh,30000);
    document.addEventListener('visibilitychange',refresh);
    return ()=>{clearInterval(timer);document.removeEventListener('visibilitychange',refresh);};
  },[tab,draft]);
  const save=async(change:Reservation)=>{
    if(saving||change.action==='cancel'&&!window.confirm(t('gc.confirm')))return;
    setSaving(true);
    try{
      await api.reserve(scope,change);
      if(change.action==='create')setDraft(false);
    }catch{showToast(t('gc.failed'),'error');}
    finally{setSaving(false);bump(v=>v+1);}
  };
  const picker=game&&<SelectControl label={t('gc.game')} value={key} options={games.map(g=>({value:g.key,label:title(g)}))} onChange={select}/>;
  const data=stats?.key===key?stats?.data:undefined;
  const format=(at:number)=>new Intl.DateTimeFormat(language,{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'}).format(at*1000);
  const joined=club?.fixtures.filter(f=>f.position!==null).length;
  return <section className="friend-library game-club">
    <nav className="library-tabs">{tabs.map(v=><button key={v} aria-pressed={tab===v} onClick={()=>onTab(v)}>{t(('gc.'+v) as 'gc.lobby')}</button>)}
      <button className="gc-refresh" aria-label={t('management.refresh')} onClick={()=>bump(v=>v+1)} disabled={loading}><span className="material-symbols-outlined">refresh</span></button>
    </nav>
    {error&&<small role="alert">{t('lib.error')}</small>}
    {tab==='lobby'&&<>
      {club?.current&&<button className="gc-main" onClick={()=>onPlay(club.current!.key)}>{t('gc.resume')} · {title(club.current)} ↗</button>}
      {!!joined&&<button onClick={()=>onTab('calendar')}>{t('gc.soon',{count:joined})} ›</button>}
    </>}
    {tab==='calendar'&&game&&<>
      <button className="gc-main" aria-expanded={draft} onClick={()=>setDraft(!draft)}>{draft?t('common.cancel'):'+ '+t('gc.create')}</button>
      {draft&&<form onSubmit={e=>{
        e.preventDefault();
        const at=Date.parse(String(new FormData(e.currentTarget).get('start')))/1000;
        void save({action:'create',at,key,capacity:Number(seats)});
      }}>
        {picker}
        {['relay','holdem'].includes(game.theme||game.key)&&<SelectControl label={t('gc.seats')} value={seats} options={['2','3','4','5','6'].map(value=>({value,label:value}))} onChange={setSeats}/>}
        <label>{t('gc.time')}<input required type="datetime-local" name="start" min={localTime(Date.now()+60000)} max={localTime(Date.now()+30*86400000)} defaultValue={localTime(Date.now()+3600000)}/></label>
        <button type="submit" disabled={saving}>{t('gc.send')}</button>
      </form>}
      <small>{t('gc.help')}</small>
      {club?.fixtures.map(f=>{
        const action=reservationState(f);
        const target=games.find(g=>g.key===f.key);
        if(!target)return null;
        return <article key={f.id}>
          <header><strong>{title(target)}</strong><time>{format(f.at)}</time></header>
          <MemberAvatarStack members={f.players.map(p=>({id:p.user_id,name:p.name,uri:p.avatar_uri}))} size={28} limit={6}
            label={f.host.name+' · '+f.players.length+'/'+f.capacity}
            subtitle={action==='unqueue'?t('gc.place',{count:f.position!-f.capacity+1}):f.waiting?t('gc.waiting',{count:f.waiting}):undefined}/>
          <footer><button disabled={saving} onClick={()=>void save({action:action==='cancel'?'cancel':f.position===null?'join':'leave',id:f.id})}>{t(('gc.'+action) as 'gc.join')}</button>
          <button onClick={()=>onPlay(f.key)}>{t('gc.lobby')} ↗</button></footer>
        </article>;
      })}
      {!loading&&!error&&!club?.fixtures.length&&<p>{t('gc.no')}</p>}
    </>}
    {tab==='history'&&game&&<>
      {picker}
      {loading&&!data&&<progress/>}
      {data&&<>
        <article className="relationship-hero">
          <small>{t('gc.month')}</small>
          <header><strong>{t('gc.score',{count:data.mine.points??0})}</strong>
          <span>{t('gc.details',{games:data.mine.games,wins:data.mine.wins})}</span></header>
          <small>{t('gc.note')}</small>
        </article>
        <strong>{t('gc.week')}</strong>
        {!data.weekly.length&&<small>{t('gc.empty')}</small>}
        {data.weekly.map((r,i)=><div className="gc-result" key={r.member.user_id}>
          <b>{i+1}</b><UserAvatar name={r.member.name} uri={r.member.avatar_uri} className="gc-face"/>
          <span>{r.member.name}<small>{t('gc.details',{games:r.games,wins:r.wins})}</small></span><b>{r.points}</b>
        </div>)}
        {data.recent.length>0&&<strong>{t('gc.recent')}</strong>}
        {data.recent.map((r,i)=><div className="gc-result" key={i}><time>{format(r.at)}</time>
          <span>{t(r.won?'gc.win':'gc.other')}</span><b>{r.points>0?'+':''}{r.points}</b></div>)}
      </>}
    </>}
  </section>;
}
