import {useSwitch} from '../lib/operations';
import {showToast} from '../lib/toast';
import {useEffect, useState} from 'react';
import {api} from '../lib/api';
import {useI18n} from '../lib/language';

function readIds(key: string) {
  try {
    const ids: unknown = JSON.parse(localStorage.getItem(key) ?? '[]');
    return Array.isArray(ids) ? ids.filter((id): id is number => Number.isSafeInteger(id) && id > 0) : [];
  } catch { return []; }
}

const imports=new Map<string,Promise<void>>();
export function migrateSavedPosts(scope:string){
  const key='square:saved:'+scope;
  const transfer=async()=>{
    if(localStorage.getItem(key+':migrated'))return;
    const legacy=readIds(key);
    for(let i=0;i<legacy.length;i+=100)await api.importPosts(scope,legacy.slice(i,i+100));
    localStorage.setItem(key+':migrated','1');
  };
  if(!imports.has(scope))imports.set(scope,transfer().finally(()=>imports.delete(scope)));
  return imports.get(scope)!;
}

// Store references only. Fetch each visible row with the viewer's current permissions.
export function useSavedPosts(scope: string | null) {
  const cloud=useSwitch(scope,'favorites');
  const {t}=useI18n();
  const key = 'square:saved:' + scope;
  const [state, setState] = useState(() => ({key, ids: readIds(key)}));
  const ids = state.key === key ? state.ids : readIds(key);
  useEffect(() => {
    const reload = () => setState({key, ids: readIds(key)});
    const sync = (e: StorageEvent) => {if (e.key === key) reload();};
    reload();
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, [key]);
  useEffect(()=>{
    if(!scope||!cloud)return;
    let active=true,serial=0;
    const sync=async()=>{
      const revision=++serial;
      await migrateSavedPosts(scope).catch(()=>{});
      if(!active)return;
      const snapshot=await api.savedPosts(scope);
      if(active&&revision===serial){
        setState({key,ids:snapshot.ids});
        localStorage.setItem(key,JSON.stringify(snapshot.ids));
      }
    };
    const reload=()=>void sync().catch(()=>{});
    reload();
    window.addEventListener('frienden:favorites',reload);
    return ()=>{active=false;window.removeEventListener('frienden:favorites',reload);};
  },[key,scope,cloud]);
  const toggle = async (id: number) => {
    if (!scope) return;
    if(cloud){
      try{
        await api.favorite(scope,'post',id,{remove:ids.includes(id)});
        window.dispatchEvent(new Event('frienden:favorites'));
      }catch{showToast(t('lib.error'),'error');}
      return;
    }
    const next = ids.includes(id) ? ids.filter(x => x !== id) : [id, ...ids];
    try {localStorage.setItem(key, JSON.stringify(next));} catch { /* Retain in this session. */ }
    setState({key, ids: next});
  };
  return {ids, toggle};
}
