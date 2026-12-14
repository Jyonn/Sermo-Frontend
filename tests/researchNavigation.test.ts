import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {rememberResearchPosition, restoreResearchPosition, selectResearchProject} from '../src/lib/researchNavigation.ts';
import type {ResearchSummary} from '../src/lib/research';
const projects:ResearchSummary[]=[{id:1,title:'Archived',status:'archived',start:'2026-10-28',end:null},{id:2,title:'Active',status:'active',start:'2026-10-28',end:null}];
test('mobile research header spans the viewport without inherited shell gutters',()=>{
  const css=readFileSync(new URL('../src/pages/ResearchWorkspaceLayout.css',import.meta.url),'utf8');
  assert.match(css,/@media\(max-width:719px\)\{\s*\.shell-no-topbar\.research-workspace-shell\{width:100%;margin-inline:0\}/);
  assert.match(css,/research-direct-workspace>\.tab-sticky-header\{width:100%;margin-inline:0;padding-inline:24px;border-radius:0\}/);
  assert.match(css,/height:100dvh;min-height:0;padding-inline:0/);
});
test('current project resolves remembered selection, active fallback and empty membership',()=>{
  assert.equal(selectResearchProject(projects,1),1);
  assert.equal(selectResearchProject(projects,null),2);
  assert.equal(selectResearchProject(projects,999),2);
  assert.equal(selectResearchProject(projects.slice(0,1),null),1);
  assert.equal(selectResearchProject([],2),null);
});
test('research renders the selected project directly and keeps management in a floating Drawer',()=>{
  const page=readFileSync(new URL('../src/pages/ResearchPage.tsx',import.meta.url),'utf8');
  assert.doesNotMatch(page,/historyKey="research-project"|workspaceSelected=/);
  assert.match(page,/<ResearchProjectHeader/);
  assert.match(page,/onBack=\{showDirectory\}/);
  assert.match(page,/const showDirectory =[\s\S]*setBrowsing\(true\)[\s\S]*setSearch\(\{\},/);
  assert.doesNotMatch(page,/secondary=\{id&&list.length/);
  assert.match(page,/historyKey="research-members"/);
  assert.match(page,/localStorage.setItem\(memoryKey/);
  assert.doesNotMatch(page,/<p className="research-muted">\{t\('research.shared'\)\}/);
  const comments=readFileSync(new URL('../src/components/ResearchComments.tsx',import.meta.url),'utf8');
  assert.ok(comments.indexOf('research-comments-scroll')<comments.indexOf('research-compose-dock'));
  const item=readFileSync(new URL('../src/components/ResearchTaskItem.tsx',import.meta.url),'utf8');
  assert.doesNotMatch(item,/research-task-excerpt/);
});

test('a new row above the original task keeps the keyboard user in the same place', () => {
  let focused = false;
  let itemTop = 254;
  let visible = true;
  const item = {
    dataset: {taskAnchor: 'plan:2026-12-14:task-1'},
    getBoundingClientRect: () => ({top: itemTop}),
    focus: ({preventScroll}: FocusOptions) => { focused = !!preventScroll; },
  };
  const panel = {
    scrollTop: 190,
    querySelector: () => item,
    querySelectorAll: () => visible ? [item] : [],
    getBoundingClientRect: () => ({top: 100}),
  };
  const root = {querySelector: () => panel} as unknown as HTMLElement;
  const saved = rememberResearchPosition(root);
  assert.deepEqual(saved, {top: 190, offset: 154, anchor: item.dataset.taskAnchor});
  panel.scrollTop = 0;
  itemTop += 190 + 62;
  restoreResearchPosition(root, saved);
  assert.equal(panel.scrollTop, 252);
  assert.equal(focused, true);

  // A completed review disappears from the queue. Never focus a different row by index.
  focused = false;
  visible = false;
  panel.scrollTop = 0;
  restoreResearchPosition(root, saved);
  assert.equal(panel.scrollTop, 190);
  assert.equal(focused, false);
  restoreResearchPosition(null, saved);
});

test('the research workspace uses localized text with matching placeholders in both Chinese variants and English', () => {
  const [cn, tw, en] = ['zh-CN', 'zh-TW', 'en'].map(locale =>
    JSON.parse(readFileSync(new URL('../src/locales/'+locale+'/translation.json', import.meta.url), 'utf8')) as Record<string,string>
  );
  const fields = (text: string) => (text.match(/{{[^}]+}}/g) ?? []).sort();
  for (const key of Object.keys(cn).filter(name => /^(research|lab\.|notification\.research)/.test(name))) {
    for (const strings of [tw, en]) {
      assert.ok(strings[key], key);
      assert.deepEqual(fields(strings[key]), fields(cn[key]), key);
    }
  }
});
