import assert from 'node:assert/strict';
import test from 'node:test';
import {orderedFive,showdownRows} from '../src/lib/holdemShowdown.ts';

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
