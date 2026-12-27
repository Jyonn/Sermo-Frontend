import {useEffect,useRef,useState} from 'react';
import {useNavigate} from 'react-router-dom';
import {api} from '../lib/api';
import {matchingFavorites,originalPath,type Favorite,type Together,type Memory} from '../lib/library';
import {useI18n,type TranslationKey} from '../lib/language';
import {useSwitch} from '../lib/operations';
import {SideDrawer} from './SideDrawer';
import {migrateSavedPosts} from './SquareSavedPosts';
import './FriendLibrary.css';

function Glyph({name}:{name:string}){
  return <span aria-hidden="true" className="material-symbols-outlined">{name}</span>;
}
export function FavoritesButton({scope}:{scope:string}){
  const {t}=useI18n();
  const enabled=useSwitch(scope,'favorites');
  const [open,setOpen]=useState(false);
  if(!enabled)return null;
  return <>
    <button className="tab-header-action" aria-label={t('lib.name')} onClick={()=>setOpen(true)}><Glyph name="bookmarks"/></button>
    <SideDrawer historyMode="route" showTitle open={open} title={t('lib.name')} onClose={()=>setOpen(false)}>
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
  const rows=matchingFavorites(entries,category,query);
  return <div className="friend-library">
    <input type="search" placeholder={t('lib.find')} aria-label={t('lib.find')} value={query} onChange={e=>setQuery(e.target.value)}/>
    <div className="library-tabs">{labels.map(key=><button key={key} aria-pressed={key===category} onClick={()=>filter(key)}>{t(('lib.'+key) as TranslationKey)}</button>)}</div>
    {busy&&<progress/>}
    {failure&&<button onClick={()=>void load()}>{t('lib.error')} · {t('common.retry')}</button>}
    {!busy&&!failure&&!rows.length&&<p>{t('lib.empty')}</p>}
    {rows.map(row=>{
      const editing=editor&&editor.source===row.source&&editor.id===row.id;
      const title=row.category?t(('lib.'+row.category) as TranslationKey):t('lib.gone');
      return <article key={row.source+row.id}>
        <header><small>{title} · {new Date(row.saved_at*1000).toLocaleDateString()}</small>
          <button disabled={busy} onClick={()=>edit(editing?null:row)}>{t(editing?'common.cancel':'lib.edit')}</button>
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
          {row.note&&<p>{row.note}</p>}
          {!!row.tags.length&&<footer>{row.tags.map(tag=><button key={tag} onClick={()=>setQuery(tag)}>#{tag}</button>)}</footer>}
        </>}
      </article>;
    })}
    {cursor&&<button disabled={busy} onClick={()=>void load(cursor)}>{t('lib.more')}</button>}
  </div>;
}

export function Relationship({scope,peer,name}:{scope:string;peer:number;name:string}){
  const {t}=useI18n();
  const [open,setOpen]=useState(false);
  const enabled=useSwitch(scope,'relationships');
  const profile=useSwitch(scope,'profile');
  if(!enabled&&!profile)return null;
  return <>
    {profile&&<ContactNote peer={peer} scope={scope}/>}
    {enabled&&<button type="button" className="relationship-entry" onClick={()=>setOpen(true)}>
      <Glyph name="diversity_1"/><strong>{t('lib.together')}</strong><Glyph name="chevron_right"/>
    </button>}
    <SideDrawer showTitle title={name+' · '+t('lib.together')} open={enabled&&open} historyMode="route" onClose={()=>setOpen(false)}>
      {open&&<TogetherPanel scope={scope} peer={peer} close={()=>setOpen(false)}/>}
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

function TogetherPanel({scope,peer,close}:{scope:string;peer:number;close:()=>void}){
  const {t}=useI18n();
  const navigate=useNavigate();
  const [data,set]=useState<Together>();
  const [failure,fail]=useState(false);
  const [busy,save]=useState(false);
  const [tick,reload]=useState(0);
  const [tab,select]=useState<Memory['kind']>('task');
  const [kind,show]=useState('photo');
  useEffect(()=>{
    let active=true;
    fail(false);
    api.together(scope,peer).then(value=>{if(active)set(value);}).catch(()=>{if(active)fail(true);});
    return ()=>{active=false;};
  },[scope,peer,tick]);
  const edit=async(fields:Record<string,unknown>,form?:HTMLFormElement)=>{
    save(true);fail(false);
    try{
      const item=await api.writeMemory(scope,peer,fields);
      set(prev=>prev&&({...prev,entries:fields.remove?prev.entries.filter(r=>r.id!==fields.id):
        fields.id?prev.entries.map(r=>r.id===item.id?item:r):[item,...prev.entries]}));
      form?.reset();
    }catch{fail(true);}
    finally{save(false);}
  };
  const jump=(id:number)=>{if(data?.chat){close();navigate(originalPath(data.chat,id));}};
  const labels={task:t('lib.task'),date:t('lib.date'),note:t('lib.memo')};
  const moments=data?.moments.filter(row=>row.category===kind)??[];
  const entries=data?.entries.filter(row=>row.kind===tab)??[];
  return <div className="friend-library">
    {failure&&<button onClick={()=>reload(tick+1)}>{t('lib.error')} · {t('common.retry')}</button>}
    {!data&&!failure&&<progress/>}
    {data&&<>
      <article className="relationship-hero">
        <header><strong>{t('lib.days',{count:Math.max(1,1+Math.floor((Date.now()/1000-data.since)/86400))})}</strong>
          <button aria-label={t('management.refresh')} onClick={()=>reload(tick+1)}><Glyph name="refresh"/></button></header>
        <small>{new Date(data.since*1000).toLocaleDateString()} · {t('lib.count',{count:data.count??0})}</small>
        {data.first_id&&<button onClick={()=>jump(data.first_id!)}>{t('lib.first')} <Glyph name="arrow_outward"/></button>}
      </article>
      <div className="library-tabs">{(['task','date','note'] as const).map(k=><button key={k} aria-pressed={tab===k} onClick={()=>select(k)}>{labels[k]}</button>)}</div>
      <article>
        <small>{t('lib.shared')}</small>
        {entries.map(row=><footer key={row.id}>
          {row.kind==='task'&&<input aria-label={row.title} type="checkbox" checked={row.done} disabled={busy} onChange={()=>void edit({id:row.id,done:!row.done})}/>}
          <span>{row.day} {row.done?<s>{row.title}</s>:row.title}</span>
          {row.mine&&<button aria-label={t('lib.delete')} disabled={busy} onClick={()=>void edit({id:row.id,remove:true})}><Glyph name="delete"/></button>}
        </footer>)}
        <form key={tab} onSubmit={event=>{
          event.preventDefault();const form=event.currentTarget;
          const fields=new FormData(form);
          void edit({title:fields.get('title'),kind:tab,day:fields.get('day')},form);
        }}>
          {tab==='date'&&<input type="date" required name="day" aria-label={t('lib.date')}/>}
          <footer><input required name="title" maxLength={100} placeholder={t('lib.written')} aria-label={labels[tab]}/>
            <button disabled={busy}>{t('lib.add')}</button></footer>
        </form>
      </article>
      {!!data.chat&&<>
        <strong>{t('lib.memories')}</strong>
        <div className="library-tabs">{Object.keys(data.counts).map(k=><button key={k} aria-pressed={kind===k} onClick={()=>show(k)}>{t((k==='photo'?'lib.visual':'lib.'+k) as TranslationKey)} · {data.counts[k]}</button>)}</div>
        {!moments.length&&<p>{t('lib.unfilled')}</p>}
        {moments.map(row=><button className="library-original" key={row.id} onClick={()=>jump(row.id)}>
          {row.thumbnail&&<img className="memory-thumb" loading="lazy" alt="" src={row.thumbnail} onError={e=>e.currentTarget.hidden=true}/>}
          <span>{row.text||new Date(row.at*1000).toLocaleString()}</span><Glyph name="arrow_outward"/>
        </button>)}
      </>}
    </>}
  </div>;
}
