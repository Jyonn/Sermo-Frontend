import test from 'node:test';
import assert from 'node:assert/strict';
import {discussionWindow,recentReports,reportStatistics,filterDiscussion,matchesResearchDiscussion,researchDiscussionDay,submittedReportRewards} from '../src/lib/researchDiscussion.ts';
import type {ResearchProject} from '../src/lib/research.ts';

test('member and day filters intersect, including the Shanghai date boundary',()=>{
 const entry={id:'reply',user_id:7,body:'Reply',created_at:'2026-11-04T17:00:00Z'};
 assert.equal(researchDiscussionDay(entry.created_at),'2026-11-05');
 assert.equal(matchesResearchDiscussion(entry,'2026-11-05',7),true);
 assert.equal(matchesResearchDiscussion(entry,'2026-11-04',7),false);
 assert.equal(matchesResearchDiscussion(entry,'2026-11-05',8),false);
 assert.equal(matchesResearchDiscussion(entry,'all',7),true);
 assert.equal(matchesResearchDiscussion(entry,'2026-11-05',null),true);
});
test('report toast excludes concurrent manual grants and earlier report awards',()=>{
 const previous={tasks:[{id:'task',progress:[{id:'old'}]}]} as ResearchProject;
 const next={tasks:[{id:'task',progress:[{id:'new',user_id:7,report_kind:'daily'},{id:'old'}]}],workflow:{ledger:[{id:'automatic',source_id:'new',origin:'report',user_id:7,amount:2},{id:'manual',source_id:'new',origin:'manual',user_id:7,amount:9},{id:'older',source_id:'old',origin:'report',user_id:7,amount:3}]}} as ResearchProject;
 assert.deepEqual(submittedReportRewards(previous,next,7,'task').awards.map(item=>item.id),['automatic']);
 next.workflow!.ledger=[];
 assert.deepEqual(submittedReportRewards(previous,next,7,'task').awards,[]);
});

test("discussion search finds relevant nested replies, current requests and report bodies",()=>{
  const entry={id:"answer",body:"Design: Cohort 2",created_at:"2026-12-03",user_id:3,reply_to:"root",response_to:7};
  assert.ok(filterDiscussion(entry,"awaiting",7," cohort DESIGN "));
  assert.ok(!filterDiscussion(entry,"awaiting",3,""));
  assert.ok(!filterDiscussion({...entry,resolved_at:entry.created_at},"awaiting",7,""));
  assert.ok(!filterDiscussion(entry,"reports",7,""));
  assert.ok(filterDiscussion({...entry,report_kind:"daily"},"reports",7,"coho"));
  assert.ok(!filterDiscussion(entry,"all",7,"cohort 4"));
});

test('focus a distant reply, request adjacent rows and include both ends of the thread list',()=>{
 assert.deepEqual(discussionWindow(500,387),{start:384,end:408});
 assert.deepEqual(discussionWindow(500,387,24,24),{start:360,end:432});
 assert.deepEqual(discussionWindow(500,499),{start:476,end:500});
 assert.deepEqual(discussionWindow(2,-1),{start:0,end:2});
 assert.deepEqual(discussionWindow(0,0),{start:0,end:0});
});
test('count period, pending requests and recorded hours without conflating weekly and daily reports',()=>{
 const a={id:'a',body:'A',user_id:7,created_at:'2026-12-01T05:00:00Z',report_kind:'daily' as const,period_start:'2026-12-01',thinking_slots:7,ai_slots:2,response_to:10};
 const rows=recentReports([a,{...a,id:'b',user_id:9,resolved_at:a.created_at},{...a,id:'c',report_kind:'weekly',resolved_at:a.created_at},{...a,id:'note',report_kind:undefined}]);
 assert.equal(rows.length,3);
 assert.deepEqual(reportStatistics(rows),{periods:2,pending:1,thinking:7,ai:2});
 assert.ok(filterDiscussion(a,'myQuestions',7,''));
 assert.ok(!filterDiscussion(a,'myQuestions',9,''));
 assert.ok(!filterDiscussion({...a,resolved_at:a.created_at},'myQuestions',7,''));
});
