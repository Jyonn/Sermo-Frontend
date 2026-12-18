import { useLayoutEffect, useRef } from 'react';
import { Compartment, EditorState, Transaction } from '@codemirror/state';
import { EditorView, keymap, placeholder } from '@codemirror/view';
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands';
import { markdown, markdownLanguage } from '@codemirror/lang-markdown';
import { syntaxHighlighting } from '@codemirror/language';
import { classHighlighter } from '@lezer/highlight';
import { codeLanguage } from './researchCode';
import { toggleFormat } from './researchMarkdownEdit';

const editing = new Compartment();
const limit = 20000;
type Edit = {body:string; start:number; end:number};

function applyEdit(view: EditorView, edit: Edit) {
  if (view.state.readOnly || edit.body.length > limit) return false;
  const old = view.state.doc.toString();
  let from = 0, end = old.length, nextEnd = edit.body.length;
  while (from < end && old[from] === edit.body[from]) from++;
  while (end > from && nextEnd > from && old[end - 1] === edit.body[nextEnd - 1]) { end--; nextEnd--; }
  view.dispatch({
    changes: {from, to:end, insert:edit.body.slice(from, nextEnd)},
    selection: {anchor:edit.start, head:edit.end}, userEvent:'input.format', scrollIntoView:true,
  });
  return true;
}

function toggle(mark: string) {
  return (view: EditorView) => {
    const {from, to} = view.state.selection.main;
    return applyEdit(view, toggleFormat(view.state.doc.toString(), from, to, mark));
  };
}

const formatting = [
  keymap.of([{key:'Mod-b',run:toggle('**')}, {key:'Mod-i',run:toggle('*')}, {key:'Mod-`',run:toggle('`')}]),
  markdown({base:markdownLanguage, codeLanguages:codeLanguage}),
  syntaxHighlighting(classHighlighter),
  history(), keymap.of([...historyKeymap, ...defaultKeymap]),
  EditorView.lineWrapping,
  EditorState.transactionFilter.of(tr => tr.docChanged && tr.newDoc.length > limit ? [] : tr),
];

export function useResearchEditor(body: string, change: (text:string)=>void, label:string, hint:string, busy=false) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView>();
  const update = useRef(change);
  update.current = change;
  useLayoutEffect(() => {
    const editor = new EditorView({
      parent:host.current!, doc:body,
      extensions:[formatting, editing.of([]), EditorView.updateListener.of(event => {
        if (event.docChanged && !event.transactions.some(tr=>tr.annotation(Transaction.remote))) {
          update.current(event.state.doc.toString());
        }
      })],
    });
    view.current = editor;
    return () => { view.current = undefined; editor.destroy(); };
  }, []);
  useLayoutEffect(() => {
    view.current?.dispatch({effects:editing.reconfigure([
      EditorState.readOnly.of(busy), EditorView.editable.of(!busy), placeholder(hint),
      EditorView.contentAttributes.of({'aria-label':label,'aria-multiline':'true',tabindex:'0'}),
    ])});
  }, [busy, label, hint]);
  useLayoutEffect(() => {
    const editor = view.current;
    if (!editor || editor.state.doc.toString() === body) return;
    editor.dispatch({changes:{from:0,to:editor.state.doc.length,insert:body},
      annotations:[Transaction.remote.of(true),Transaction.addToHistory.of(false)]});
  }, [body]);

  return {
    host,
    selection() {
      const range = view.current?.state.selection.main;
      return {start:range?.from ?? 0,end:range?.to ?? 0};
    },
    focus() { view.current?.focus(); },
    apply(edit:Edit) {
      if (view.current && applyEdit(view.current, edit)) view.current.focus();
    },
  };
}
