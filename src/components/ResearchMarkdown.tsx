import React, { useEffect, useRef, useState } from 'react';
import { useI18n } from '../lib/language';
import { parser } from '@lezer/markdown';
import { extractFormulas, type Formula } from '../lib/researchMath';
import './ResearchMarkdown.css';
import './ResearchText.css';
export function safeUrl(url: string) { return /^https?:\/\//i.test(url) ? url : undefined; }
function MathExpression({ formula }: { formula: Formula }) {
  const host = useRef<HTMLSpanElement>(null);
  const { source, tex, display } = formula;
  useEffect(() => {
    const node = host.current;
    if (!node) return;
    let active = true;
    node.textContent = source;
    void import('../lib/renderResearchMath').then(({ renderResearchMath }) => {
      if (active) renderResearchMath(node, { source, tex, display });
    }).catch(() => {
      // Incomplete TeX and unavailable chunks should leave the source readable.
      if (active) node.textContent = source;
    });
    return () => { active = false; };
  }, [source, tex, display]);
  return <span ref={host} className={display ? 'v3-math is-display' : 'v3-math'} />;
}

function inlineNodes(text: string, formulas: Formula[], depth = 0): React.ReactNode[] {
  function content(value: string) {
    if (!value.includes('\0')) return value;
    return value.split(/\0(\d+)\0/g).map((part, i) =>
      i % 2 ? <MathExpression key={i} formula={formulas[Number(part)]} /> : part);
  }
  const nodes:React.ReactNode[] = [];
  let offset = 0;
  const nested = (part:string) => depth < 12 ? inlineNodes(part, formulas, depth+1) : content(part);
  for (const {from,to,type} of parser.parseInline(text,0)) {
    const part = text.slice(from,to);
    nodes.push(content(text.slice(offset,from)));
    const kind = parser.nodeSet.types[type].name;
    if (kind === 'StrongEmphasis') nodes.push(<strong key={from}>{nested(part.slice(2,-2))}</strong>);
    else if (kind === 'Emphasis') nodes.push(<em key={from}>{nested(part.slice(1,-1))}</em>);
    else if (kind === 'InlineCode') {
      const marks = part.match(/^`+/)?.[0].length || 1;
      nodes.push(<code key={from}>{part.slice(marks,-marks)}</code>);
    } else {
      const link = kind === 'Link' && part.match(/^\[([^\]]+)\]\(([^\s]+)\)$/);
      nodes.push(link && safeUrl(link[2])
        ? <a key={from} href={link[2]} target="_blank" rel="noreferrer">{nested(link[1])}</a>
        : content(part));
    }
    offset = to;
  }
  nodes.push(content(text.slice(offset)));
  return nodes;
}
function CodeBlock({chunk}:{chunk:string}) {
  const info = chunk.match(/^```([^\n`]*)\n/)?.[1]?.trim() || '';
  const code = chunk.replace(/^```[^\n`]*\n|^```/,'').replace(/```$/,'');
  const [highlight, setHighlight] = useState<{code:string; info:string; nodes:React.ReactNode[]}>();
  useEffect(() => {
    if (!info) return;
    let active = true;
    void import('../lib/researchCode').then(({highlightResearchCode})=>highlightResearchCode(code,info)).then(ranges=>{
      if (!active || !ranges.length) return;
      const nodes:React.ReactNode[] = [];
      let offset=0;
      for (const {from,to,className} of ranges) {
        nodes.push(code.slice(offset,from), <span key={from} className={className}>{code.slice(from,to)}</span>);
        offset=to;
      }
      nodes.push(code.slice(offset));
      setHighlight({code,info,nodes});
    }).catch(()=>{ /* A missing grammar leaves the original code available. */ });
    return () => { active = false; };
  }, [code,info]);
  return <pre data-language={info.split(/\s+/)[0] || undefined}><code>
    {highlight?.code===code && highlight.info===info ? highlight.nodes : code}
  </code></pre>;
}

// Render untrusted content as React nodes, including the unmodified source view.
export function Markdown({body,preview=false}:{body:string;preview?:boolean}) {
  const {t} = useI18n();
  const [source,setSource] = useState(false);
  const label = t(source ? 'research.md.previewMd' : 'research.md.source');
  const chunks = body.split(/(```[\s\S]*?(?:```|$))/g);
  return <div className="research-markdown-reader" onClick={event=>{
    const selection = window.getSelection();
    if (source || (selection && !selection.isCollapsed && event.currentTarget.contains(selection.anchorNode))) {
      event.stopPropagation();
    }
  }}>
    {!preview && <button className="research-source-toggle" type="button" aria-label={label} title={label} aria-pressed={source}
      onClick={event=>{event.stopPropagation();setSource(value=>!value);}}>
      <span className="material-symbols-outlined" aria-hidden="true">{source?'visibility':'code'}</span>
    </button>}
    <div className="v3-markdown" data-research-text>
      {source ? <pre className="research-source">{body}</pre> : chunks.map((chunk,index)=>chunk.startsWith('```')
        ? <CodeBlock key={index} chunk={chunk}/>
        : <React.Fragment key={index}>{blocks(chunk)}</React.Fragment>)}
    </div>
  </div>;
}
function blocks(chunk: string) {
  const { source, formulas } = extractFormulas(chunk);
  const inline = (value: string) => inlineNodes(value, formulas);
  const lines = source.split('\n'), output: React.ReactNode[] = [];
  const cells = (line: string) => line.trim().replace(/^\|/,'').replace(/\|$/,'').split('|').map(cell => cell.trim());
  for(let i=0;i<lines.length;i++) {
    const line=lines[i];
    if(line.includes('|') && /^\s*\|?\s*:?-{3,}/.test(lines[i+1] || '') && cells(lines[i+1]).every(cell => /^:?-{3,}:?$/.test(cell))) {
      const headers=cells(line), rows:string[][]=[]; i+=2;
      while(i<lines.length && lines[i].includes('|')) { rows.push(cells(lines[i])); i++; }
      i--;
      output.push(<div className="v3-md-table" key={i}><table><thead><tr>{headers.map((cell,j)=><th key={j}>{inline(cell)}</th>)}</tr></thead><tbody>{rows.map((row,r)=><tr key={r}>{headers.map((_,c)=><td key={c}>{inline(row[c] || '')}</td>)}</tr>)}</tbody></table></div>);
      continue;
    }
    output.push((()=>{
    const heading=line.match(/^(#{1,6}) (.*)$/);
    if(heading)return React.createElement(`h${Math.min(6,heading[1].length+1)}`,{key:i},inline(heading[2]));
    if(/^> /.test(line))return <blockquote key={i}>{inline(line.slice(2))}</blockquote>;
    if(/^[-*] /.test(line))return <div className="v3-list-line" key={i}><span>•</span><span>{inline(line.slice(2))}</span></div>;
    if(/^\d+\. /.test(line))return <div className="v3-list-line" key={i}><span>{inline(line)}</span></div>;
    return line.trim()?<p key={i}>{inline(line)}</p>:<div className="v3-md-gap" key={i}/>;
    })());
  }
  return output;
}
