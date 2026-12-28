import test from 'node:test';
import assert from 'node:assert/strict';
import {friendshipDays,momentLabel,matchingFavorites,inboxGroup,originalPath,type Favorite} from '../src/lib/library.ts';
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
test('friendship days follow local calendar days, including the first day',()=>{
 const since=new Date(2026,6,27,23,59).getTime()/1000;
 assert.equal(friendshipDays(since,new Date(2026,6,27,23,59)),1);
 assert.equal(friendshipDays(since,new Date(2026,6,28)),2);
});
test('memory summaries never render a raw URL from a legacy response',()=>{
 const row={id:1,category:'music' as const,at:1,text:'分享A的单曲《B》 https://music.163.com/song?id=1'};
 assert.equal(momentLabel(row,'Music'),'B');
 assert.equal(momentLabel({...row,text:'https://pocklo.jyonn.space/share/abcdefgh'},'Music'),'Music');
 assert.equal(momentLabel({...row,text:'西湖'},'Place'),'西湖');
});
