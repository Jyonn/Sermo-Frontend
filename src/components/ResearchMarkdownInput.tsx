import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Markdown } from './ResearchMarkdown';
import { useI18n, type TranslationKey } from '../lib/language';
import { useResearchEditor } from '../lib/useResearchEditor';
import { insertMarkdown, insertFormula, markdownTable, toggleFormat } from '../lib/researchMarkdownEdit';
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
  const [popup,setPopup]=useState<'heading'|'formula'|'code'|'table'>();
  const formulaAnchor=useRef<HTMLButtonElement>(null);
  const headingAnchor=useRef<HTMLButtonElement>(null);
  const tableAnchor=useRef<HTMLButtonElement>(null);
  const selection=useRef({start:0,end:0});
  const codeAnchor = useRef<HTMLButtonElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const snapshot=useRef(value??initialValue);
  const immersive = useMobileMarkdownEditor(root, mobileImmersive, Boolean(mobileSession), ()=>cancel());
  useEffect(()=>{if(immersive.mobile&&!immersive.active)setPreview(false);},[immersive.mobile,immersive.active]);
  const body = value ?? local;
  function change(next: string) { setLocal(next); onChange?.(next); }
  const editor = useResearchEditor(body, change, t('body'), t('mdPlaceholder'), mobileSession?.busy);
  function finish(){if(mobileSession?.busy)return;setPopup(undefined);if(mobileSession)mobileSession.onDone();else immersive.close();}
  function cancel(){if(mobileSession?.busy)return;setPopup(undefined);if(mobileSession)mobileSession.onCancel();else{change(snapshot.current);immersive.close();}}
  function focus(){if(!immersive.active)snapshot.current=body;immersive.focus();}
  function start(){if(!immersive.active)snapshot.current=body;immersive.start();}
  useLayoutEffect(()=>{if(mobileSession&&immersive.mobile)editor.focus();},[Boolean(mobileSession),immersive.mobile]);
  function setMode(reading: boolean) {
    setPopup(undefined);
    setPreview(reading);
  }
  const previewButton=<button className="v3-md-preview-toggle" type="button" title={t(preview ? 'edit' : 'previewMd')} aria-label={t(preview ? 'edit' : 'previewMd')} aria-pressed={preview} onMouseDown={event=>event.preventDefault()} onClick={event => {if(!immersive.mobile)event.currentTarget.focus({preventScroll:true});setPopup(undefined);setPreview(!preview);if(preview)requestAnimationFrame(()=>editor.focus());}}><span className="material-symbols-outlined" aria-hidden="true">{preview?'edit':'visibility'}</span></button>;
  function insert(before: string, after = '', fallback = t('mdText')) {
    const { start, end } = editor.selection();
    editor.apply(before === after ? toggleFormat(body,start,end,before,fallback) : insertMarkdown(body,start,end,before,after,fallback));
  }
  function formula(display: boolean) {
    const {start,end} = selection.current;
    setPopup(undefined);
    editor.apply(insertFormula(body,start,end,display));
  }
  function codeBlock(language:string) {
    const {start,end} = selection.current;
    const prefix = start && body[start - 1] !== '\n' ? '\n' : '';
    setPopup(undefined);
    editor.apply(insertMarkdown(body,start,end,prefix + '```' + language + '\n','\n```\n',t('mdText')));
  }
  const tools = [
    ['format_bold', 'mdBold', '**', '**'], ['format_italic', 'mdItalic', '*', '*'],
    ['link', 'link', '[', '](https://example.com)'], ['format_quote', 'mdQuote', '\n> ', ''],
    ['format_list_bulleted', 'mdList', '\n- ', ''], ['format_list_numbered', 'mdOrdered', '\n1. ', ''],
    ['code', 'mdCode', '`', '`'],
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
          selection.current=editor.selection();
          setPopup(popup==='formula'?undefined:'formula');
        }}><span className="material-symbols-outlined" aria-hidden="true">functions</span></button>
      {popup==='formula'&&<MarkdownToolMenu className="v3-formula-menu" anchor={formulaAnchor}
        label={t('math')} onClose={()=>setPopup(undefined)} items={[
          {label:<>{t('inlineMath')}<code aria-hidden="true">{'$x^2$'}</code></>,select:()=>formula(false)},
          {label:<>{t('displayMath')}<code aria-hidden="true">{'$$x^2$$'}</code></>,select:()=>formula(true)},
        ]}/>}
      {tools.map(([icon,key,before,after]) => <button key={key} type="button" title={t(key) + (key==='mdBold'?' (Ctrl/⌘ B)':key==='mdItalic'?' (Ctrl/⌘ I)':'')} aria-label={t(key)} disabled={preview} onMouseDown={e => e.preventDefault()} onClick={() => insert(before,after)}><span className="material-symbols-outlined" aria-hidden="true">{icon}</span></button>)}
      <button type="button" ref={codeAnchor} title={t('mdBlock')} aria-label={t('mdBlock')} aria-expanded={popup==='code'}
        aria-haspopup="menu" disabled={preview} onMouseDown={e=>e.preventDefault()} onClick={()=>{
          selection.current=editor.selection();
          setPopup(popup==='code'?undefined:'code');
        }}><span className="material-symbols-outlined" aria-hidden="true">data_object</span></button>
      {popup==='code' && <MarkdownToolMenu anchor={codeAnchor} className="v3-code-menu" label={t('mdBlock')} onClose={()=>setPopup(undefined)}
        items={['','Python','R','JavaScript','TypeScript','C++','Java','SQL','Bash','JSON','Rust','Go','Julia','HTML','CSS'].map(language=>({
          label:language || t('plainCode'), select:()=>codeBlock(language.toLowerCase()),
        }))} />}
      <button type="button" ref={tableAnchor} title={t('mdTable')} aria-label={t('mdTable')} aria-expanded={popup==='table'} disabled={preview} onMouseDown={e=>e.preventDefault()} onClick={()=>{selection.current=editor.selection();setPopup(popup==='table'?undefined:'table');}}><span className="material-symbols-outlined" aria-hidden="true">table</span></button>
      {popup==='table'&&<TablePicker anchor={tableAnchor} onClose={()=>setPopup(undefined)} onSelect={(x,y)=>{const {start,end}=selection.current;const text=markdownTable(x,y,t('mdColumn'));setPopup(undefined);editor.apply({body:body.slice(0,start)+text+body.slice(end),start:start+text.length,end:start+text.length});}}/>}
    </div>
    {mobileSession?.error&&<p className="v3-md-mobile-error" role="alert">{mobileSession.error}</p>}
    <div className="research-editor" hidden={preview} ref={editor.host} onFocus={focus} onPointerDown={start}
      style={{'--research-editor-rows':rows} as React.CSSProperties} />
    <textarea name="body" hidden aria-hidden="true" tabIndex={-1} required={required} maxLength={20000} value={body}
      onChange={e=>change(e.target.value)} onInvalid={e=>{e.preventDefault();setMode(false);requestAnimationFrame(editor.focus);}} />
    {preview && <div className="v3-editor-preview"><Markdown body={body || t('empty')} preview/></div>}
  </div>;
}
