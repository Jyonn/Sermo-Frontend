import test from 'node:test';
import assert from 'node:assert/strict';
import {withinHours} from '../src/lib/routine.ts';
import {reservationState,type Fixture,localTime} from '../src/lib/club.ts';
import {readWithRetry} from '../src/lib/reliableRead.ts';

test('waitlists are ordered after occupied seats',()=>{
  const row={capacity:3,players:[{},{},{}],position:null} as unknown as Fixture;
  assert.equal(reservationState(row),'queue');
  assert.equal(reservationState({...row,position:3}),'unqueue');
  assert.equal(reservationState({...row,position:2}),'leave');
  assert.equal(reservationState({...row,owner:true}),'cancel');
  assert.equal(localTime(new Date(2026,2,1,15,20).getTime()),'2026-03-01T15:20');
});
test('quiet hours wrap and stop exactly at end',()=>{
  const rule={start:23*60,end:420,zone:'Asia/Shanghai'};
  assert.ok(withinHours(rule,new Date('2026-01-02T15:00:00Z')));
  assert.ok(withinHours(rule,new Date('2026-01-02T16:00:00Z')));
  assert.ok(!withinHours(rule,new Date('2026-01-02T23:00:00Z')));
  assert.ok(!withinHours({},new Date()));
});
test('only safe transient reads retry and no duplicate writes',async()=>{
  for(const [verb,path,status,count] of [['GET','/messages/',502,2],['POST','/messages/',502,1],['GET','/chats/',401,1],['GET','/other',504,1]] as const){
    let n=0;
    await readWithRetry(path,verb,async()=>{n++;return new Response('',{status});},undefined,1);
    assert.equal(n,count);
  }
  let n=0;
  const res=await readWithRetry('/messages/sync-v2','GET',async()=>{if(++n===1)throw new TypeError();return new Response('ok');},undefined,1);
  assert.equal(res.status,200);assert.equal(n,2);
});
