import test from 'node:test';
import assert from 'node:assert/strict';
import {calendarColumns, calendarSlot, calendarWeek, fetchMergedSchedule, sharedSchedule} from '../src/lib/researchSchedule.ts';

const zone = 'Asia/Shanghai';
const days = calendarWeek('2026-12-15',1);
test('schedule follows calendar week preferences across years',()=>{
  assert.deepEqual([days[0],days[6]],['2026-12-14','2026-12-20']);
  assert.deepEqual(calendarWeek('2027-01-01',0).slice(4),['2026-12-31','2027-01-01','2027-01-02']);
});

test('a tap, a reversed drag and an all-day booking use exclusive local end times',()=>{
  const slot = calendarSlot(days[1],47,47,zone);
  assert.equal(slot.start,'2026-12-15T15:30:00.000Z');
  assert.equal(slot.end,'2026-12-15T16:00:00.000Z');
  assert.deepEqual(calendarSlot(days[1],24,22,zone),calendarSlot(days[1],22,24,zone));
  const whole = calendarSlot('2026-03-08',0,0,'America/New_York',true);
  assert.equal(Date.parse(whole.end)-Date.parse(whole.start),23*3600*1000);
  assert.throws(()=>calendarSlot('2026-03-08',4,4,'America/New_York'),RangeError);
});

test('columns clip at midnight, keep date-only events floating and separate overlapping appointments',()=>{
  const timed=(a:number,b:number)=>calendarSlot(days[1],a,b,zone);
  const calendar=calendarColumns([
    timed(20,23),timed(22,25),timed(26,27),
    {...timed(0,0),start:'2026-12-14T15:00:00Z'},
    {start:days[0],end:days[2],all_day:true},
  ],days,zone);
  assert.deepEqual(calendar.map(c=>c.allDay.length),[1,1,0,0,0,0,0]);
  assert.deepEqual(calendar[0].timed.map(c=>[c.start,c.end]),[[1380,1440]]);
  assert.deepEqual(calendar[1].timed.map(c=>[c.start,c.end,c.lane,c.lanes]),[
    [0,30,0,1],[600,720,0,2],[660,780,1,2],[780,840,0,1],
  ]);
  assert.equal(calendar[2].timed.length,0);
});

test('team display and filtered agenda both discard private details and mark partial coverage',()=>{
  const row={...calendarSlot(days[0],20,20,zone),title:'Research',color:'#125588',location:'Lab',description:'Notes',calendar_subject:'hidden'};
  for(const filtered of [true,false]){
    const entries=[{...row,visibility:'busy',locked:true},{...row,visibility:'details',locked:false}];
    const {events,known}=sharedSchedule({events:entries,coverage:'partial',availability:'unknown'},filtered);
    assert.equal(known,false);
    assert.equal(events[0].title,'');
    assert.equal(events[0].location,'');
    assert.ok(!('color' in events[0]));
    assert.equal(events[0].description,undefined);
    assert.equal(events[1].title,'Research');
    assert.ok(!('calendar_subject' in events[1]));
    assert.throws(()=>sharedSchedule({events:[row]},filtered));
    assert.throws(()=>sharedSchedule({events:[{...entries[0],end:'invalid'}]},filtered));
  }
  assert.equal(sharedSchedule({events:[],coverage:'partial',availability:'known'},false).known,false);
});

test('refuse mixed or untrusted display providers before sending calendar tokens',async()=>{
  const display={member_id:1,id:'demo',token:'demo',url:'https://chronelle.jyonn.space/oauth/embed/coapp_test_application_123456/'};
  const invalid={...display,url:display.url.replace('chronelle.jyonn.space','example.org')};
  for(const values of [[invalid],[display,invalid],[]]){
    await assert.rejects(fetchMergedSchedule(values,'','',new AbortController().signal), /Invalid calendar provider/);
  }
});
