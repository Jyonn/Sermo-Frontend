import {useEffect,useState} from 'react';
import type {Chat} from '../types';
import {useI18n} from '../lib/language';
import {OUTBOX_EVENT,listOutbox,removeDelivery,retryDelivery,type OutboxItem} from '../lib/chatOutbox';
import {needsConfirmation,showDelivery} from '../lib/outboxPolicy';
import {SettingsDialog} from './SettingsDialog';
import './ChatOutboxStatus.css';

export function ChatOutboxStatus({scope,chats,chatId}:{scope:string;chats:Chat[];chatId?:number}) {
  const {t}=useI18n();
  const [open,setOpen]=useState(false);
  const [failed,setFailed]=useState(false);
  const [jobs,setJobs]=useState<OutboxItem[]>([]);
  useEffect(()=>{
    let timer=0,revision=0;
    const refresh=async()=>{
      const version=++revision;
      clearTimeout(timer);
      const rows=await listOutbox(scope).catch(()=>[]);
      if(version!==revision)return;
      const now=Date.now();
      const items=rows.filter(job=>!chatId || job.chatId===chatId);
      const visible=items.filter(job=>open || showDelivery(job,now,navigator.onLine));
      setJobs(visible);
      if(!items.length)setOpen(false);
      else timer=window.setTimeout(refresh,visible.length<items.length?2000:5000);
    };
    const events=[OUTBOX_EVENT,'online','offline'];
    events.forEach(event=>window.addEventListener(event,refresh));
    void refresh();
    return ()=>{revision++;clearTimeout(timer);events.forEach(event=>window.removeEventListener(event,refresh));};
  },[scope,chatId,open]);
  if(!jobs.length)return null;
  const now=Date.now();
  const paused=jobs.some(job=>needsConfirmation(job,now));
  const label=paused?t('outbox.paused'):navigator.onLine?t('outbox.pending'):t('outbox.offline');
  const change=async(job:OutboxItem,discard=false)=>{
    setFailed(false);
    try{
      if(discard)setFailed(!await removeDelivery(scope,job.id));
      else await retryDelivery(job);
    }catch{setFailed(true);}
  };
  return <>
    <button type="button" aria-label={t('outbox.name')+' · '+label+' · '+jobs.length} title={label} className={'chat-queue'+(chatId?' in-thread':'')+(paused?' needs-action':'')} onClick={()=>{setFailed(false);setOpen(true);}}>
      <span aria-hidden="true" className="material-symbols-outlined">{paused?'error_outline':navigator.onLine?'schedule':'cloud_off'}</span>
      {paused && label} {jobs.length}
    </button>
    <SettingsDialog open={open} title={t('outbox.name')} onClose={()=>setOpen(false)}>
      <div className="chat-queue-list">
        <small>{t('outbox.note')}</small>
        {failed&&<p role="alert">{t('outbox.error')}</p>}
        {jobs.map(job=>{
          const sending=(job.sendingUntil??0)>now;
          const held=needsConfirmation(job,now);
          return <article key={job.id}>
            <strong>{chats.find(chat=>chat.id===job.chatId)?.title??'#'+job.chatId}</strong>
            <span>{job.filename||job.content}</span>
            {job.missingFile?<small>{t('outbox.missing')}</small>:held && job.rejection?<small>{job.rejection}</small>:null}
            <footer>
              <small>{sending?t('outbox.sending'):held?t('outbox.paused'):t('outbox.pending')}</small>
              {!sending&&<button type="button" onClick={()=>void change(job,true)}>{t('outbox.remove')}</button>}
              {!sending&&held&&!job.missingFile&&<button type="button" onClick={()=>void change(job)}>{t('common.retry')}</button>}
            </footer>
          </article>;
        })}
      </div>
    </SettingsDialog>
  </>;
}
