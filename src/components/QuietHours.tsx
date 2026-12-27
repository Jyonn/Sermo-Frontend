import {useState,useEffect} from 'react';
import {api} from '../lib/api';
import {useI18n} from '../lib/language';
import {type Hours,updateHours} from '../lib/routine';
import {showToast} from '../lib/toast';

const clock=(m:number)=>String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
const minute=(v:string)=>Number(v.slice(0,2))*60+Number(v.slice(3));
export function QuietHours({scope}:{scope:string}){
  const {t}=useI18n();
  const [value,set]=useState<Partial<Hours>>();
  const [busy,save]=useState(false);
  const [error,fail]=useState(false);
  const [tick,retry]=useState(0);
  const [zone]=useState(()=>Intl.DateTimeFormat().resolvedOptions().timeZone);
  useEffect(()=>{
    let active=true;
    api.quietHours(scope).then(({quiet})=>{if(active){set(quiet);fail(false);}}).catch(()=>{if(active)fail(true);});
    return ()=>{active=false;};
  },[scope,tick]);
  async function change(input:Hours|{enabled:false}){
    save(true);
    try{
      const {quiet}=await api.quietHours(scope,input);
      set(quiet);updateHours(scope,quiet);showToast(t('routine.saved'));
    }catch{showToast(t('lib.error'),'error');}finally{save(false);}
  }
  const times=value?.zone&&clock(value.start!)+' – '+clock(value.end!);
  return <details className="routine-panel">
    <summary>{t('routine.title')} {times}</summary>
    {error?<button onClick={()=>retry(n=>n+1)}>{t('common.retry')}</button>:value?<form key={times} onSubmit={e=>{
      e.preventDefault();
      const form=new FormData(e.currentTarget);
      const start=minute(String(form.get('from'))),end=minute(String(form.get('to')));
      if(start===end)return showToast(t('routine.invalid'),'error');
      void change({start,end,zone:value.zone??zone});
    }}>
      <input name="from" aria-label={t('routine.start')} required type="time" defaultValue={clock(value.start??1380)}/>–
      <input name="to" aria-label={t('routine.end')} required type="time" defaultValue={clock(value.end??420)}/>
      <small>{value.zone??zone} · {t('routine.note')}</small>
      <button disabled={busy} className="secondary-button" type="submit">{times?t('common.save'):t('routine.enable')}</button>
      {times&&<button disabled={busy} type="button" className="ghost-button" onClick={()=>void change({enabled:false})}>{t('routine.off')}</button>}
    </form>:<progress/>}
  </details>;
}
