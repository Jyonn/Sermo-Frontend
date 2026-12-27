import {useSwitch} from '../lib/operations';
import {showToast} from '../lib/toast';
import {useEffect, useState} from 'react';
import {api} from '../lib/api';
import {useI18n} from '../lib/language';
import type {SquareStatementDTO} from '../types';
import {SideDrawer} from './SideDrawer';
import {QuietState} from './BoundaryState';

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

function SavedRow({id, onRemove, onOpen}: {id: number; onRemove: (id: number) => void; onOpen: (id: number) => void}) {
  const {t} = useI18n();
  const [post, setPost] = useState<SquareStatementDTO | null>();
  useEffect(() => {
    const controller = new AbortController();
    api.getSquareStatement(id, controller.signal).then(setPost).catch(() => {
      if (!controller.signal.aborted) setPost(null);
    });
    return () => controller.abort();
  }, [id]);
  return <div className="square-saved-row">
    <button type="button" disabled={post === undefined} onClick={() => onOpen(id)}>
      {post ? <><strong>{post.is_anonymous ? t('square.anonymousUser') : post.user.name}</strong>
        <span>{post.text || post.external_media?.title || (post.media[0]?.kind === 'video' ? t('media.video')
          : post.media[0]?.kind === 'image' ? t('square.photo') : t('square.statementDetail'))}</span></>
        : post === null ? t('square.statementUnavailable') : t('common.loading')}
    </button>
    <button type="button" aria-label={t('square.unsave')} onClick={() => onRemove(id)}>
      <span className="material-symbols-outlined">bookmark_remove</span>
    </button>
  </div>;
}

export function SquareSavedPosts({open, ids, onOpen, onRemove, onClose}: {
  open: boolean; ids: number[]; onOpen: (id: number) => void; onRemove: (id: number) => void; onClose: () => void;
}) {
  const {t} = useI18n();
  const [limit, setLimit] = useState(8);
  useEffect(() => {if (!open) setLimit(8);}, [open]);
  return <SideDrawer title={t('square.localSaved')} historyMode="route" open={open} onClose={onClose}>
    {open && (ids.length ? ids.slice(0, limit).map(id => <SavedRow key={id} id={id} onRemove={onRemove} onOpen={onOpen}/>)
      : <QuietState icon="bookmark" title={t('square.emptySaved')}/>)}
    {ids.length > limit && <button type="button" className="square-reader-retry" onClick={() => setLimit(n => n + 8)}>{t('common.more')}</button>}
  </SideDrawer>;
}
