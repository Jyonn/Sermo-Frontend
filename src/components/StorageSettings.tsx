import {useState} from 'react';
import {useI18n} from '../lib/language';
import {clearThumbnails} from '../lib/mediaCache';
import {ConfirmDialog} from './ConfirmDialog';
import {SettingRow} from './SettingRow';
import {SettingsDialog} from './SettingsDialog';

type Bucket='media'|'activity';
type Summary={count:number;bytes:number;activities:number};
function snapshot(clear?:Bucket){
  return new Promise<Summary>((resolve,reject)=>{
    const worker=navigator.serviceWorker?.controller;
    if(!worker)return reject();
    const {port1,port2}=new MessageChannel();
    const timer=setTimeout(()=>{port1.close();reject();},4500);
    port1.onmessage=({data})=>{
      clearTimeout(timer);port1.close();
      if(data)resolve(data);else reject();
    };
    worker.postMessage({type:'LOCAL_MEDIA',clear},[port2]);
  });
}

export function StorageSettings(){
  const {t}=useI18n();
  const [open,show]=useState(false);
  const [summary,set]=useState<Summary>();
  const [bucket,choose]=useState<Bucket>();
  const [failed,fail]=useState(false);
  const [busy,wait]=useState(false);
  async function inspect(clear?:Bucket){
    if(busy)return;
    wait(true);fail(false);
    try{set(await snapshot(clear));if(clear==='media')clearThumbnails();}
    catch{fail(true);}
    finally{wait(false);choose(undefined);}
  }
  return <>
    <SettingRow title={t('cache.local')} onClick={()=>{show(true);void inspect();}}/>
    <SettingsDialog open={open} onClose={()=>{choose(undefined);show(false);}} title={t('cache.local')}>
      <div className="friend-library">
        <small>{t('cache.hint')}</small>
        {busy&&<progress/>}
        {failed?<button className="library-original" onClick={()=>void inspect()}>{t('cache.worker')}</button>:summary&&<>
          {(['media','activity'] as const).map(key=>{
            const count=key==='media'?summary.count:summary.activities;
            return <footer key={key}><span>{t(key==='media'?'cache.media':'cache.activity')}<br/>
              <small>{t('cache.count',{count})}{key==='media'&&' · '+(summary.bytes/1048576).toFixed(1)+' MB'}</small></span>
              <button disabled={busy||!count} onClick={()=>choose(key)}>{t('cache.purge')}</button></footer>;
          })}
        </>}
      </div>
      {bucket&&<ConfirmDialog open title={t(bucket==='media'?'cache.media':'cache.activity')} description={t('cache.hint')}
        danger busy={busy} confirmLabel={t('cache.purge')} onConfirm={()=>void inspect(bucket)} onClose={()=>choose(undefined)}/>}
    </SettingsDialog>
  </>;
}
