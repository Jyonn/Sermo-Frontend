import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Markdown } from './ResearchMarkdown';
import { useI18n, type TranslationKey } from '../lib/language';
import { insertMarkdown, insertFormula, markdownTable } from '../lib/researchMarkdownEdit';
import { MarkdownHeadingMenu, MarkdownToolMenu } from './MarkdownHeadingMenu';
import { TablePicker } from './ResearchTablePicker';
import { useMobileMarkdownEditor } from '../lib/useMobileMarkdownEditor';
import './ResearchMarkdownInput.css';
import './MobileMarkdownEditor.css';

type MobileSession = {onDone:()=>void;onCancel:()=>void;busy?:boolean;error?:string;doneLabel?:string;onSkip?:()=>void;skipLabel?:string};

export function MarkdownInput({ value, initialValue = '', onChange, required = false, rows = 6, mobileImmersive = true, workspace = false, mobileSession }: { value?: string; initialValue?:string; onChange?: (value: string) => void; required?: boolean; rows?: number; mobileImmersive?: boolean; workspace?: boolean; mobileSession?:MobileSession }) {
  const {t:translate}=useI18n();
  const t=(key:string)=>translate(('research.md.'+key) as TranslationKey);
  const [local, setLocal] = useState(initialValue);
  const [preview, setPreview] = useState(false);
  const [popup,setPopup]=useState<'heading'|'formula'|'table'>();
  const formulaAnchor=useRef<HTMLButtonElement>(null);
  const headingAnchor=useRef<HTMLButtonElement>(null);
  const tableAnchor=useRef<HTMLButtonElement>(null);
  const selection=useRef({start:0,end:0});
  const ref = useRef<HTMLTextAreaElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const snapshot=useRef(value??initialValue);
  const immersive = useMobileMarkdownEditor(root, mobileImmersive, Boolean(mobileSession), ()=>cancel());
  useEffect(()=>{if(immersive.mobile&&!immersive.active)setPreview(false);},[immersive.mobile,immersive.active]);
  const body = value ?? local;
  function change(next: string) { setLocal(next); onChange?.(next); }
  function finish(){if(mobileSession?.busy)return;setPopup(undefined);if(mobileSession)mobileSession.onDone();else immersive.close();}
  function cancel(){if(mobileSession?.busy)return;setPopup(undefined);if(mobileSession)mobileSession.onCancel();else{change(snapshot.current);immersive.close();}}
  function focus(){if(!immersive.active)snapshot.current=body;immersive.focus();}
  function start(){if(!immersive.active)snapshot.current=body;immersive.start();}
  useLayoutEffect(()=>{if(mobileSession&&immersive.mobile)ref.current?.focus({preventScroll:true});},[Boolean(mobileSession),immersive.mobile]);
  function setMode(reading: boolean) {
    setPopup(undefined);
    setPreview(reading);
  }
  const previewButton=<button className="v3-md-preview-toggle" type="button" title={t(preview ? 'edit' : 'previewMd')} aria-label={t(preview ? 'edit' : 'previewMd')} aria-pressed={preview} onMouseDown={event=>event.preventDefault()} onClick={event => {if(!immersive.mobile)event.currentTarget.focus({preventScroll:true});setPopup(undefined);setPreview(!preview);if(preview)requestAnimationFrame(()=>ref.current?.focus({preventScroll:true}));}}><span className="material-symbols-outlined" aria-hidden="true">{preview?'edit':'visibility'}</span></button>;
  function insert(before: string, after = '', fallback = t('mdText')) {
    const input = ref.current;
    if (!input) return;
    const start = input.selectionStart, end = input.selectionEnd;
    const next = insertMarkdown(body,start,end,before,after,fallback);
    change(next.body);
    requestAnimationFrame(() => { input.focus(); input.setSelectionRange(next.start,next.end); });
  }
  function formula(display: boolean) {
    const {start,end} = selection.current;
    const next = insertFormula(body,start,end,display);
    setPopup(undefined);
    change(next.body);
    requestAnimationFrame(() => {
      ref.current?.focus({preventScroll:true});
      ref.current?.setSelectionRange(next.start,next.end);
    });
  }
  const tools = [
    ['format_bold', 'mdBold', '**', '**'], ['format_italic', 'mdItalic', '*', '*'],
    ['link', 'link', '[', '](https://example.com)'], ['format_quote', 'mdQuote', '\n> ', ''],
    ['format_list_bulleted', 'mdList', '\n- ', ''], ['format_list_numbered', 'mdOrdered', '\n1. ', ''],
    ['code', 'mdCode', '`', '`'], ['data_object', 'mdBlock', '\n```\n', '\n```\n'],
  ] as const;
  return <div ref={root} className={`v3-md-input${workspace?' v3-md-workspace':''}${immersive.mobile?' v3-md-mobile':''}${immersive.active?' v3-md-immersive':''}`} role={immersive.active?'dialog':undefined} aria-modal={immersive.active||undefined} aria-label={immersive.active?t('body'):undefined}>
    {immersive.active?<div className="v3-md-mobile-actions"><button type="button" disabled={mobileSession?.busy} onMouseDown={event=>event.preventDefault()} onClick={cancel}>{translate('common.cancel')}</button>{mobileSession?.onSkip&&<button type="button" disabled={mobileSession.busy} onClick={mobileSession.onSkip}>{mobileSession.skipLabel}</button>}<span/>{previewButton}<button type="button" className="v3-md-done" disabled={mobileSession?.busy} onMouseDown={event=>event.preventDefault()} onClick={finish}>{mobileSession?.busy?translate('common.processing'):mobileSession?.doneLabel||translate('common.done')}</button></div>:workspace
      ? <div className="v3-md-modes" role="group" aria-label={t('body')}>
          <button type="button" aria-pressed={!preview} onClick={() => setMode(false)}>{t('edit')}</button>
          <button type="button" aria-pressed={preview} onClick={() => setMode(true)}>{t('previewMd')}</button>
        </div>
      : previewButton}
    <div className="v3-md-toolbar" role="toolbar" aria-label={t('mdTools')}>
      <button type="button" ref={headingAnchor} title={t('mdHeading')} aria-label={t('mdHeading')} aria-haspopup="menu" aria-expanded={popup==='heading'} disabled={preview} onMouseDown={e=>e.preventDefault()} onClick={()=>{setPopup(popup==='heading'?undefined:'heading');}}><span className="material-symbols-outlined" aria-hidden="true">format_h1</span></button>
      {popup==='heading'&&<MarkdownHeadingMenu anchor={headingAnchor} label={t('mdHeading')} onClose={()=>setPopup(undefined)} onSelect={level=>{insert(`\n${'#'.repeat(level)} `);setPopup(undefined);}}/>}
      <button ref={formulaAnchor} type="button" aria-label={t('math')} title={t('math')} aria-haspopup="menu"
        aria-expanded={popup==='formula'} disabled={preview} onMouseDown={event=>event.preventDefault()} onClick={()=>{
          selection.current={start:ref.current?.selectionStart||0,end:ref.current?.selectionEnd||0};
          setPopup(popup==='formula'?undefined:'formula');
        }}><span className="material-symbols-outlined" aria-hidden="true">functions</span></button>
      {popup==='formula'&&<MarkdownToolMenu className="v3-formula-menu" anchor={formulaAnchor}
        label={t('math')} onClose={()=>setPopup(undefined)} items={[
          {label:<>{t('inlineMath')}<code aria-hidden="true">{'$x^2$'}</code></>,select:()=>formula(false)},
          {label:<>{t('displayMath')}<code aria-hidden="true">{'$$x^2$$'}</code></>,select:()=>formula(true)},
        ]}/>}
      {tools.map(([icon,key,before,after]) => <button key={key} type="button" title={t(key)} aria-label={t(key)} disabled={preview} onMouseDown={e => e.preventDefault()} onClick={() => insert(before,after)}><span className="material-symbols-outlined" aria-hidden="true">{icon}</span></button>)}
      <button type="button" ref={tableAnchor} title={t('mdTable')} aria-label={t('mdTable')} aria-expanded={popup==='table'} disabled={preview} onMouseDown={e=>e.preventDefault()} onClick={()=>{selection.current={start:ref.current?.selectionStart||0,end:ref.current?.selectionEnd||0};setPopup(popup==='table'?undefined:'table');}}><span className="material-symbols-outlined" aria-hidden="true">table</span></button>
      {popup==='table'&&<TablePicker anchor={tableAnchor} onClose={()=>setPopup(undefined)} onSelect={(x,y)=>{const {start,end}=selection.current;const text=markdownTable(x,y,t('mdColumn'));change(body.slice(0,start)+text+body.slice(end));setPopup(undefined);requestAnimationFrame(()=>{ref.current?.focus();ref.current?.setSelectionRange(start+text.length,start+text.length);});}}/>}
    </div>
    {mobileSession?.error&&<p className="v3-md-mobile-error" role="alert">{mobileSession.error}</p>}
    <textarea ref={ref} name="body" aria-label={t('body')} rows={rows} maxLength={20000} required={required} readOnly={mobileSession?.busy} value={body} onFocus={focus} onPointerDown={start} onChange={e => change(e.target.value)} onInvalid={e => { if(preview) { e.preventDefault(); setPreview(false); requestAnimationFrame(() => { ref.current?.focus(); ref.current?.reportValidity(); }); } }} hidden={preview} placeholder={t('mdPlaceholder')}/>
    {preview && <div className="v3-editor-preview"><Markdown body={body || t('empty')}/></div>}
  </div>;
}
