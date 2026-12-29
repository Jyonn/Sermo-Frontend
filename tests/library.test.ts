import test from 'node:test';
import assert from 'node:assert/strict';
import {friendshipDays,anniversary,chatPeriod,chatMonth,shanghaiDay,matchingFavorites,inboxGroup,originalPath,type Favorite} from '../src/lib/library.ts';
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
test('anniversaries roll over at calendar boundaries and observe leap days on Feb 28',()=>{
 assert.deepEqual(anniversary('2024-02-29','2025-02-28'),{next:'2025-02-28',remaining:0,years:1});
 assert.deepEqual(anniversary('2024-02-29','2027-03-01'),{next:'2028-02-29',remaining:365,years:4});
 assert.equal(anniversary('2027-01-01','2026-12-31').remaining,1);
 assert.equal(anniversary('2030-02-10','2026-01-30').years,0);
});
test('chat periods keep quiet days, use a shared scale and distinguish both participants',()=>{
 assert.equal(shanghaiDay(Date.parse('2024-02-28T16:00:00Z')),'2024-02-29');
 const range=chatPeriod([{day:'2024-02-28',mine:2,total:12},{day:'2024-03-01',mine:7,total:12}],'2024-02-28','2024-03-01');
 assert.deepEqual(range.days[1],{day:'2024-02-29',mine:0,total:0});
 assert.deepEqual([range.mine,range.total,range.peak,range.active,range.scale],[9,24,2,2,10]);
});
test('monthly browsing excludes dates before friendship or after today',()=>{
 const rows=[{day:'2025-01-01',mine:1,total:1}];
 assert.equal(chatMonth(rows,'2024-12','2024-12-30','2025-01-01').days.length,2);
 assert.deepEqual(chatMonth(rows,'2025-01','2024-12-30','2025-01-01').days,rows);
 const empty=chatMonth([],'2024-02','2023-01-01','2025-02-01');
 assert.deepEqual([empty.days.length,empty.scale,empty.total],[29,1,0]);
});
