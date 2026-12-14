import { useEffect, useRef, useState } from 'react';
import { api } from '../lib/api';
import { uploadMessageMedia } from '../lib/messageUpload';
import { showToast } from '../lib/toast';
import { moveDestinations, resourcePath, visibleResources, formatResourceSize, resourceHost, resourceFileLabel } from '../lib/researchResources';
import { useI18n, getActiveLocale } from '../lib/language';
import type { ResearchMember, ResearchResource, ResearchResourceSpace } from '../lib/research';
import { SideDrawer } from './SideDrawer';
import { ConfirmDialog } from './ConfirmDialog';
import { ContentLoader, QuietState } from './BoundaryState';
import { HeaderIconButton } from './HeaderIconButton';
import { PageTabs } from './PageTabs';
import { SelectControl } from './SettingRow';
import { ActionSheet } from './ActionSheet';
import { FileDropGuide } from './FileDropGuide';
import { ResearchFilePreview, type ResearchFile } from './ResearchFilePreview';
import './ResearchResources.css';

const symbol=(kind:string)=>kind==='folder'?'folder':kind==='link'?'link':'description';
export function ResearchResources({projectId,focus,taskId='',title,members=[],initialAdd=false,onClose}:{projectId:number;focus?:number;taskId?:string;title:string;members?:ResearchMember[];initialAdd?:boolean;onClose:()=>void}) {
  const {t}=useI18n();
  const [space,setSpace]=useState<ResearchResourceSpace|null>(null),[parent,setParent]=useState<number|null>(null);
  const [query,setQuery]=useState(''),[kind,setKind]=useState('all'),[sort,setSort]=useState('recent');
  const [error,setError]=useState(''),[busy,setBusy]=useState(false),[progress,setProgress]=useState(0),[uploadName,setUploadName]=useState('');
  const [addMenu,setAddMenu]=useState(initialAdd),[selected,setSelected]=useState<ResearchResource|null>(null);
  const [adding,setAdding]=useState<'folder'|'link'|null>(null),[name,setName]=useState(''),[url,setUrl]=useState('');
  const [editing,setEditing]=useState<ResearchResource|null>(null);
  const [destination,setDestination]=useState('');
  const [conflict,setConflict]=useState<ResearchResource|null>(null);
  const [opened,setOpened]=useState<number>();
  const [pendingFiles,setPendingFiles]=useState<File[]>([]);
  const [batch,setBatch]=useState({index:0,total:0});
  const [deleting,setDeleting]=useState<ResearchResource|null>(null);
  const [preview,setPreview]=useState<ResearchFile>();
  const opening=useRef(0);
  const fileInput=useRef<HTMLInputElement>(null);
  const [dragging,setDragging]=useState(false);
  const dragDepth=useRef(0),uploadQueue=useRef(false);
  async function uploadFiles(files:File[]){
    if(!files.length||uploadQueue.current||busy||!space?.writable)return;
    uploadQueue.current=true;setBusy(true);setPendingFiles([]);
    try {
      for (const [index, file] of files.entries()) {
        setBatch({index:index+1,total:files.length});
        if (!await upload(file)) { setPendingFiles(files.slice(index)); break; }
      }
    } finally { uploadQueue.current=false;setBusy(false); }
  }
  useEffect(()=>{const controller=new AbortController();api.researchResources(projectId,taskId,controller.signal).then(result => {
    if (controller.signal.aborted) return;
    setSpace(result);
    const target = result.items.find(item => item.id === focus);
    if (focus && !target) setError(t("lab.resourceGone"));
    if (target) {
      setParent(target.parent_id);
      requestAnimationFrame(() => document.getElementById("research-resource-" + target.id)?.scrollIntoView({ block: "center" }));
    }
  }).catch(e=>{if(!controller.signal.aborted)setError(e.message);});return()=>controller.abort();},[projectId,taskId]);
  const path=resourcePath(space?.items||[],parent);
  const items=visibleResources(space?.items||[],parent,query,kind,sort,members);
  const folders=items.filter(item=>item.kind==='folder'),files=items.filter(item=>item.kind!=='folder');
  const contextItems=parent===null?space?.items:space?.items.filter(item=>item.parent_id===parent);
  const fileCount=contextItems?.filter(item=>item.kind==='file').length||0,linkCount=contextItems?.filter(item=>item.kind==='link').length||0;
  function navigate(id:number|null){
    opening.current++;
    setOpened(undefined);setParent(id);setQuery('');setKind('all');setError('');setPendingFiles([]);
  }
  async function reload(){
    const data=await api.researchResources(projectId,taskId);
    setSpace(data);
    if(parent && !data.items.some(item=>item.id===parent))navigate(null);
    return data;
  }
  async function refresh(){
    setBusy(true);setError('');
    try{await reload();}catch(e){failed(e);}finally{setBusy(false);}
  }
  function failed(e:unknown){const message=e instanceof Error?e.message:t('research.failed');setError(message==='Resource changed'?t('lab.resourceChanged'):message==='Only two directory levels are allowed'?t('lab.resourceLimit'):message==='Directory is not empty'?t('resources.folderNotEmpty'):message==='Directory already exists'?t('resources.folderExists'):message);}
  function reflect(item:ResearchResource) {
    setSpace(current=>current && {...current,items:[item,...current.items.filter(row=>row.id!==item.id)]});
  }
  async function change(body:Record<string,unknown>){
    if(busy||conflict)return;
    setBusy(true);setError('');
    try{
      if(body.action==='delete'){
        await api.researchResourceAction(projectId,taskId,body);
        setSpace(current=>current && {...current,items:current.items.filter(row=>row.id!==body.id)});
      } else {
        const row=await api.researchResourceAction<ResearchResource>(projectId,taskId,body);
        reflect(row);
        navigate(row.parent_id);
        if(body.action==='edit')showToast(t('lab.moveSaved'));
      }
      setAdding(null);setDeleting(null);setEditing(null);
    }catch(e){
      if(body.action==='edit'&&editing&&e instanceof Error&&e.message==='Resource changed'){
        try{
          const data=await reload();
          const latest=data.items.find(item=>item.id===editing.id);
          if(latest&&latest.can_delete&&data.writable){
            setConflict(latest);
            setError(t('lab.reviewLatest'));
          }else{
            setEditing(null);
            setError(t('lab.resourceGone'));
          }
        }catch(loadError){failed(loadError);}
      }else failed(e);
    }finally{setBusy(false);}
  }
  async function upload(file:File){
    setProgress(0);setUploadName(file.name);setError('');
    try{
      const uploaded=await uploadMessageMedia(file,'file',setProgress);
      reflect(await api.researchResourceAction<ResearchResource>(projectId,taskId,{action:'add',kind:'file',parent_id:parent,name:file.name,resource_id:uploaded.resource.resource_id}));
      setQuery('');setKind('all');
      return true;
    }catch(e){failed(e);return false;}finally{setUploadName('');}
  }
  async function open(item:ResearchResource){
    if(item.kind==='folder'){opening.current++;navigate(item.id);return;}
    const request=++opening.current;
    setOpened(item.id);
    setError('');
    try{
      const result=await api.researchResourceAction<ResearchFile>(projectId,taskId,{action:'open',id:item.id});
      if(request===opening.current)setPreview({...result,name:item.name,link:item.kind==='link'});
    }catch(e){if(request===opening.current)failed(e);}finally{if(request===opening.current)setOpened(undefined);}
  }
  function add(value:'folder'|'link'){setName('');setUrl('');setError('');setAdding(value);}
  function more(item:ResearchResource){return <button className="resource-more" aria-label={t('resources.actions',{name:item.name})} disabled={busy} onClick={()=>setSelected(item)}><span className="material-symbols-outlined" aria-hidden="true">more_horiz</span></button>;}
  return <SideDrawer open className="research-resource-drawer" title={title} historyKey={`research-resources-${taskId||'project'}`} headerAction={space?.writable?<HeaderIconButton label={t('resources.add')} disabled={busy} onClick={()=>setAddMenu(true)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></HeaderIconButton>:undefined} onClose={()=>{if(!busy)onClose();}}>
    <div className="resource-library" onDragEnter={event=>{if(event.dataTransfer.types.includes('Files')){event.preventDefault();dragDepth.current++;if(space?.writable&&!busy&&!uploadQueue.current)setDragging(true);}}} onDragOver={event=>{if(event.dataTransfer.types.includes('Files')){event.preventDefault();event.dataTransfer.dropEffect=space?.writable&&!busy&&!uploadQueue.current?'copy':'none';}}} onDragLeave={event=>{event.preventDefault();dragDepth.current=Math.max(0,dragDepth.current-1);if(!dragDepth.current)setDragging(false);}} onDrop={event=>{event.preventDefault();dragDepth.current=0;setDragging(false);void uploadFiles(Array.from(event.dataTransfer.files));}}>
      {dragging&&<FileDropGuide resource/>}
      <header className="resource-library-intro"><span className="resource-library-mark material-symbols-outlined" aria-hidden="true">{taskId?'assignment':'folder_special'}</span><div><h2>{path[path.length - 1]?.name || t(taskId ? 'resources.task' : 'resources.project')}</h2>{space && <p>{t('resources.inventory',{files:fileCount,links:linkCount})}</p>}</div>{space&&<button className="ghost-button lab-resource-refresh" type="button" disabled={busy} onClick={()=>void refresh()} aria-label={t("lab.resourceReload")}><span className="material-symbols-outlined" aria-hidden="true">refresh</span></button>}{space&&!space.writable&&<span className="resource-readonly"><span className="material-symbols-outlined" aria-hidden="true">lock</span>{t('resources.archived')}</span>}</header>
      {!taskId&&<nav className="resource-breadcrumbs" aria-label={t('resources.location')}><button disabled={busy} onClick={()=>navigate(null)} aria-current={parent===null?'page':undefined}>{t('resources.title')}</button>{path.map(item=><span key={item.id}><span aria-hidden="true">/</span><button disabled={busy} aria-current={parent===item.id?'page':undefined} onClick={()=>navigate(item.id)}>{item.name}</button></span>)}</nav>}
      <label className="search-box resource-search"><span className="material-symbols-outlined" aria-hidden="true">search</span><input aria-label={t('resources.search')} type="search" placeholder={t('lab.resourceSearch')} value={query} onChange={event=>setQuery(event.target.value)}/></label>
      <div className="resource-toolbar"><PageTabs label={t('resources.filter')} value={kind} onChange={setKind} items={(['all','file','link'] as const).map(value=>({value,label:t(`resources.filter.${value}`)}))}/><SelectControl compact label={t('resources.sort')} value={sort} onChange={setSort} options={[{value:'recent',label:t('resources.recent')},{value:'name',label:t('resources.byName')}]}/></div>
      {uploadName&&<div className="resource-upload" role="status"><span className="material-symbols-outlined" aria-hidden="true">cloud_upload</span><div><strong>{uploadName}</strong><small>{batch.total>1?t('lab.batchUpload',batch):t('resources.uploading')} · {Math.round(progress*100)}%</small><progress value={progress} max={1}/></div></div>}
      {error&&!editing&&!adding&&!deleting&&<div role="alert" className="resource-error"><span>{error} {pendingFiles.length>0&&t("lab.uploadFailed",{count:pendingFiles.length})}</span><button className="ghost-button" disabled={busy} onClick={()=>pendingFiles.length?void uploadFiles(pendingFiles):void refresh()}>{t('common.retry')}</button></div>}
      {!space&&!error?<ContentLoader label={t('common.loading')} rows={3}/>:space&&<>
        {!!folders.length&&<section className="resource-folder-section"><h3>{t('resources.folders')}<span>{folders.length}</span></h3><div className="resource-folder-grid">{folders.map(item=><div className="resource-folder-card" key={item.id}><button disabled={busy} onClick={()=>navigate(item.id)}><span className="material-symbols-outlined" aria-hidden="true">folder</span><strong>{item.name}</strong><small>{t('resources.itemCount',{count:space.items.filter(child=>child.parent_id===item.id).length})}</small></button>{more(item)}</div>)}</div></section>}
        {!!files.length&&<section className="resource-file-section"><h3>{t(query?'resources.results':'resources.materials')}<span>{files.length}</span></h3><div className="resource-list">{files.map(item=>{
          const creator=members.find(member=>member.id===item.creator_id);
          return <div id={"research-resource-" + item.id} className="resource-item" data-focus={focus === item.id} key={item.id}><button className="resource-open" disabled={busy} onClick={()=>void open(item)}><span className={`resource-symbol is-${item.kind}`}><span className="material-symbols-outlined" aria-hidden="true">{symbol(item.kind)}</span><small>{item.kind==='link'?'URL':resourceFileLabel(item.name)}</small></span><span className="resource-item-copy"><strong>{item.name}</strong><span>{opened===item.id?t("lab.resourcePending"):item.kind==='link'?resourceHost(item.url):formatResourceSize(item.size)}</span><small>{[query?resourcePath(space.items,item.parent_id).map(row=>row.name).join(' / '):null,creator?.name,new Date(item.created_at).toLocaleDateString(getActiveLocale())].filter(Boolean).join(' · ')}</small></span></button>{more(item)}</div>;
        })}</div></section>}
        {!items.length&&<QuietState icon={query?'search_off':'folder_open'} title={t(query?'resources.noResults':'resources.empty')} description={t(query?'resources.searchHint':taskId?'resources.taskHint':'resources.projectHint')} action={!query&&space.writable?<button className="button" onClick={()=>setAddMenu(true)}>{t('resources.add')}</button>:undefined}/>}
      </>}
      <input ref={fileInput} type="file" multiple hidden onChange={event=>{const files=Array.from(event.target.files||[]);event.target.value='';void uploadFiles(files);}}/>
    </div>
    <ActionSheet compactHeader open={addMenu&&!!space?.writable} title={t('resources.add')} onClose={()=>setAddMenu(false)} actions={[
      {key:'file',label:t('resources.upload'),description:t('resources.uploadHint'),icon:<span className="material-symbols-outlined">upload_file</span>,onSelect:()=>fileInput.current?.click()},
      {key:'link',label:t('resources.addLink'),description:t('resources.linkHint'),icon:<span className="material-symbols-outlined">add_link</span>,onSelect:()=>add('link')},
      ...(!taskId?[{key:'folder',label:t('resources.addFolder'),description:t('resources.projectHint'),disabled:path.length>=2,icon:<span className="material-symbols-outlined">create_new_folder</span>,onSelect:()=>add('folder')}]:[]),
    ]}/>
    <ActionSheet open={!!selected} title={selected?.name||''} onClose={()=>setSelected(null)} actions={selected?[
      {key:'open',label:t(selected.kind==='folder'?'resources.openFolder':'researchChronelle.preview'),icon:<span className="material-symbols-outlined">{selected.kind==='folder'?'folder_open':'visibility'}</span>,onSelect:()=>{void open(selected);}},
      ...(query&&!taskId?[{key:'location',label:t('lab.resourceHere'),icon:<span className="material-symbols-outlined">folder_open</span>,onSelect:()=>navigate(selected.parent_id)}]:[]),
      ...(space?.writable&&selected.can_delete?[{key:'edit',label:t(taskId?'resources.rename':'lab.organize'),icon:<span className="material-symbols-outlined">edit</span>,onSelect:()=>{
        setError('');setEditing(selected);setConflict(null);setName(selected.name);setDestination(String(selected.parent_id||''));
      }},{key:'delete',label:t('resources.delete'),danger:true,description:selected.kind==='folder'?t('resources.folderNotEmpty'):undefined,icon:<span className="material-symbols-outlined">delete_outline</span>,disabled:selected.kind==='folder'&&space.items.some(item=>item.parent_id===selected.id),onSelect:()=>{setError('');setDeleting(selected);}}]:[]),
    ]:[]}/>
    {editing && space && <ConfirmDialog open title={t(taskId?'resources.rename':'lab.organize')} description="" busy={busy}
      confirmLabel={t("research.save")} confirmDisabled={!!conflict||!name.trim()||(name.trim()===editing.name&&destination===String(editing.parent_id||''))}
      onClose={()=>{setEditing(null);setConflict(null);setError('');}}
      onConfirm={()=>void change({action:'edit',id:editing.id,name:name.trim(),parent_id:Number(destination)||null,
        original_name:editing.name,original_parent:editing.parent_id})}>
      <div className="resource-form">
        <label>{t('research.name')}<input autoFocus maxLength={180} value={name} onChange={event=>setName(event.target.value)} disabled={busy}/></label>
        {!taskId && <SelectControl label={t("lab.destination")} disabled={busy} value={destination} onChange={setDestination}
          options={[{value:'',label:t("lab.resourceHome")},...moveDestinations(space.items,editing)]}/>}
        {error&&<p role="alert" className="resource-error">{error}</p>}
        {conflict&&<div className="resource-compare">
          <p>{[t('lab.resourceHome'),...resourcePath(space.items,conflict.parent_id).map(item=>item.name),conflict.name].join(' / ')}</p>
          <button type="button" className="ghost-button" onClick={()=>{
            const options=moveDestinations(space.items,conflict);
            if(name.trim()===editing.name)setName(conflict.name);
            if(destination===String(editing.parent_id||'')||(destination&&!options.some(item=>item.value===destination))){
              setDestination(String(conflict.parent_id||''));
            }
            setEditing(conflict);setConflict(null);setError('');
          }}>{t('lab.keepEditing')}</button>
        </div>}
      </div>
    </ConfirmDialog>}
    <ConfirmDialog open={!!adding} title={t(adding==='folder'?'resources.addFolder':'resources.addLink')} description="" busy={busy} confirmDisabled={!name.trim()||(adding==='link'&&!/^https?:\/\//i.test(url.trim()))} onClose={()=>setAdding(null)} onConfirm={()=>void change({action:'add',kind:adding,parent_id:parent,name,url})}><div className="resource-form"><label>{t('research.name')}<input autoFocus maxLength={180} value={name} onChange={event=>setName(event.target.value)} disabled={busy}/></label>{adding==='link'&&<label>{t('resources.link')}<input type="url" inputMode="url" placeholder="https://" maxLength={2048} value={url} onChange={event=>setUrl(event.target.value)} disabled={busy}/></label>}{error&&<p role="alert" className="resource-error">{error}</p>}</div></ConfirmDialog>
    <ConfirmDialog open={!!deleting} title={t('resources.delete')} description={deleting?.name||''} danger busy={busy} onClose={()=>setDeleting(null)} onConfirm={()=>void change({action:'delete',id:deleting?.id})}>{error&&<p role="alert" className="resource-error">{error}</p>}</ConfirmDialog>
    {preview&&<ResearchFilePreview file={preview} onClose={()=>setPreview(undefined)}/>}
  </SideDrawer>;
}
