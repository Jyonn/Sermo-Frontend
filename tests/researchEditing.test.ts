import test from 'node:test';
import assert from 'node:assert/strict';
import {codeLanguage, highlightResearchCode} from '../src/lib/researchCode.ts';
import {toggleFormat} from '../src/lib/researchMarkdownEdit.ts';
import {parseGlassTransparency} from '../src/lib/glassBubbleTransparency.ts';

test('viewer tint preserves both endpoints, rejects corrupt settings and defaults to 80% transparent',()=>{
  for (const value of [null,'',' ','NaN','1.3','-1']) assert.equal(parseGlassTransparency(value),.8);
  for (const n of [0,.27,.8,1]) assert.equal(parseGlassTransparency(String(n)),n);
});

test('formatting toggles in place, keeps the selection and supports a caret inside paired delimiters',()=>{
  for (const mark of ['*','**','`']) {
    const text='这是正文';
    const next=toggleFormat(text,2,4,mark);
    assert.equal(next.body,'这是'+mark+'正文'+mark);
    assert.deepEqual(toggleFormat(next.body,next.start,next.end,mark),{body:text,start:2,end:4});
    const empty=toggleFormat('',0,0,mark);
    assert.equal(empty.start,mark.length);
    assert.equal(empty.end,empty.start);
  }
  assert.equal(toggleFormat('**abc**',2,5,'*').body,'***abc***');
});

test('editor and preview resolve aliases to the same grammar and preserve unrecognized code',async()=>{
  for (const id of ['python','r','c++','bash','sql','julia','ts','js','json','go','html','css','rust','java']) {
    assert.ok(codeLanguage(id),id);
  }
  assert.equal(codeLanguage('ts example')?.name,'TypeScript');
  assert.deepEqual(await highlightResearchCode('<tag>','unknown-lang'),[]);
  for (const [language,code] of [['python','def f(x): return 3'],['js','const a = 5'],['sql','SELECT * FROM paper']]) {
    const ranges=await highlightResearchCode(code,language);
    assert.ok(ranges.some(r=>r.className.includes('tok-keyword')),language);
    assert.ok(ranges.every(r=>r.from>=0 && r.to<=code.length && r.from<r.to));
  }
});
