import {useState,useEffect} from 'react';
import {useNavigate} from 'react-router-dom';
import {useSwitch} from '../lib/operations';
import {type InboxRow,inboxGroup,originalPath} from '../lib/library';
import {api} from '../lib/api';
import {useI18n,type TranslationKey} from '../lib/language';
import {SideDrawer} from './SideDrawer';
import {showToast} from '../lib/toast';
import './FriendLibrary.css';

export function ActionInbox({scope,refresh}:{scope:string;refresh:()=>void}){
  const enabled=useSwitch(scope,'inbox');
  const [open,setOpen]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState(false);
  const [loading,setLoading]=useState(true);
  const [items,setItems]=useState<InboxRow[]>([]);
  const [tab,setTab]=useState('todo');
  const [tick,request]=useState(0);
  const navigate=useNavigate();
  const {t}=useI18n();
  useEffect(()=>{
    if(!enabled)return;
    let active=true;
    setLoading(true);
    api.actionInbox(scope).then(result=>{
      if(active){setItems(result.items);setError(false);}
    }).catch(()=>{if(active)setError(true);}).finally(()=>{if(active)setLoading(false);});
    return ()=>{active=false;};
  },[enabled,tick,scope]);
  if(!enabled)return null;
  const count=items.filter(r=>inboxGroup(r)==='todo').length;
  const rows=items.filter(r=>inboxGroup(r)===tab);
  const respond=async(row:InboxRow,accept:boolean)=>{
    setBusy(true);
    try{
      await api.respondInbox(scope,row.kind,row.id,accept);
      refresh();
    }catch{showToast(t('lib.error'),'error');}
    finally{request(n=>n+1);setBusy(false);}
  };
  const go=(row:InboxRow)=>{
    setOpen(false);
    if(row.chat)navigate(originalPath(row.chat,row.id));
    else if(row.project)navigate('/app/research?'+new URLSearchParams({project:String(row.project),...row.task?{task:String(row.task)}:{}}));
    else if(row.kind==='group')navigate('/app/chats/'+row.id);
    else navigate('/app/notifications?panel=friend-requests');
  };
  return <>
    <button className="relationship-entry" type="button" onClick={()=>{request(n=>n+1);setOpen(true);}}>
      <span className="material-symbols-outlined">inbox</span><strong>{t('inbox.title')}</strong>
      {!!count&&<b>{count}</b>}<span className="material-symbols-outlined">chevron_right</span>
    </button>
    <SideDrawer showTitle open={open} onClose={()=>setOpen(false)} title={t('inbox.title')} historyMode="route">
      <div className="friend-library">
        <div className="library-tabs">{['todo','own','done'].map(key=><button key={key} onClick={()=>setTab(key)} aria-pressed={tab===key}>{t(('inbox.'+key) as TranslationKey)}</button>)}
          <button aria-label={t('management.refresh')} disabled={loading} onClick={()=>request(n=>n+1)}><span className="material-symbols-outlined">refresh</span></button>
        </div>
        <small>{t('inbox.recent')}</small>
        {loading&&<progress/>}
        {error&&<p role="alert">{t('lib.error')}</p>}
        {!rows.length&&!loading&&!error&&<p>{t('inbox.empty')}</p>}
        {rows.map(row=><article key={row.kind+'-'+row.id}>
          <header><strong>{t(('inbox.'+row.kind) as TranslationKey)}</strong><small>{t(('inbox.'+(row.status==='open'?'available':row.status)) as TranslationKey)}</small></header>
          {!!(row.who||row.title)&&<p>{[row.who,row.title].filter(Boolean).join(' · ')}</p>}
          <footer><small>{new Date(row.at*1000).toLocaleDateString()}</small>
          {tab==='todo'&&['friend','group'].includes(row.kind)?<>
            <button disabled={busy||loading} onClick={()=>void respond(row,false)}>{t('inbox.reject')}</button>
            <button disabled={busy||loading} onClick={()=>void respond(row,true)}>{t('inbox.accept')}</button>
          </>:row.kind==='group'&&row.status!=='accepted'?null:<button onClick={()=>go(row)}>{t('inbox.go')} ↗</button>}
          </footer>
        </article>)}
      </div>
    </SideDrawer>
  </>;
}
