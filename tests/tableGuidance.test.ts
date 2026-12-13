import assert from 'node:assert/strict';
import test from 'node:test';
import {classifyCardPlay, isLegalPlay, leadOptions, nextCardHint} from '../src/lib/cardPatterns.ts';
import {mahjongWaits} from '../src/lib/mahjongWaits.ts';

test('the first hint comes from the server, then cycles by rank, not suit', () => {
  const hand = [0,1,8,9,10,12,13,14,20,21,22,23,52,53];
  const last = [4,5];
  const next = (selected: number[]) => nextCardHint(hand,last,'landlord',[9,8],selected);
  assert.deepEqual(next([]),[9,8]);
  assert.deepEqual(next([8,10]),[12,13]);
  assert.deepEqual(next([13,12]),[20,21,22,23]);
  assert.deepEqual(next([20,21,22,23]),[52,53]);
  assert.deepEqual(next([53,52]),[9,8]);
  assert.deepEqual(nextCardHint(hand,last,'landlord',[],[]),[]);
});

test('validates exact-length runs, same-rank duplicates in two decks and firefight wilds', () => {
  const hand = [4,8,12,16,20,24,28];
  const last = [0,4,8,12,16];
  const first = hand.slice(0,5);
  assert.deepEqual(nextCardHint(hand,last,'classic',first,first),hand.slice(1,6));
  assert.deepEqual(nextCardHint([4,58,8,62],[0,54],'classic',[4,58],[4,58]),[8,62]);
  const wild = [4,53];
  assert.deepEqual(nextCardHint([4,53,12,13],[0,1],'firefight',wild,[]),wild);
  assert.deepEqual(nextCardHint([4,53,12,13],[0,1],'firefight',wild,wild),[12,13]);
});

test('quick leads preserve the recommendation and only preselect distinct legal types', () => {
  const hand = [0,4,5,6,8,9,12,13,16,20,21,22,23];
  const options = leadOptions(hand,'landlord',[0]);
  assert.deepEqual(options[0],['single',[0]]);
  assert.equal(options.length,3);
  assert.equal(new Set(options.map(([type]) => type)).size,3);
  for (const [kind,ids] of options) {
    assert.equal(classifyCardPlay(ids,'landlord')?.kind,kind);
    assert.ok(isLegalPlay(ids,[],'landlord'));
    assert.ok(ids.every(id => hand.includes(id)));
    assert.notEqual(kind,'bomb');
  }
});

function tiles(faces: number[]) {
  return faces.map((face,i) => face*4 + faces.slice(0,i).filter(f => f===face).length);
}

test('mahjong waits distinguish discard faces, exposed sets and exhausted tiles', () => {
  const hand = tiles([0,1,2,9,10,11,18,19,20,31,31,31,32]);
  assert.deepEqual(mahjongWaits(hand,0,[]).get(-1),[32]);
  assert.deepEqual(mahjongWaits(hand.slice(3),1,[null,null,null,null]).get(-1),[32]);
  assert.deepEqual(mahjongWaits([...hand,33*4],0,[]).get(33),[32]);
  assert.equal(mahjongWaits(hand,0,[129,130,131]).size,0);
  assert.equal(mahjongWaits(hand,1,[]).size,0);
  assert.equal(mahjongWaits(tiles([7,8,9,31]),3,[]).size,0);
});

test('seven pairs and all thirteen orphans match server rules without unrelated waits', () => {
  assert.deepEqual(mahjongWaits(tiles([0,0,4,4,9,9,13,13,18,18,24,24,31]),0,[]).get(-1),[31]);
  const orphans = [0,8,9,17,18,26,27,28,29,30,31,32,33];
  assert.deepEqual(mahjongWaits(tiles(orphans),0,[]).get(-1),orphans);
  assert.deepEqual(mahjongWaits(tiles([0,...orphans.slice(0,12)]),0,[]).get(-1),[33]);
});
