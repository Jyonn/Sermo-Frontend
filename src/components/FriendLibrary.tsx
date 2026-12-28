import {useEffect,useRef,useState} from 'react';
import {useNavigate} from 'react-router-dom';
import {api} from '../lib/api';
import {matchingFavorites,originalPath,type Favorite,type Together,type Memory,type Moment,momentLabel,friendshipDays} from '../lib/library';
import {useI18n,type TranslationKey} from '../lib/language';
import {useSwitch} from '../lib/operations';
import {UserAvatar} from './UserAvatar';
import {QuietState} from './BoundaryState';
import {SideDrawer} from './SideDrawer';
import {migrateSavedPosts} from './SquareSavedPosts';
import {DatePickerField} from './DatePickerField';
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
    {busy&&<progress/>}
    {failure&&<button onClick={()=>void load()}>{t('lib.error')} · {t('common.retry')}</button>}
    {!busy&&!failure&&!rows.length&&<QuietState icon="bookmark" title={t(entries.length?'lib.empty':'lib.none')}/>}
    {rows.map(row=>{
      const editing=editor&&editor.source===row.source&&editor.id===row.id;
      const title=row.category?t(('lib.'+row.category) as TranslationKey):t('lib.gone');
      return <article className="saved-row" key={row.source+row.id}>
        <header>
          <Glyph name={symbols[row.category??'']??'bookmark'}/>
          <strong>{title}</strong><time>{new Date(row.saved_at*1000).toLocaleDateString()}</time>
          <button className="library-icon" aria-label={t(editing?'common.cancel':'lib.edit')} disabled={busy} onClick={()=>edit(editing?null:row)}>
            <Glyph name={editing?'close':'more_horiz'}/>
          </button>
        </header>
        <button className="library-original" disabled={!row.available} onClick={()=>{
          close();navigate(row.chat?originalPath(row.chat,row.id):'/app/square/statements/'+row.id);
        }}><span>{row.text||title}</span>{row.available&&<Glyph name="arrow_outward"/>}</button>
        {editing?<form onSubmit={e=>{e.preventDefault();void update(editor,false);}}>
          <textarea aria-label={t('lib.note')} value={editor.note} maxLength={500} placeholder={t('lib.note')} onChange={e=>edit({...editor,note:e.target.value})}/>
          <input aria-label={t('lib.tags')} value={editor.tags.join(',')} placeholder={t('lib.tags')} onChange={e=>edit({...editor,tags:e.target.value.split(/[,，]/)})}/>
          <footer><button type="button" disabled={busy} onClick={()=>void update(editor,true)}>{t('lib.delete')}</button>
            {row.available&&<button type="submit" disabled={busy}>{t('lib.keep')}</button>}</footer>
        </form>:<>
          {row.note&&<p className="saved-note"><Glyph name="edit_note"/>{row.note}</p>}
          {!!row.tags.length&&<footer>{row.tags.map(tag=><button key={tag} onClick={()=>setQuery(tag)}>#{tag}</button>)}</footer>}
        </>}
      </article>;
    })}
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
    <SideDrawer className="library-drawer" showTitle title={t('lib.together')} open={enabled&&open} historyMode="route" onClose={()=>setOpen(false)}>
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
    {!edit&&<button className="note-label" type="button" disabled={!row&&!failed} onClick={()=>row?toggle(true):reload(n=>n+1)}>
      <Glyph name="edit_note"/><span>{row?.note||t(failed?'common.retry':'lib.personal')}</span>
      {row?.tags.map(tag=><small key={tag}>#{tag}</small>)}
    </button>}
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
      <small>{t('lib.personal')}</small>
      <textarea maxLength={300} aria-label={t('lib.personal')} name="note" defaultValue={row.note}/>
      <input name="tags" defaultValue={row.tags.join(' ')} placeholder={t('lib.tagHint')} aria-label={t('lib.tagHint')}/>
      {failed&&<small role="alert">{t('lib.error')}</small>}
      <footer><button disabled={busy} type="button" onClick={()=>toggle(false)}>{t('common.cancel')}</button>
        <button disabled={busy} type="submit">{t('common.save')}</button></footer>
    </form>}
  </div>;
}

type Group = Moment['category'] | Memory['kind'];
const journals = ['task','date','note'] as const;
const icons:Record<string,string> = {...symbols, task:'checklist', date:'calendar_month', note:'edit_note'};

function MemoryImage({row}: {row:Moment}){
  return <span className="pair-image">
    <Glyph name={icons[row.category]}/>
    {row.thumbnail && <img key={row.thumbnail} loading="lazy" alt="" src={row.thumbnail}
      referrerPolicy="no-referrer" onError={e=>e.currentTarget.hidden=true}/>}
    {row.video && <Glyph name="play_arrow"/>}
  </span>;
}

function TogetherPanel({scope,peer,close,...pair}:Pair & {scope:string;peer:number;close:()=>void}){
  const {t,language}=useI18n();
  const navigate=useNavigate();
  const [data,set]=useState<Together>();
  const [failure,fail]=useState(false);
  const [busy,save]=useState(true);
  const [tick,reload]=useState(0);
  const [group,select]=useState<Group>();
  const [finished,finish]=useState<Partial<Record<Group,boolean>>>({});
  useEffect(()=>{
    let active=true;
    save(true);
    fail(false);
    api.together(scope,peer).then(value=>{
      if(active){set(value);finish({});}
    }).catch(()=>{if(active)fail(true);}).finally(()=>{if(active)save(false);});
    return ()=>{active=false;};
  },[scope,peer,tick]);

  const jump=(id:number)=>{if(data?.chat){close();navigate(originalPath(data.chat,id));}};
  const labels={task:t('lib.task'),date:t('lib.date'),note:t('lib.memo'),photo:t('lib.visual'),
    place:t('lib.place'),music:t('lib.music')};
  const number=(value:number)=>value.toLocaleString(language);
  const date=(at:number)=>new Date(at*1000).toLocaleDateString(language,{year:'numeric',month:'short',day:'numeric'});
  const title=(row:Moment)=>momentLabel(row,t(row.category==='music'?'pair.song':'pair.location'));
  const retry=<button className="pair-action" disabled={busy} onClick={()=>reload(n=>n+1)}>{t('lib.error')} · {t('common.retry')}</button>;
  if(!data)return <div className="pair-space">{failure?retry:<progress/>}</div>;

  const photos=data.moments.filter(row=>row.category==='photo');
  const detail=group==='place'||group==='music'||group==='photo'?group:null;
  const moments=data.moments.filter(row=>row.category===detail);
  const more=async()=>{
    if(!detail||busy||!moments.length)return;
    save(true);fail(false);
    try{
      const page=await api.moreMoments(scope,peer,detail,moments[moments.length-1].id);
      // Older servers return the entire summary when they do not recognize the cursor.
      if(typeof page.more!=='boolean'){
        finish(prev=>({...prev,[detail]:true}));
        return;
      }
      set(prev=>prev&&({...prev,moments:[...prev.moments,...page.moments]}));
      finish(prev=>({...prev,[detail]:!page.more}));
    }catch{fail(true);}finally{save(false);}
  };
  const count=(key:Group)=><span className="pair-count">{number(data.counts[key]||0)}<Glyph name="chevron_right"/></span>;
  const first=data.first_id;
  const canPage=detail && !(finished[detail] ?? (moments.length>=data.counts[detail]));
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
        <div><b>{number(friendshipDays(data.since))}</b><small>{t('pair.day')}</small></div>
        {!!data.chat&&<div><b>{number(data.count??0)}</b><small>{t('pair.messages')}</small></div>}
        {!!first&&<button className="pair-first" onClick={()=>jump(first)}>{t('lib.first')}<Glyph name="arrow_outward"/></button>}
      </div>
    </div>
    {failure&&!group&&retry}
    {!!data.chat&&<section>
      <h3>{t('lib.memories')}</h3>
      <button className="pair-album" disabled={busy} onClick={()=>select('photo')}>
        <span className="pair-line"><strong>{labels.photo}</strong>{count('photo')}</span>
        {!!photos.length&&<span className="pair-strip">{photos.slice(0,5).map(row=><MemoryImage key={row.id} row={row}/>)}</span>}
      </button>
      {(['place','music'] as const).map(key=>{
        const latest=data.moments.find(m=>m.category===key);
        return <button className={'pair-line pair-row is-'+key} key={key} disabled={busy} onClick={()=>select(key)}>
          {latest?.thumbnail?<MemoryImage row={latest}/>:<span className="pair-mark"><Glyph name={icons[key]}/></span>}
          <span className="pair-copy"><strong>{labels[key]}</strong>
            {latest&&<small>{[title(latest),latest.artist].filter(Boolean).join(' · ')}</small>}
          </span>{count(key)}
        </button>;
      })}
    </section>}
    <section>
      <h3>{t('pair.records')}<small><Glyph name="lock"/>{t('lib.shared')}</small></h3>
      <div className="pair-journal">
        {journals.map(key=>{
          const rows=data.entries.filter(row=>row.kind===key);
          const preview=key==='task'?rows.find(r=>!r.done)??rows[0]:rows[0];
          return <button key={key} disabled={busy} className={'pair-line pair-row is-'+key} onClick={()=>select(key)}>
            <span className="pair-mark"><Glyph name={icons[key]}/></span>
            <span className="pair-copy"><strong>{labels[key]}</strong>
              {preview&&<small>{preview.day&&preview.day+' · '}{preview.title}</small>}
            </span>
            <span className="pair-count">{rows.length||null}<Glyph name="chevron_right"/></span>
          </button>;
        })}
      </div>
    </section>
    <SideDrawer className="library-drawer" showTitle historyMode="route" open={!!group} title={group?labels[group]:''}
      onClose={()=>{select(undefined);fail(false);}}>
      {group&&<div className="pair-space">
        {detail?<>
          <div className={detail==='photo'?'pair-grid':'pair-list'}>
            {moments.map(row=>{
              const when=date(row.at)+' · '+new Date(row.at*1000).toLocaleTimeString(language,{hour:'2-digit',minute:'2-digit'});
              const label=detail==='photo'?t(row.video?'lib.video':'lib.photo'):title(row);
              return <button className={'pair-line pair-row is-'+detail} key={row.id} onClick={()=>jump(row.id)}
                aria-label={[label,when,t('pair.open')].join(' · ')}>
                <MemoryImage row={row}/>
                {detail!=='photo'&&<>
                  <span className="pair-copy"><strong>{label}</strong><small>{row.artist&&row.artist+' · '}{when}</small></span>
                  <Glyph name="arrow_outward"/>
                </>}
              </button>;
            })}
          </div>
          {!moments.length&&<p className="pair-empty">{t('lib.unfilled')}</p>}
          {canPage&&<button className="pair-action" disabled={busy} onClick={more}>
            {busy?<progress/>:t(failure?'common.retry':'lib.more')}
          </button>}
        </>:journals.map(kind=>kind===group&&<Journal key={kind} kind={kind} rows={data.entries.filter(r=>r.kind===kind)}
          scope={scope} peer={peer} friend={pair.name} update={(item,id)=>set(prev=>prev&&({...prev,entries:!item?
            prev.entries.filter(r=>r.id!==id):id?prev.entries.map(r=>r.id===id?item:r):[item,...prev.entries]}))}/>)}
      </div>}
    </SideDrawer>
  </div>;
}

function Journal({scope,peer,kind,rows,friend,update}:{
  scope:string;peer:number;kind:Memory['kind'];rows:Memory[];friend:string;
  update:(item:Memory|null,id?:number)=>void;
}){
  const {t,language}=useI18n();
  const [editor,show]=useState(false);
  const [title,write]=useState('');
  const [day,pick]=useState('');
  const [removing,confirm]=useState<number>();
  const [busy,save]=useState(false);
  const [failed,fail]=useState(false);
  const add=t(kind==='date'?'pair.addDate':kind==='task'?'pair.addTask':'pair.addNote');
  const hint=t(kind==='date'?'pair.dateHint':kind==='task'?'pair.taskHint':'pair.noteHint');
  const valid=title.trim()&&(kind!=='date'||day);
  const reset=()=>{show(false);write('');pick('');fail(false);};
  const edit=async(fields:{id?:number;remove?:true;done?:boolean;title?:string;kind?:string;day?:string})=>{
    if(busy)return;
    save(true);fail(false);
    try{
      const item=await api.writeMemory(scope,peer,fields);
      update(fields.remove?null:item,fields.id);
      if(!fields.id)reset();
      confirm(undefined);
    }catch{fail(true);}finally{save(false);}
  };
  return <>
    {editor?<form className="pair-editor" noValidate onSubmit={e=>{
      e.preventDefault();
      if(valid)void edit({kind,title:title.trim(),day});
    }}>
      <label>{add}
        <input autoFocus maxLength={100} value={title} disabled={busy} placeholder={hint} onChange={e=>write(e.target.value)}/>
      </label>
      {kind==='date'&&<DatePickerField label={t('lib.date')} value={day} onChange={pick} required/>}
      <div className="pair-line">
        <button type="button" disabled={busy} onClick={reset}>{t('common.cancel')}</button>
        <button type="submit" disabled={!valid||busy}>{t('common.save')}</button>
      </div>
    </form>:<button className="pair-action" disabled={busy} onClick={()=>{show(true);confirm(undefined);}}><Glyph name="add"/>{add}</button>}
    {failed&&<p role="alert">{t('lib.error')}</p>}
    {!rows.length&&!editor&&<p className="pair-empty">{hint}</p>}
    {kind==='task'&&!!rows.length&&<small>{t('pair.progress',{done:rows.filter(r=>r.done).length,total:rows.length})}</small>}
    {rows.map(row=><div className="pair-entry" key={row.id}>
      <div className="pair-line">
        {kind==='task'&&<input type="checkbox" checked={row.done} disabled={busy} aria-label={row.title} onChange={()=>void edit({id:row.id,done:!row.done})}/>}
        <div className="pair-copy">
          {row.day&&<time dateTime={row.day}>{new Date(row.day+'T00:00:00').toLocaleDateString(language,{dateStyle:'long'})}</time>}
          {row.done?<s>{row.title}</s>:row.title}
          <small>{row.mine?t('pair.mine'):friend}</small>
        </div>
        {row.mine&&<button className="pair-icon" disabled={busy} aria-label={t('lib.delete')} onClick={()=>confirm(removing===row.id?undefined:row.id)}><Glyph name="delete"/></button>}
      </div>
      {removing===row.id&&<div className="pair-line pair-remove">
        <button disabled={busy} onClick={()=>confirm(undefined)}>{t('common.cancel')}</button>
        <button disabled={busy} onClick={()=>void edit({id:row.id,remove:true})}>{t('pair.remove')}</button>
      </div>}
    </div>)}
  </>;
}
