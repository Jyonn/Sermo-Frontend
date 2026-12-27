import test from 'node:test';
import assert from 'node:assert/strict';
import {matchingFavorites,inboxGroup,originalPath,type Favorite} from '../src/lib/library.ts';
test('search includes tags and notes, filters and routes original messages',()=>{
 const rows=[{tags:['文献'],note:'Review',category:'link'}] as Favorite[];
 assert.equal(matchingFavorites(rows,'all','文献 review').length,1);
 assert.equal(matchingFavorites(rows,'text','Review').length,0);
 assert.equal(originalPath(8,99),'/app/chats/8?locate=99');
});
test('open signups, own requests, and completed responses use distinct sections',()=>{
 const row={id:1,kind:'calendar',status:'pending',at:1,own:false};
 assert.equal(inboxGroup(row),'todo');
 assert.equal(inboxGroup({...row,own:true}),'own');
 assert.equal(inboxGroup({...row,status:'open'}),'todo');
 assert.equal(inboxGroup({...row,status:'joined'}),'done');
});
