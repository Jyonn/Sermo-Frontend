import assert from 'node:assert/strict';
import test from 'node:test';
import {bestVisibleHand,orderedFive,showdownRows} from '../src/lib/holdemShowdown.ts';

test('only evaluates dealt cards and updates a pair through the river', () => {
  assert.equal(bestVisibleHand([], [0,4,8,12,16]),null);
  assert.equal(bestVisibleHand([44,48],[])?.level,0);
  const hole = [44,45];
  assert.equal(bestVisibleHand(hole,[])?.level,1);
  assert.equal(bestVisibleHand(hole,[46,20,5])?.level,3);
  assert.equal(bestVisibleHand(hole,[46,20,5,21])?.level,6);
  assert.deepEqual(bestVisibleHand(hole,[46,20,5,21,47]),{level:7,cards:[46,21,47,44,45]});
});

test('picks the highest straight, a board-only straight flush and the stronger of two trips', () => {
  assert.deepEqual(bestVisibleHand([44,49],[0,4,8,13,30]),{level:4,cards:[0,4,8,13,49]});
  assert.deepEqual(bestVisibleHand([1,2],[44,48,0,4,8]),{level:8,cards:[44,48,0,4,8]});
  assert.deepEqual(bestVisibleHand([44,45],[4,5,6,46,20]),{level:6,cards:[5,6,46,44,45]});
});

const hand = (seat:number,level:number,five:number[]) => ({seat,level,five,cards:five.slice(0,2)});

test('shows full houses, two pairs and a wheel in poker order without changing server cards', () => {
  const full = hand(0,6,[44,48,49,45,50]);
  assert.deepEqual(orderedFive(full),[48,49,50,44,45]);
  assert.deepEqual(full.five,[44,48,49,45,50]);
  assert.deepEqual(orderedFive(hand(1,2,[44,48,1,0,49])),[1,0,48,49,44]);
  for (const level of [4,8]) assert.deepEqual(orderedFive(hand(0,level,[44,48,0,4,8])),[8,4,0,48,44]);
  assert.deepEqual(orderedFive(hand(1,5,[44,48,0,16,8])),[44,16,8,0,48]);
});

test('includes all showdown seats once and credits both tied and side-pot winners', () => {
  const showdown = [0,1,2,3].map(seat => hand(seat,1,[44,45,3,20,9]));
  const pot = (...seats:number[]) => ({amount:30,eligible:seats,awards:seats.map(seat=>({seat,amount:30/seats.length}))});
  const rows = showdownRows({showdown,pots:[pot(2,3),pot(1),pot(1)]});
  assert.deepEqual(rows.map(r=>[r.seat,r.wins]),[[2,[0]],[3,[0]],[1,[1,2]],[0,[]]]);
  assert.deepEqual(showdownRows({showdown:[],pots:[pot(0)]}),[]);
});
