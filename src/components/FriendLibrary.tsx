import {useEffect,useRef,useState} from 'react';
import {useNavigate} from 'react-router-dom';
import {api} from '../lib/api';
import {matchingFavorites,originalPath,type Favorite,type Together,type Memory,anniversary,shanghaiDay} from '../lib/library';
import {useI18n,type TranslationKey} from '../lib/language';
import {useSwitch} from '../lib/operations';
import {UserAvatar} from './UserAvatar';
import {QuietState} from './BoundaryState';
import {SideDrawer} from './SideDrawer';
import {migrateSavedPosts} from './SquareSavedPosts';
import {DatePickerField} from './DatePickerField';
import {ChatStatistics} from './ChatStatistics';
import {BottomSheet} from './BottomSheet';
import {ConfirmDialog} from './ConfirmDialog';
import './FriendLibrary.css';
import './RelationshipSpace.css';

const symbols:Record<string,string>={photo:'image',video:'videocam',text:'chat_bubble',music:'music_note',
  audio:'mic',file:'description',link:'link',place:'location_on',post:'explore',sticker:'mood',card:'badge'};
type Pair={name:string;avatar?:string|null;me?:{name:string;avatar_uri?:string|null}};
function PairPortrait({name,avatar,me}:Pair){
  return <span className="pair-portrait">
    {me&&<UserAvatar className="pair-face" name={me.name} uri={me.avatar_uri??undefined}/>}
    <UserAvatar className="pair-face" name={name} uri={avatar??undefined}/>
  </span>;
}
function Glyph({name}:{name:string}){
  return <span aria-hidden="true" className="material-symbols-outlined">{name}</span>;
}
export function FavoritesButton({scope}:{scope:string}){
  const {t}=useI18n();
  const enabled=useSwitch(scope,'favorites');
  const [open,setOpen]=useState(false);
  if(!enabled)return null;
  return <>
    <button className="tab-header-action" aria-label={t('lib.name')} onClick={()=>setOpen(true)}><Glyph name="bookmark"/></button>
    <SideDrawer className="library-drawer" historyMode="route" showTitle open={open} title={t('lib.name')} onClose={()=>setOpen(false)}>
      {open&&<Favorites scope={scope} close={()=>setOpen(false)}/>}
    </SideDrawer>
  </>;
}

export function Favorites({scope,close}:{scope:string;close:()=>void}){
  const {t}=useI18n();
  const navigate=useNavigate();
  const [entries,setEntries]=useState<Favorite[]>([]);
  const [query,setQuery]=useState('');
  const [category,filter]=useState('all');
  const [cursor,setCursor]=useState<number|null>();
  const [failure,fail]=useState(false);
  const [busy,setBusy]=useState(false);
  const [editor,edit]=useState<Favorite|null>(null);
  const revision=useRef(0);
  const load=async(before?:number)=>{
    const seq=++revision.current;
    fail(false);setBusy(true);
    try{
      if(!before)await migrateSavedPosts(scope).catch(()=>{});
      const page=await api.favorites(scope,before);
      if(revision.current!==seq)return;
      setEntries(prev=>before?[...prev,...page.items]:page.items);
      setCursor(page.before);
    }catch{if(revision.current===seq)fail(true);}
    finally{if(revision.current===seq)setBusy(false);}
  };
  useEffect(()=>{void load();return ()=>{revision.current++;};},[scope]);
  const update=async(item:Favorite,remove:boolean)=>{
    setBusy(true);fail(false);
    try{
      const result=await api.favorite(scope,item.source,item.id,remove?{remove}:{note:item.note,tags:item.tags});
      setEntries(prev=>prev.flatMap(row=>item.source!==row.source||item.id!==row.id?[row]:remove?[]:[result]));
      edit(null);
      window.dispatchEvent(new Event('frienden:favorites'));
    }catch{fail(true);}
    finally{setBusy(false);}
  };
  const labels=['all',...new Set(entries.flatMap(row=>row.category?[row.category]:[]))];
  useEffect(()=>{if(category!=='all'&&!entries.some(row=>row.category===category))filter('all');},[category,entries]);
  const rows=matchingFavorites(entries,category,query);
  return <div className="friend-library saved-library">
    <label className="library-search"><Glyph name="search"/><input type="search" placeholder={t('lib.find')} aria-label={t('lib.find')} value={query} onChange={e=>setQuery(e.target.value)}/></label>
    {labels.length>1&&<div className="library-tabs">{labels.map(key=><button key={key} aria-pressed={key===category} onClick={()=>filter(key)}>{t(('lib.'+key) as TranslationKey)}</button>)}</div>}
    {busy&&!editor&&<progress/>}
    {failure&&!editor&&<button onClick={()=>void load()}>{t('lib.error')} · {t('common.retry')}</button>}
    {!busy&&!failure&&!rows.length&&<QuietState icon="bookmark" title={t(entries.length?'lib.empty':'lib.none')}/>}
    {rows.map(row=>{
      const title=row.category?t(('lib.'+row.category) as TranslationKey):t('lib.gone');
      return <article className="saved-row" key={row.source+row.id}>
        <header>
          <Glyph name={symbols[row.category??'']??'bookmark'}/>
          <strong>{title}</strong><time>{new Date(row.saved_at*1000).toLocaleDateString()}</time>
          <button className="library-icon" aria-label={t('lib.edit')} disabled={busy} onClick={()=>edit(row)}>
            <Glyph name="more_horiz"/>
          </button>
        </header>
        <button className="library-original" disabled={!row.available} onClick={()=>{
          close();navigate(row.chat?originalPath(row.chat,row.id):'/app/square/statements/'+row.id);
        }}><span>{row.text||title}</span>{row.available&&<Glyph name="arrow_outward"/>}</button>
        {row.note&&<p className="saved-note"><Glyph name="edit_note"/>{row.note}</p>}
        {!!row.tags.length&&<footer>{row.tags.map(tag=><button key={tag} onClick={()=>setQuery(tag)}>#{tag}</button>)}</footer>}
      </article>;
    })}
    <BottomSheet open={!!editor} title={t('lib.edit')} className="pair-sheet" onClose={()=>{if(!busy){edit(null);fail(false);}}}>
      {editor&&<form className="friend-library" onSubmit={e=>{e.preventDefault();void update(editor,false);}}>
          <textarea aria-label={t('lib.note')} value={editor.note} maxLength={500} placeholder={t('lib.note')} onChange={e=>edit({...editor,note:e.target.value})}/>
          <input aria-label={t('lib.tags')} value={editor.tags.join(',')} placeholder={t('lib.tags')} onChange={e=>edit({...editor,tags:e.target.value.split(/[,，]/)})}/>
          {failure&&<small role="alert">{t('lib.error')}</small>}
          <footer><button type="button" disabled={busy} onClick={()=>void update(editor,true)}>{t('lib.delete')}</button>
            {editor.available&&<button type="submit" disabled={busy}>{t('lib.keep')}</button>}</footer>
        </form>}
    </BottomSheet>
    {cursor&&<button disabled={busy} onClick={()=>void load(cursor)}>{t('lib.more')}</button>}
  </div>;
}

export function Relationship({scope,peer,...pair}:Pair & {scope:string;peer:number}){
  const {t}=useI18n();
  const [open,setOpen]=useState(false);
  const enabled=useSwitch(scope,'relationships');
  const profile=useSwitch(scope,'profile');
  if(!enabled&&!profile)return null;
  return <>
    {profile&&<ContactNote peer={peer} scope={scope}/>}
    {enabled&&<button type="button" className="relationship-entry" onClick={()=>setOpen(true)}>
      <PairPortrait {...pair}/><strong>{t('lib.together')}</strong><Glyph name="chevron_right"/>
    </button>}
    <SideDrawer className="library-drawer relationship-drawer" showTitle title={t('lib.together')} open={enabled&&open} historyMode="route" onClose={()=>setOpen(false)}>
      {open&&<TogetherPanel key={scope+":"+peer} {...pair} scope={scope} peer={peer} close={()=>setOpen(false)}/>}
    </SideDrawer>
  </>;
}

function ContactNote({scope,peer}:{scope:string;peer:number}){
  const {t}=useI18n();
  const [row,set]=useState<{note:string;tags:string[]}>();
  const [edit,toggle]=useState(false);
  const [busy,save]=useState(false);
  const [failed,fail]=useState(false);
  const [revision,reload]=useState(0);
  useEffect(()=>{
    let active=true;
    api.contact(scope,peer).then(v=>{if(active){set(v);fail(false);}}).catch(()=>{if(active)fail(true);});
    return ()=>{active=false;};
  },[scope,peer,revision]);
  return <div className="profile-annotations">
    <button className="note-label" type="button" disabled={!row&&!failed} onClick={()=>{fail(false);if(row)toggle(true);else reload(n=>n+1);}}>
      <Glyph name="edit_note"/><span>{row?.note||t(failed?'common.retry':'lib.personal')}</span>
      {row?.tags.map(tag=><small key={tag}>#{tag}</small>)}
    </button>
    <BottomSheet className="pair-sheet" open={edit&&!!row} title={t('lib.personal')} onClose={()=>{if(!busy)toggle(false);}}>
    {edit&&row&&<form className="friend-library" onSubmit={async e=>{
      e.preventDefault();
      const data=new FormData(e.currentTarget);
      const tags=String(data.get('tags')).split(/[,，\s]+/).filter(Boolean);
      save(true);
      try{
        set(await api.contact(scope,peer,{note:String(data.get('note')),tags}));
        fail(false);toggle(false);
      }catch{fail(true);}finally{save(false);}
    }}>
      <textarea maxLength={300} aria-label={t('lib.personal')} name="note" defaultValue={row.note}/>
      <input name="tags" defaultValue={row.tags.join(' ')} placeholder={t('lib.tagHint')} aria-label={t('lib.tagHint')}/>
      {failed&&<small role="alert">{t('lib.error')}</small>}
      <footer><button disabled={busy} type="button" onClick={()=>toggle(false)}>{t('common.cancel')}</button>
        <button disabled={busy} type="submit">{t('common.save')}</button></footer>
    </form>}
    </BottomSheet>
  </div>;
}

function TogetherPanel({scope,peer,close,...pair}:Pair & {scope:string;peer:number;close:()=>void}){
  const {t,language}=useI18n();
  const navigate=useNavigate();
  const [data,set]=useState<Together>();
  const [failure,fail]=useState(false);
  const [busy,save]=useState(true);
  const [tick,reload]=useState(0);
  const [today,setToday]=useState(()=>shanghaiDay(Date.now()));
  useEffect(()=>{
    const timer=setInterval(()=>setToday(shanghaiDay(Date.now())),60000);
    return ()=>clearInterval(timer);
  },[]);
  useEffect(()=>{
    let active=true;
    save(true);
    fail(false);
    api.together(scope,peer).then(value=>{
      if(active)set({...value,entries:value.entries.filter(item=>item.kind==='date'&&item.day)});
    }).catch(()=>{if(active)fail(true);}).finally(()=>{if(active)save(false);});
    return ()=>{active=false;};
  },[scope,peer,tick]);

  const jump=(id:number)=>{if(data?.chat){close();navigate(originalPath(data.chat,id));}};
  const number=(value:number)=>value.toLocaleString(language);
  const date=(at:number)=>new Date(at*1000).toLocaleDateString(language,{timeZone:'Asia/Shanghai',year:'numeric',month:'short',day:'numeric'});
  const retry=<button className="pair-action" disabled={busy} onClick={()=>reload(n=>n+1)}>{t('lib.error')} · {t('common.retry')}</button>;
  if(!data)return <div className="pair-space">{failure?retry:<progress/>}</div>;

  const first=data.first_id;
  const since=shanghaiDay(data.since*1000);
  return <div className="pair-space">
    <div className="pair-summary">
      <svg viewBox="0 0 160 90" aria-hidden="true" fill="none" stroke="currentColor">
        <path d="M1 86C41 80 96 53 91 29S51 38 81 53Q112 68 162 13" strokeDasharray="3 4"/>
        <path d="M126 23q8 0 8-10 0 10 8 10-8 0-8 10 0-10-8-10Z" fill="currentColor"/>
      </svg>
      <div className="pair-line">
        <PairPortrait {...pair}/>
        <div className="pair-copy">
          <strong>{pair.me?.name||t('pair.mine')} <i>·</i> {pair.name}</strong>
          <small>{t('pair.since',{date:date(data.since)})}</small>
        </div>
        <button className="pair-icon" disabled={busy} aria-label={t('management.refresh')} onClick={()=>reload(n=>n+1)}><Glyph name="refresh"/></button>
      </div>
      <div className="pair-stats">
        <div><b>{number(1+(Date.parse(today)-Date.parse(since))/86400000)}</b><small>{t('pair.day')}</small></div>
        {!!data.chat&&<div><b>{number(data.count??0)}</b><small>{t('pair.messages')}</small></div>}
        {!!first&&<button className="pair-first" onClick={()=>jump(first)}>{t('lib.first')}<Glyph name="arrow_outward"/></button>}
      </div>
    </div>
    {failure&&retry}
    {!!data.chat&&!!data.count&&data.hours&&<ChatStatistics key={tick} hours={data.hours} scope={scope} peer={peer} people={pair}/>}
    <Dates scope={scope} peer={peer} friend={pair.name} since={since} today={today}
      editable={!!data.daily} loading={busy} rows={data.entries}
      update={(item,id)=>set(prev=>prev&&({...prev,entries:[...(item?[item]:[]),...prev.entries.filter(row=>row.id!==id)]}))}/>
  </div>;
}

function Dates({scope,peer,rows,friend,since,today,update,editable,loading}:{
  scope:string;peer:number;rows:Memory[];friend:string;since:string;today:string;loading:boolean;editable:boolean;
  update:(item:Memory|null,id?:number)=>void;
}){
  const {t,language}=useI18n();
  const [draft,edit]=useState<{id?:number;title:string;day:string}>();
  const [removing,confirm]=useState(false);
  const [all,showAll]=useState(false);
  const [busy,save]=useState(false);
  const [failed,fail]=useState(false);
  const reset=()=>{edit(undefined);confirm(false);fail(false);};
  const submit=async(remove=false)=>{
    if(busy||!draft||loading||(!editable&&draft.id&&!remove))return;
    save(true);fail(false);confirm(false);
    try{
      const row=await api.writeMemory(scope,peer,remove?{id:draft.id,remove:true}:{...draft,title:draft.title.trim(),kind:'date'});
      update(remove?null:row,draft.id);
      reset();
    }catch{fail(true);}finally{save(false);}
  };
  const dates=[{id:0,title:t('pair.met'),day:since,mine:false},...rows].map(row=>({...row,...anniversary(row.day,today)}))
    .sort((a,b)=>a.remaining-b.remaining||a.id-b.id);
  const list=(limit:number)=><div className="pair-dates">
    {dates.slice(0,limit).map(({id,title,day,mine,years,next,remaining})=><div key={id} className={'pair-line pair-date'+(!remaining?' today':'')}>
      <time dateTime={next}><small>{new Date(next+'T12:00').toLocaleDateString(language,{month:'short'})}</small>
        <b>{Number(next.slice(8))}</b></time>
      <div className="pair-copy"><strong>{title}</strong>
        <small>{day.slice(0,4)}{years>0?' · '+t('pair.years',{years}):''}{id?' · '+(mine?t('pair.mine'):friend):''}</small>
      </div>
      <strong className="pair-until">{remaining?t('pair.until',{days:remaining}):t('calendarDate.today')}</strong>
      {mine&&<button className="pair-icon" disabled={busy||loading} aria-label={t(editable?'common.edit':'lib.delete')+' '+title}
        onClick={()=>{reset();edit({id,title,day});}}><Glyph name={editable?'edit':'delete'}/></button>}
    </div>)}
  </div>;
  return <section>
    <h3>{t('lib.date')}
      <button className="pair-add" disabled={busy||loading} onClick={()=>{reset();edit({title:'',day:today});}}>
        <Glyph name="add"/>{t('lib.add')}
      </button>
    </h3>
    {list(2)}
    <div className="pair-line pair-date-footer">
      <small className="pair-privacy"><Glyph name="lock"/>{t('lib.shared')}</small>
      {dates.length>2&&<button className="pair-action" onClick={()=>showAll(true)}>{t('pair.allDates',{count:dates.length})}<Glyph name="chevron_right"/></button>}
    </div>
    <BottomSheet open={all} title={t('lib.date')} onClose={()=>showAll(false)} className="pair-sheet">
      <div className="pair-space">{list(dates.length)}</div>
    </BottomSheet>
    <BottomSheet open={!!draft} className="pair-sheet" title={t(draft?.id?'pair.editDate':'pair.addDate')} onClose={()=>{if(!busy)reset();}}>
      {draft&&<form className="pair-space pair-editor" onSubmit={e=>{e.preventDefault();void submit();}}>
        {(!draft.id||editable)?<>
          <label>{t('pair.dateName')}
            <input autoFocus={!draft.id} maxLength={100} required value={draft.title} disabled={busy} placeholder={t('pair.dateHint')} onChange={e=>edit({...draft,title:e.target.value})}/>
          </label>
          <DatePickerField label={t('lib.date')} value={draft.day} onChange={day=>edit({...draft,day})} required/>
        </>:<strong>{draft.title}</strong>}
        <small className="pair-privacy"><Glyph name="lock"/>{t('lib.shared')}</small>
        {failed&&<small role="alert">{t('lib.error')}</small>}
        <div className="pair-line">
          {draft.id&&<button className="pair-remove" type="button" disabled={busy||loading} onClick={()=>confirm(true)}>{t('lib.delete')}</button>}
          <button type="button" disabled={busy} onClick={reset}>{t('common.cancel')}</button>
          {(!draft.id||editable)&&<button type="submit" disabled={busy||loading||!draft.title.trim()||!draft.day}>{t('common.save')}</button>}
        </div>
        <ConfirmDialog open={removing} danger title={t('pair.deleteDate')} description={draft.title} confirmLabel={t('lib.delete')}
          busy={busy} onClose={()=>confirm(false)} onConfirm={()=>void submit(true)}/>
      </form>}
    </BottomSheet>
  </section>;
}
