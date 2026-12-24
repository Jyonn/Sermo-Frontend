import test from 'node:test';
import assert from 'node:assert/strict';
import {deal, holdemHands, relayExamples, replyExamples, exactPositions, farmerScores, mahjongExampleScores,
  partnerPoints, redWaitingHand, waitingHand} from '../src/lib/tableRuleExamples.ts';
import {isLegalPlay} from '../src/lib/cardPatterns.ts';
import {mahjongWaits} from '../src/lib/mahjongWaits.ts';

test('practice hands use the same legal plays as the table, including the Firefight wildcard', () => {
  for (const mode of ['landlord','classic','firefight'] as const) {
    const {lead,replies} = replyExamples[mode === 'landlord' ? 'landlord' : 'shuangkou'];
    const answers = replies.map(cards => isLegalPlay([...cards],[...lead],mode));
    assert.deepEqual(answers,[true,mode !== 'landlord',mode !== 'classic']);
  }
});

test('the landlord example balances independent doubles, spring and both variants of partner scoring', () => {
  assert.deepEqual(farmerScores(false,true,false),[6,-4,-2]);
  assert.deepEqual(farmerScores(true,true,true),[24,-16,-8]);
  assert.deepEqual(partnerPoints.classic,[3,2,1]);
  assert.deepEqual(partnerPoints.firefight,[4,2,0]);
});

test('the 13-tile example waits for either end of bamboo 4–5', () => {
  const {sets,run,options} = waitingHand;
  assert.deepEqual(mahjongWaits([...sets.flat(),...run],0,[]).get(-1),[20,23]);
  for (const tile of options) assert.equal(new Set([...sets.flat(),...run,tile]).size,14);
  assert.deepEqual(options.map(tile => [...run,tile].sort((a,b)=>a-b).map(id => Math.floor((id-72)/4)+1)),
    [[3,4,5],[4,5,5],[4,5,6]]);
});

test('Red Dragon practice uses only suited tiles and a wild, with two bird hits', () => {
  const {sets,run,options} = redWaitingHand;
  assert.deepEqual(mahjongWaits([...sets.flat(),...run],0,[]).get(-1),[20,23]);
  assert.deepEqual([...sets.flat(),...run,...options].filter(id => id >= 108),[124]);
  assert.deepEqual(mahjongExampleScores(true,false,false),[9,-3,-3,-3]);
  assert.deepEqual(mahjongExampleScores(true,true,true),[18,-18,0,0]);
  assert.deepEqual(mahjongExampleScores(false,true,false),[3,-1,-1,-1]);
});

test('number practice counts exact positions, including a leading zero and repeated digits', () => {
  assert.deepEqual(exactPositions('0527'),[true,false,true,false]);
  assert.deepEqual(exactPositions('0000'),[true,false,false,false]);
  assert.equal(exactPositions('3210').filter(Boolean).length,0);
  assert.equal(exactPositions('0123').filter(Boolean).length,4);
});

test('the Hold’em deal shows only dealt cards, from high card to a straight to a straight flush', () => {
  const deck = [...deal.hole, ...deal.community];
  assert.equal(new Set(deck).size,7);
  assert.deepEqual(deal.revealed,[0,3,4,5]);
  for (const [i,five] of deal.best.entries()) {
    assert.equal(new Set(five).size,i ? 5 : 0);
    for (const id of five) assert.ok(deck.slice(0,2+deal.revealed[i]).includes(id));
  }
  assert.deepEqual(deal.best[3],holdemHands[8][1]);
  assert.equal(deal.best[2].at(-1),30);
});

test('each displayed straight has five different consecutive ranks', () => {
  for (const [,cards] of [holdemHands[4],holdemHands[8]]) {
    const ranks = cards.map(id => Math.floor(id/4));
    assert.deepEqual(ranks,ranks.map((_,i) => ranks[0]-i));
  }
});

test('only buttons with a legal route illuminate a track in the lesson', () => {
  const {single,relay} = relayExamples;
  assert.deepEqual(single.choices.find(c => c.card === 84)?.lanes,[]);
  assert.deepEqual(relay.choices.find(c => c.hint === 'guide.bridge')?.lanes,[0,1]);
  for (const {tracks,choices} of [single,relay]) {
    assert.equal(new Set(choices.map(c => c.card)).size, choices.length);
    for (const {lanes} of choices) for (const lane of lanes) assert.ok(lane < tracks.length);
  }
});
