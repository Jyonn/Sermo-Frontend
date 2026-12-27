import test from 'node:test';
import assert from 'node:assert/strict';
import {latestReceiptTarget, readFields, canReadMessage} from '../src/lib/chatRead.ts';
import type {Chat} from '../src/types.ts';

test('never acknowledges optimistic ids or messages from another chat', () => {
  assert.equal(latestReceiptTarget([{id:42,from:'other'},{id:'temp:6',from:'self'}]),42);
  assert.equal(latestReceiptTarget([{id:'temp:6',from:'self'}]),null);
  const chat = {id:1,readAt:1234,readThrough:5} as Chat;
  const state = {chat_id:1,last_read_at:1234,last_read_message_id:6,unread_count:1};
  assert.deepEqual(readFields(chat,{...state,chat_id:2}),{});
  assert.deepEqual(readFields(chat,{...state,last_read_at:1233}),{});
  assert.deepEqual(readFields(chat,{...state,last_read_message_id:4}),{});
  assert.equal(readFields(chat,state).unread,1);
});

test('reading history, hidden tabs, overlays and overscan do not acknowledge incoming messages', () => {
  const box = (top:number) => ({getBoundingClientRect:()=>({left:10,right:210,top,bottom:top+50,width:200})});
  const row = box(0) as unknown as HTMLElement;
  const list = {...box(0),scrollHeight:200,scrollTop:0,clientHeight:50,contains:(target:unknown)=>target===row} as unknown as HTMLElement;
  const doc = {visibilityState:'visible',elementFromPoint:()=>row as HTMLElement|null};
  Object.assign(globalThis,{document:doc,window:{innerHeight:500}});
  try {
    assert.equal(canReadMessage(list,row),false);
    list.scrollTop = 150;
    assert.equal(canReadMessage(list,row),true);
    assert.equal(canReadMessage(list,box(90) as unknown as HTMLElement),false);
    doc.visibilityState='hidden';
    assert.equal(canReadMessage(list,row),false);
    doc.visibilityState='visible';
    doc.elementFromPoint=()=>null;
    assert.equal(canReadMessage(list,row),false);
  } finally {
    Reflect.deleteProperty(globalThis,'document');
    Reflect.deleteProperty(globalThis,'window');
  }
});
