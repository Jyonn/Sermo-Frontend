import test from 'node:test';
import assert from 'node:assert/strict';
import {friendshipDays,anniversary,monthDays,shanghaiDay,matchingFavorites,inboxGroup,originalPath,type Favorite} from '../src/lib/library.ts';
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
test('calendar dates match server midnight and weeks start on Monday',()=>{
 assert.equal(shanghaiDay(Date.parse('2024-02-28T16:00:00Z')),'2024-02-29');
 assert.equal(monthDays('2024-02').days.length,29);
 assert.equal(monthDays('2024-01').offset,0);
});
