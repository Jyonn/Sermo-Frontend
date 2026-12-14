import {useRef,useState,type FormEvent} from 'react';
import {useI18n, type TranslationKey} from '../lib/language';
import {uploadMessageMedia} from '../lib/messageUpload';
import type {ResearchReimbursement} from '../lib/research';
import {claimChanges} from '../lib/researchReimbursement';
import {showToast} from '../lib/toast';
import {useClaimChanges,type ClaimGuard} from './ResearchClaimGuard';
import {EvidenceField} from './ResearchReimbursementComposer';
import {ResearchLocalFilePreview} from './ResearchFilePreview';
import {SelectControl} from './SettingRow';
import type {ResearchMutation} from './ResearchWorkflow';

type Props={claim:ResearchReimbursement;busy:boolean;mutate:ResearchMutation};

export function ClaimTimeline({claim,nameOf,onOpen}:Pick<Props,'claim'>&{
  nameOf:(id:number)=>string;onOpen:(id:number)=>void;
}){
  const {t,language}=useI18n();
  const timestamp=new Intl.DateTimeFormat(language,{dateStyle:'medium',timeStyle:'short'});
  const actions=[{status:'submitted',at:claim.created_at,user_id:claim.user_id},...claimChanges(claim)];
  return <ol className="research-claim-timeline">
    {actions.map((entry,index)=><li key={index}>
      <div>
        <strong>{entry.status==='resubmitted'?t('researchChronelle.supplemented'):t(('researchFlow.'+entry.status) as TranslationKey)}</strong>
        {entry.user_id&&<span>{nameOf(entry.user_id)}</span>}
        <time dateTime={entry.at}>{timestamp.format(new Date(entry.at))}</time>
      </div>
      {entry.notes&&<p>{entry.notes}</p>}
      {!!entry.evidence?.length&&<div className="research-flow-actions">{entry.evidence.map((id,i)=>
        <button type="button" className="ghost-button" key={id} onClick={()=>onOpen(id)}>
          <span className="material-symbols-outlined" aria-hidden="true">attach_file</span>
          {t('lab.moreEvidence')} {i+1}
        </button>
      )}</div>}
    </li>)}
  </ol>;
}

export function ClaimReview({claim,busy,mutate,onDirty}:Props&ClaimGuard){
  const {t}=useI18n();
  const [status,setStatus]=useState(claim.status==='submitted'?'reviewed':claim.status);
  const [notes,setNotes]=useState(claim.status==='submitted'?'':claim.reviewer_note??'');
  useClaimChanges(claim.status==='submitted' ? status!=='reviewed'||Boolean(notes) :
    status!==claim.status||notes!==(claim.reviewer_note??''),onDirty);
  const canSend=!!notes.trim()||status==='reviewed';
  const changed=claim.status!==status||notes.trim()!==(claim.reviewer_note??'');
  async function submit(event:FormEvent){
    event.preventDefault();
    if(!busy&&canSend&&changed&&await mutate({action:'reimbursement_review',id:claim.id,status,notes:notes.trim()})){
      showToast(t('lab.reviewSent'));
    }
  }
  return <form onSubmit={submit}>
    <SelectControl label={t('research.status')} value={status} onChange={setStatus}
      options={['reviewed','needs_info','rejected'].map(value=>({value,label:t(('researchFlow.'+value) as TranslationKey)}))} disabled={busy}/>
    <label>{t('researchFlow.reviewNote')}
      <textarea required={status!=='reviewed'} maxLength={2000} disabled={busy} placeholder={status!=='reviewed'?t('lab.explainDecision'):undefined}
        value={notes} onChange={event=>setNotes(event.target.value)}/>
    </label>
    <button className="button" disabled={busy||!canSend||!changed}>{t('lab.sendReview')}</button>
  </form>;
}

export function ClaimSupplement({claim,busy,mutate,onBusy,onDirty}:Props&ClaimGuard&{onBusy:(busy:boolean)=>void}){
  const {t}=useI18n();
  const [files,setFiles]=useState<File[]>([]);
  const [notes,setNotes]=useState('');
  const [preview,setPreview]=useState<File>();
  const [error,setError]=useState('');
  const [progress,setProgress]=useState<number>();
  const uploaded=useRef(new WeakMap<File,number>());
  const ready=!!notes.trim()||files.length>0;
  useClaimChanges(ready,onDirty);
  const pending=busy||progress!==undefined;
  async function submit(event:FormEvent){
    event.preventDefault();
    if(!ready||pending)return;
    setError('');onBusy(true);setProgress(0);
    try{
      const ids:number[]=[];
      for(const file of files){
        let id=uploaded.current.get(file);
        if(id===undefined){
          const result=await uploadMessageMedia(file,'file',value=>setProgress((ids.length+value)/files.length));
          id=result.resource.resource_id;
          uploaded.current.set(file,id);
        }
        if(ids.includes(id)||claim.evidence.includes(id)){
          setError(t('lab.duplicateDocument'));
          return;
        }
        ids.push(id);
        setProgress(ids.length/files.length);
      }
      if(await mutate({action:'reimbursement_resubmit',id:claim.id,notes:notes.trim(),evidence:ids})){
        showToast(t('lab.supplementSent'));
      }
    }catch(e){
      setError(e instanceof Error?e.message:t('research.failed'));
    }finally{
      onBusy(false);setProgress(undefined);
    }
  }
  return <>
    <form onSubmit={submit}>
      <fieldset className="research-supplement" disabled={pending}>
        <label>{t('researchFlow.supplement')}<textarea maxLength={4000} value={notes}
          placeholder={t('lab.notesOrFile')} onChange={e=>setNotes(e.target.value)}/></label>
        <EvidenceField multiple label={t('lab.moreEvidence')} files={files} onChange={next=>{setFiles(next);setError('');}} onPreview={setPreview}/>
        {progress!==undefined&&files.length>0&&<progress value={progress} max={1}/>}
        {error&&<p className="research-form-error" role="alert">{error}</p>}
        <button className="button" disabled={!ready||pending}>{t('researchFlow.resubmit')}</button>
      </fieldset>
    </form>
    {preview&&<ResearchLocalFilePreview file={preview} onClose={()=>setPreview(undefined)}/>}
  </>;
}
