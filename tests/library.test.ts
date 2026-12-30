import test from 'node:test';
import assert from 'node:assert/strict';
import {friendshipDays,anniversary,averageWeek,peakIndex,type ChatStats,shanghaiDay,matchingFavorites,inboxGroup,originalPath,type Favorite} from '../src/lib/library.ts';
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
test('weekly averages include quiet weekdays and handle partial first and last weeks',()=>{
 assert.equal(shanghaiDay(Date.parse('2024-02-28T16:00:00Z')),'2024-02-29');
 const stats={first:'2024-02-25',today:'2024-03-03',weekdays:[[4,1],[0,0],[2,1],[4,5],[0,0],[1,2],[5,6]]} as ChatStats;
 const week=averageWeek(stats);
 assert.deepEqual(week[6],[2.5,3]);
 assert.deepEqual(week[0],[4,1]);
 assert.equal(peakIndex(week),3);
 assert.deepEqual(averageWeek({...stats,today:stats.first})[4],[0,0]);
});
test('busiest hour is based on both sides, with stable ties',()=>{
 assert.equal(peakIndex([[0,4],[3,3],[1,5]]),1);
});
