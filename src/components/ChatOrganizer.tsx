import {useState,useEffect,type Dispatch,type SetStateAction} from 'react';
import {useI18n,type TranslationKey} from '../lib/language';
import {api} from '../lib/api';
import {readFields} from '../lib/chatRead';
import {filterChats} from '../lib/organizer';
import {useSwitch} from '../lib/operations';
import type {Chat} from '../types';
import {SettingsDialog} from './SettingsDialog';
import './ChatOrganizer.css';

export function useOrganizer(scope:string|null,chats:Chat[],setChats:Dispatch<SetStateAction<Chat[]>>,drafts:Map<number,string>){
  const {t}=useI18n();
  const [key,select]=useState('all');
  const [selected,set]=useState<number[]|null>(null);
  const [dialog,open]=useState(false);
  const [busy,save]=useState(false);
  const [error,failed]=useState(false);
  const [name,rename]=useState('');
  const enabled=useSwitch(scope,'organizer');
  const reset=()=>{set(null);open(false);failed(false);rename('');};
  useEffect(()=>{select('all');reset();},[scope,enabled]);
  const now=Date.now()/1000;
  const folders=Array.from(new Set(chats.map(c=>c.organizer?.folder).filter((s):s is string=>!!s)));
  const filters=['all','unread','mention','direct','group','priority','drafts',...folders.map(f=>'folder:'+f),'muted','archived'];
  const filter=filters.includes(key)?key:'all';
  const rows=enabled?filterChats(chats,filter,drafts,now):chats;
  const targets=rows.filter(c=>selected?.includes(c.id));
  const toggle=(id:number)=>set(prev=>prev?.includes(id)?prev.filter(n=>n!==id):[...prev??[],id].slice(0,100));
  const priority=targets.every(c=>c.organizer?.priority);
  const archived=targets.every(c=>c.organizer?.archived);
  const apply=async(action:string,value?:boolean|number|string)=>{
    if(!scope||busy)return;
    save(true);failed(false);
    try{
      const through:Record<number,number>={};
      for(const chat of targets)if(typeof chat.previewMessageId==='number')through[chat.id]=chat.previewMessageId;
      const ids=targets.filter(chat=>action!=='read'||through[chat.id]).map(c=>c.id);
      if(!ids.length)return;
      const result=await api.organize(scope,ids,action,value,through);
      setChats(current=>current.map(chat=>{
        const state=result.items.find(s=>s.chat_id===chat.id);
        if(!state)return chat;
        return state.organizer?{...chat,organizer:state.organizer,pinned:state.pinned??chat.pinned}:{...chat,...readFields(chat,state)};
      }));
      reset();
    }catch{failed(true);}
    finally{save(false);}
  };
  const edit=(id:number)=>{set([id]);open(true);};
  const toolbar=!enabled?null:<div className="organizer">
    {selected?<div>
      <button onClick={reset}>{t('common.cancel')}</button>
      <button onClick={()=>set(rows.slice(0,100).map(c=>c.id))}>{t('organizer.selectAll')}</button>
      <button disabled={!targets.length} onClick={()=>open(true)}>{t('organizer.edit')} · {targets.length}</button>
    </div>:<>
      <div>{filters.map(f=><button type="button" aria-pressed={filter===f} key={f} onClick={()=>select(f)}>
        {f.startsWith('folder:')?f.slice(7):t(('organizer.'+f) as TranslationKey)}
        {f==='unread'&&chats.some(c=>c.unread)?' '+chats.filter(c=>c.unread).length:''}
      </button>)}</div>
      <button className="material-symbols-outlined" aria-label={t('organizer.select')} onClick={()=>set([])}>checklist</button>
    </>}
    <SettingsDialog open={dialog} title={targets.length===1?targets[0].title:t('organizer.edit')+' · '+targets.length}
      onClose={()=>{if(!busy)reset();}}>
      <fieldset className="organizer-options" disabled={busy||!targets.length}>
        <button onClick={()=>void apply('priority',!priority)}>{t(priority?'organizer.unpriority':'organizer.priority')}</button>
        <button onClick={()=>void apply('archived',!archived)}>{t(archived?'organizer.unarchive':'organizer.archive')}</button>
        <button disabled={!targets.some(c=>c.unread&&typeof c.previewMessageId==='number')} onClick={()=>void apply('read')}>{t('organizer.read')}</button>
        <strong>{t('organizer.folder')}</strong>
        {folders.map(f=><button key={f} onClick={()=>void apply('folder',f)}>{f}</button>)}
        <button onClick={()=>void apply('folder','')}>{t('organizer.clear')}</button>
        <input aria-label={t('organizer.folder')} placeholder={t('organizer.folder')} maxLength={24} value={name} onChange={e=>rename(e.target.value)}/>
        <button disabled={!name.trim()} onClick={()=>void apply('folder',name.trim())}>{t('organizer.done')}</button>
        <strong>{t('organizer.snooze')}</strong>
        {[60,480,1440,10080,0].map((mins,i)=><button key={mins} onClick={()=>void apply('snoozed_until',mins)}>
          {t(('organizer.'+['h1','h8','d1','d7','resume'][i]) as TranslationKey)}
        </button>)}
        {error&&<span role="alert">{t('ops.fail')}</span>}
      </fieldset>
    </SettingsDialog>
  </div>;
  return {toolbar,rows,selected:enabled?selected:null,edit:enabled?edit:null,toggle,filtered:enabled&&filter!=='all'};
}
