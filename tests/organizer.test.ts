import test from 'node:test';
import assert from 'node:assert/strict';
import {filterChats} from '../src/lib/organizer.ts';
import type {Chat} from '../src/types.ts';

const chats=[
  {id:1,pinned:false,type:'direct',lastActivity:11,unread:1},
  {id:2,pinned:false,type:'group',lastActivity:1,unread:1,hasUnreadMention:true,organizer:{archived:true,folder:'lab'}},
  {id:3,pinned:false,type:'group',lastActivity:4,organizer:{priority:true,snoozed_until:101}},
] as Chat[];
const ids=(filter:string,now=100)=>filterChats(chats,filter,new Map([[3,'text']]),now).map(c=>c.id);
test('archive hides chats in main list while preserving unread, mention and folder access',()=>{
  assert.deepEqual(ids('all'),[3,1]);assert.deepEqual(ids('unread'),[1,2]);
  assert.deepEqual(ids('mention'),[2]);assert.deepEqual(ids('archived'),[2]);
  assert.deepEqual(ids('folder:lab'),[2]);assert.deepEqual(ids('drafts'),[3]);
  assert.deepEqual(ids('muted'),[3]);assert.deepEqual(ids('muted',101),[]);
});
