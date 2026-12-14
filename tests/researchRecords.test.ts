import {test} from 'node:test';
import assert from 'node:assert/strict';
import {awardRows,claimRows,recordCsv,claimSum,pointTotals,recordFilter,recordMonth} from '../src/lib/researchRecords.ts';
import {claimChanges,uniqueDocuments} from '../src/lib/researchReimbursement.ts';
import type {ResearchReimbursement} from '../src/lib/research.ts';

test('member, query and month filters compose across an arbitrary length ledger',()=>{
  const rows=Array.from({length:132},(_,index)=>({
    user_id:index%2+1,created_at:index===131?'2026-11-30T17:00:00Z':'2026-11-30T06:00:00Z',
    reason:'Annual review '+index,
  }));
  assert.equal(recordMonth(rows.at(-1)!.created_at),'2026-12');
  const matches=recordFilter(rows,{person:'2',month:'2026-12',text:'review   SMITH'},new Map([[2,'Ann Smith']]),row=>row.reason);
  assert.deepEqual(matches,[rows.at(-1)]);
  assert.equal(recordFilter(rows,{person:'',month:'',text:''},new Map(),()=> '').length,132);
});
test('expense sums keep cents and reward units stay separate',()=>{
  assert.equal(claimSum([{amount:'0.10'},{amount:'0.20'}]),0.30);
  assert.deepEqual([...pointTotals([{reward_type:'a',amount:5},{reward_type:'b',amount:1},{reward_type:'a',amount:2}])],[['a',7],['b',1]]);
});
test('legacy claim displays the latest correct feedback before a supplement, new events take precedence',()=>{
  const old={user_id:7,status:'submitted',reviewer_id:8,reviewer_note:'invoice',reviewed_at:'2026-10-01',resubmitted_at:'2026-10-02'} as ResearchReimbursement;
  assert.deepEqual(claimChanges(old).map(change=>change.status),['needs_info','resubmitted']);
  assert.deepEqual(claimChanges({...old,history:[]}),[]);
  const doc={name:'a.pdf',size:570,lastModified:25};
  assert.equal(uniqueDocuments([doc,{...doc}]),false);
  assert.equal(uniqueDocuments([doc,{...doc,name:'b.pdf'}]),true);
});

test('CSV export keeps all filtered rows, preserves units, quotes user text and omits private review fields',()=>{
  const csv=recordCsv({
    name:"summary",headings:["time","name","units","amount","reason"],
    rows:awardRows(Array.from({length:40},(_,i)=>({id:String(i),user_id:1,reward_type:"coin",amount:i,
      reason:i===39?" =1+2":'A, "B"\nC',created_at:'2026-12-31T23:59:59+00:00'})),
      ()=>"+name",()=>"金",s=>s)
  });
  assert.equal(csv.charCodeAt(0),0xfeff);
  assert.equal(csv.split("\r\n").length,42);
  assert.ok(csv.includes('"2027-01-01 07:59:59","\'+name","金","39","\' =1+2"'));
  assert.ok(csv.includes('"A, ""B""\nC"'));
  const rows=claimRows([{user_id:7,id:'private',amount:"31.20",notes:'secret',reviewer_note:'hidden',evidence:[8],
    title:'Hotel',status:'reviewed',created_at:'2026-12-30T18:00:00Z'}],String,()=>"通过");
  assert.deepEqual(rows,[["2026-12-31 02:00:00","7","Hotel","","","31.20","通过",""]]);
});
