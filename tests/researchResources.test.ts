import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { moveDestinations, resourcePath, visibleResources, formatResourceSize, resourceHost, resourceFileLabel } from '../src/lib/researchResources.ts';

const folder=(id:number,parent_id:number|null)=>({id,parent_id,kind:'folder' as const,name:`Folder ${id}`,size:null,creator_id:1,created_at:'2026-10-29',can_delete:true});
test('resource navigation preserves the two-level path and handles root',()=>{
  const items=[folder(1,null),folder(2,1),folder(3,null)];
  assert.deepEqual(resourcePath(items,null),[]);
  assert.deepEqual(resourcePath(items,2).map(item=>item.id),[1,2]);
  assert.deepEqual(resourcePath(items,3).map(item=>item.id),[3]);
  assert.deepEqual(resourcePath(items,99),[]);
});
test('resource navigation terminates safely for malformed cycles',()=>{
  assert.equal(resourcePath([folder(1,2),folder(2,1)],1).length,2);
});
test('library filters within folders and searches across folder boundaries without mutating input',()=>{
  const items=[folder(1,null),{...folder(2,1),kind:'link' as const,name:'Research notes',url:'https://example.com/paper'},{...folder(3,null),kind:'file' as const,name:'Report.pdf'}];
  assert.deepEqual(visibleResources(items,null,'','all','recent').map(item=>item.id),[3,1]);
  assert.deepEqual(visibleResources(items,null,'paper','link','name').map(item=>item.id),[2]);
  assert.deepEqual(visibleResources(items,1,'','file','recent'),[]);
  assert.deepEqual(items.map(item=>item.id),[1,2,3]);
});
test('resource metadata formats files and links safely',()=>{
  assert.equal(formatResourceSize(1024),'1 KB');
  assert.equal(formatResourceSize(null),'0 B');
  assert.equal(resourceHost('https://example.com/paper'),'example.com');
  assert.equal(resourceHost('invalid'),'');
  assert.equal(resourceFileLabel('Report.pdf'),'PDF');
});
test('project and task materials share the resource browser',()=>{
  const page=readFileSync(new URL('../src/pages/ResearchPage.tsx',import.meta.url),'utf8');
  const overview=readFileSync(new URL('../src/components/ResearchWorkspace.tsx',import.meta.url),'utf8');
  const chat=readFileSync(new URL('../src/components/ResearchChat.tsx',import.meta.url),'utf8');
  assert.match(page,/<ResearchResources[\s\S]+projectId=\{current.id\} taskId=\{resourceTarget.taskId\}/);
  assert.match(page,/setResourceTarget\(\{ taskId: task.id \}\)/);
  assert.match(overview,/<MemberAvatarStack/);
  assert.doesNotMatch(overview,/ResearchResourceSummary/);
  assert.match(chat,/research-chat-project-section/);
  assert.match(chat,/if \(onProjectDetails\) onProjectDetails\(\)/);
});

test('a file matches its folders and uploader, moves respect the two level limit',()=>{
  const link={...folder(4,2), kind:"link" as const, name:"Test plan"};
  const items=[folder(1,null),folder(2,1),folder(3,null),link];
  assert.deepEqual(visibleResources(items,null,"plan 李 1","link","recent",[{name:"李老师",id:1,owner:true}]),[link]);
  assert.deepEqual(moveDestinations(items,items[0]),[]);
  assert.deepEqual(moveDestinations(items,items[1]).map(d=>d.value),["1","3"]);
  assert.deepEqual(moveDestinations(items,link).map(d=>d.label),["Folder 1","Folder 1 / Folder 2","Folder 3"]);
});
