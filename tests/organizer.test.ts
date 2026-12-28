import test from 'node:test';
import assert from 'node:assert/strict';
import {filterChats,swipeAxis} from '../src/lib/organizer.ts';
import type {Chat} from '../src/types.ts';

const chats=[
  {id:1,pinned:false,type:'direct',lastActivity:11,unread:1},
  {id:2,pinned:false,type:'group',lastActivity:1,unread:1,hasUnreadMention:true,organizer:{archived:true,folder:'lab'}},
  {id:3,pinned:false,type:'group',lastActivity:4,organizer:{priority:true,snoozed_until:101}},
] as Chat[];
test('the main list and archive are disjoint even for unread mentions in old folders',()=>{
  assert.deepEqual(filterChats(chats,'all').map(c=>c.id),[3,1]);
  assert.deepEqual(filterChats(chats,'archived').map(c=>c.id),[2]);
});
test('vertical scrolling and small movements leave the archive closed',()=>{
  assert.equal(swipeAxis(-55,7),'horizontal');
  assert.equal(swipeAxis(48,4),'horizontal');
  assert.equal(swipeAxis(-6,1),'pending');
  assert.equal(swipeAxis(-40,46),'vertical');
});
