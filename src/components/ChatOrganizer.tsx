import {useState,useEffect,useRef,type PointerEvent,type MouseEvent,type Dispatch,type SetStateAction} from 'react';
import {useI18n,type TranslationKey} from '../lib/language';
import {showToast} from '../lib/toast';
import {api} from '../lib/api';
import {readFields} from '../lib/chatRead';
import {filterChats,swipeAxis} from '../lib/organizer';
import {useSwitch} from '../lib/operations';
import type {Chat} from '../types';
import {SettingsDialog} from './SettingsDialog';
import './ChatOrganizer.css';

export function useOrganizer(scope:string|null,chats:Chat[],setChats:Dispatch<SetStateAction<Chat[]>>){
  const {t}=useI18n();
  const [key,select]=useState<'all'|'archived'>('all');
  const [selected,set]=useState<number[]|null>(null);
  const [dialog,open]=useState(false);
  const [busy,save]=useState(false);
  const [error,failed]=useState(false);
  const [revealed,reveal]=useState<number|null>(null);
  const gesture=useRef<{x:number;y:number;dragging:boolean;id:number}|null>(null);
  const suppressClick=useRef(false);
  const enabled=useSwitch(scope,'organizer');
  const reset=()=>{set(null);open(false);failed(false);reveal(null);};
  useEffect(()=>{select('all');reset();},[scope,enabled]);
  const count=chats.filter(c=>c.organizer?.archived).length;
  const filter=count?key:'all';
  useEffect(()=>{if(!count)select('all');},[count]);
  useEffect(()=>{
    if(revealed===null)return;
    const dismiss=(e:Event)=>{
      if(!(e.target instanceof Element && e.target.closest('[data-revealed="true"]')))reveal(null);
    };
    const escape=(e:KeyboardEvent)=>{if(e.key==='Escape')reveal(null);};
    document.addEventListener('pointerdown',dismiss,true);
    document.addEventListener('keydown',escape);
    return ()=>{
      document.removeEventListener('pointerdown',dismiss,true);
      document.removeEventListener('keydown',escape);
    };
  },[revealed]);
  const rows=enabled?filterChats(chats,filter):chats;
  const targets=rows.filter(c=>selected?.includes(c.id));
  const toggle=(id:number)=>set(prev=>prev?.includes(id)?prev.filter(n=>n!==id):[...prev??[],id].slice(0,100));
  const priority=targets.every(c=>c.organizer?.priority);
  const archived=targets.every(c=>c.organizer?.archived);
  const apply=async(action:string,value?:boolean|number|string,items=targets)=>{
    if(!scope||busy)return;
    save(true);failed(false);
    try{
      const through:Record<number,number>={};
      for(const chat of items)if(typeof chat.previewMessageId==='number')through[chat.id]=chat.previewMessageId;
      const ids=items.filter(chat=>action!=='read'||through[chat.id]).map(c=>c.id);
      if(!ids.length)return;
      const result=await api.organize(scope,ids,action,value,through);
      setChats(current=>current.map(chat=>{
        const state=result.items.find(s=>s.chat_id===chat.id);
        if(!state)return chat;
        return state.organizer?{...chat,organizer:state.organizer,pinned:state.pinned??chat.pinned}:{...chat,...readFields(chat,state)};
      }));
      reset();
    }catch{if(dialog)failed(true);else showToast(t('ops.fail'),'error');}
    finally{save(false);}
  };
  const edit=(id:number)=>{set([id]);open(true);};
  const swipeProps=(chat:Chat)=>!enabled||selected?{}:{
    'data-archive-swipe':true,
    'data-revealed':revealed===chat.id,
    onPointerDown:(e:PointerEvent<HTMLDivElement>)=>{
      if(!e.isPrimary||e.button!==0)return;
      suppressClick.current=false;
      gesture.current={id:e.pointerId,x:e.clientX,y:e.clientY,dragging:false};
    },
    onPointerMove:(e:PointerEvent<HTMLDivElement>)=>{
      const start=gesture.current;
      if(!start||start.id!==e.pointerId)return;
      const dx=e.clientX-start.x,dy=e.clientY-start.y;
      if(start.dragging)return;
      const axis=swipeAxis(dx,dy);
      if(axis==='vertical'){gesture.current=null;return;}
      if(axis==='horizontal'){
        start.dragging=true;
        suppressClick.current=true;
        e.currentTarget.setPointerCapture(e.pointerId);
      }
    },
    onPointerCancel:()=>{gesture.current=null;},
    onPointerUp:(e:PointerEvent<HTMLDivElement>)=>{
      const start=gesture.current;
      gesture.current=null;
      if(start?.dragging&&start.id===e.pointerId&&Math.abs(e.clientX-start.x)>=32)
        reveal(e.clientX<start.x?chat.id:null);
    },
    onClickCapture:(e:MouseEvent)=>{
      if(e.detail&&suppressClick.current){
        e.stopPropagation();suppressClick.current=false;
      }else if(revealed===chat.id&&!(e.target as Element).closest('.archive-action')){
        e.stopPropagation();reveal(null);
      }
    }
  };
  const archiveAction=(chat:Chat)=>enabled&&!selected&&revealed===chat.id?
    <button type="button" className="archive-action" disabled={busy}
      onClick={()=>void apply('archived',!chat.organizer?.archived,[chat])}>
      <span className="material-symbols-outlined">{chat.organizer?.archived?'unarchive':'archive'}</span>
      {t(chat.organizer?.archived?'organizer.unarchive':'organizer.archive')}
    </button>:null;
  const toolbar=!enabled?null:<div className="organizer">
    {selected?<div>
      <button onClick={reset}>{t('common.cancel')}</button>
      <button onClick={()=>set(rows.slice(0,100).map(c=>c.id))}>{t('organizer.selectAll')}</button>
      <button disabled={!targets.length} onClick={()=>open(true)}>{t('organizer.edit')} · {targets.length}</button>
    </div>:count>0?<button type="button" className="archive-entry" onClick={()=>{reveal(null);select(filter==='all'?'archived':'all');}}>
      <span className="material-symbols-outlined">{filter==='all'?'archive':'arrow_back'}</span>
      {t(filter==='all'?'organizer.archived':'chat.title')}<small>{filter==='all'?count:''}</small>
      {filter==='all'&&<span className="material-symbols-outlined">chevron_right</span>}
    </button>:null}
    <SettingsDialog open={dialog} title={targets.length===1?targets[0].title:t('organizer.edit')+' · '+targets.length}
      onClose={()=>{if(!busy)reset();}}>
      <fieldset className="organizer-options" disabled={busy||!targets.length}>
        <button onClick={()=>void apply('priority',!priority)}>{t(priority?'organizer.unpriority':'organizer.priority')}</button>
        <button onClick={()=>void apply('archived',!archived)}>{t(archived?'organizer.unarchive':'organizer.archive')}</button>
        <button disabled={!targets.some(c=>c.unread&&typeof c.previewMessageId==='number')} onClick={()=>void apply('read')}>{t('organizer.read')}</button>
        <button onClick={()=>open(false)}>{t('organizer.select')}</button>
        <strong>{t('organizer.snooze')}</strong>
        {[60,480,1440,10080,0].map((mins,i)=><button key={mins} onClick={()=>void apply('snoozed_until',mins)}>
          {t(('organizer.'+['h1','h8','d1','d7','resume'][i]) as TranslationKey)}
        </button>)}
        {error&&<span role="alert">{t('ops.fail')}</span>}
      </fieldset>
    </SettingsDialog>
  </div>;
  return {swipeProps,archiveAction,toolbar,rows,selected:enabled?selected:null,edit:enabled?edit:null,toggle,filtered:enabled&&filter!=='all'};
}
