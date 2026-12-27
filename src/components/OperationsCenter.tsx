import {useEffect,useState} from 'react';
import {api} from '../lib/api';
import {useI18n,type TranslationKey} from '../lib/language';
import type {Operations,SwitchRule,SwitchKey} from '../lib/operations';
import './OperationsCenter.css';

function Rule({name,rule,onSave}:{name:SwitchKey;rule:SwitchRule;onSave:(value:SwitchRule)=>void}){
  const {t}=useI18n();
  const [saving,setSaving]=useState(false);
  const [error,setError]=useState(false);
  return <form className="ops-rule" onSubmit={async event=>{
    event.preventDefault();
    const form=new FormData(event.currentTarget);
    const spaces=String(form.get('spaces')).trim().split(/[,，\s]+/).filter(Boolean).map(Number);
    setSaving(true);setError(false);
    try{
      onSave(await api.saveSwitch(name,{revision:rule.revision,enabled:form.has('enabled'),percent:Number(form.get('percent')),spaces}));
    }catch{setError(true);}
    finally{setSaving(false);}
  }}>
    <label><input type="checkbox" defaultChecked={rule.enabled} name="enabled"/> {t(('ops.'+name) as TranslationKey)}</label>
    <label>{t('ops.rollout')} <input name="percent" aria-label={t('ops.rollout')} required type="number" min="0" max="100" defaultValue={rule.percent}/>%</label>
    <input aria-label={t('ops.spaces')} name="spaces" placeholder={t('ops.spaces')} defaultValue={rule.spaces.join(',')} pattern="[0-9,， ]*"/>
    <button type="submit" className="ghost-button" disabled={saving}>{t('ops.save')}</button>
    {error&&<span role="alert">{t('ops.fail')}</span>}
  </form>;
}

export function OperationsCenter(){
  const {t}=useI18n();
  const [hours,setHours]=useState(1);
  const [tick,setTick]=useState(0);
  const [tab,setTab]=useState<'health'|'errors'|'config'>('health');
  const [data,setData]=useState<Operations>();
  const [failure,setFailure]=useState(false);
  const [busy,setBusy]=useState(true);
  const [filter,setFilter]=useState('');
  const [saved,setSaved]=useState('');
  useEffect(()=>{
    let active=true;
    setBusy(true);setFailure(false);setSaved('');
    api.getOperations(hours).then(snapshot=>{if(active)setData(snapshot);})
      .catch(()=>{if(active)setFailure(true);}).finally(()=>{if(active)setBusy(false);});
    return ()=>{active=false;};
  },[hours,tick]);
  const rows=data?.health.filter(row=>filter==='5xx'?row.errors:filter==='4xx'?row.rejected:row.route.toLowerCase().includes(filter.toLowerCase()))??[];
  return <section className="ops-center" aria-busy={busy}>
    <header>
      {(['health','errors','config'] as const).map(key=><button className="ghost-button" key={key}
        aria-pressed={key===tab} onClick={()=>setTab(key)}>{t(('ops.'+key) as TranslationKey)}</button>)}
      {tab!=='config'&&<select aria-label={t('ops.hours')} value={hours} onChange={e=>setHours(Number(e.target.value))}>
        {[1,6,24].map(h=><option key={h} value={h}>{h} {t('ops.hours')}</option>)}
      </select>}
      <button type="button" className="ghost-button" disabled={busy} onClick={()=>setTick(tick+1)}>{t('management.refresh')}</button>
    </header>
    {busy&&<progress/>}
    {failure&&<p role="alert">{t('ops.fail')}</p>}
    {data&&!failure&&tab==='health'&&<>
      <input placeholder={t('ops.find')} aria-label={t('ops.find')} value={filter} onChange={e=>setFilter(e.target.value)}/>
      <div className="ops-scroll"><table>
        <thead><tr>{['API',t('ops.traffic'),'4xx','5xx',t('ops.business'),t('ops.slow'),'P95 (ms)'].map(x=><th key={x}>{x}</th>)}</tr></thead>
        <tbody>{rows.map(row=><tr key={row.route}><td>{row.route}</td><td>{row.count}</td><td>{row.rejected}</td>
          <td className={row.errors?'ops-warning':''}>{row.errors}</td><td>{row.business}</td><td>{row.slow}</td><td>{row.p95?'≤ '+row.p95:'> 10000'}</td></tr>)}</tbody>
      </table></div>{!rows.length&&<p>{t('ops.empty')}</p>}
    </>}
    {data&&!failure&&tab==='errors'&&<div className="ops-scroll">
      {data.faults.map(f=><article key={JSON.stringify(f)}><strong>{f.area} · {f.kind} {f.react?'React #'+f.react:''} × {f.count}</strong>
        <span>{f.release} · {f.browser} · {f.line}:{f.column}</span>
        <small>{t('ops.last')} {new Date(f.last*1000).toLocaleString()}</small></article>)}
      {!data.faults.length&&<p>{t('ops.empty')}</p>}
    </div>}
    {data&&!failure&&tab==='config'&&<>
      {saved&&<small role="status">{saved}</small>}
      {(Object.keys(data.switches) as SwitchKey[]).map(key=><Rule key={key+data.switches[key].revision} name={key} rule={data.switches[key]}
        onSave={value=>{setData(prev=>prev&&({...prev,switches:{...prev.switches,[key]:value}}));setSaved(t(('ops.'+key) as TranslationKey)+' · '+t('ops.saved'));}}/>)}
    </>}
  </section>;
}
