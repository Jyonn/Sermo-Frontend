import type {HoldemSettlement} from './tabletop';

type Hand = HoldemSettlement['showdown'][number];
const rank = (card:number) => (Math.floor(card / 4) + 1) % 13 + 2;

// Match Activity/holdem.py rank_five, including kickers and ace-low straights.
function scoreFive(cards:number[]) {
  const counts = new Map<number,number>();
  for (const value of cards.map(rank)) counts.set(value,(counts.get(value) ?? 0) + 1);
  const ordered = [...counts.keys()].sort((a,b) => counts.get(b)! - counts.get(a)! || b - a);
  const groups = ordered.map(value => counts.get(value)!);
  const flush = cards.every(id => id % 4 === cards[0] % 4);
  if (ordered.length === 5) {
    const wheel = ordered[0] === 14 && ordered[1] === 5;
    if (wheel || ordered[0] - ordered[4] === 4) return [flush ? 8 : 4, wheel ? 5 : ordered[0]];
    return [flush ? 5 : 0,...ordered];
  }
  const level = groups[0] === 4 ? 7 : groups[0] === 3 ? (groups[1] === 2 ? 6 : 3)
    : groups[1] === 2 ? 2 : 1;
  return [level,...ordered];
}

function beats(a:number[],b:number[]) {
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] > b[i];
  return false;
}

export function bestVisibleHand(hand:number[],community:number[]) {
  if (hand.length !== 2) return null;
  if (!community.length) return {level:rank(hand[0]) === rank(hand[1]) ? 1 : 0, cards:hand};
  if (community.length < 3 || community.length > 5) return null;
  // At most 21 combinations. Use the server's board-first order to break exact ties.
  const available = [...community,...hand];
  const chosen:number[] = [];
  let best:number[] = [];
  function visit(start:number) {
    if (chosen.length === 5) {
      const key = [...scoreFive(chosen),...chosen];
      if (!best.length || beats(key,best)) best = key;
      return;
    }
    for (let i = start; i <= available.length - (5 - chosen.length); i++) {
      chosen.push(available[i]);
      visit(i + 1);
      chosen.pop();
    }
  }
  visit(0);
  return {level:best[0], cards:best.slice(-5)};
}

// Preserve the server's exact five. Group matching ranks before kickers.
export function orderedFive({five, level}: Hand) {
  const counts = new Map<number,number>();
  for (const card of five) counts.set(rank(card), (counts.get(rank(card)) ?? 0) + 1);
  const lowAce = (level === 4 || level === 8) && counts.has(5) && counts.has(14);
  const value = (card:number) => lowAce && rank(card) === 14 ? 1 : rank(card);
  return [...five].sort((a,b) => counts.get(rank(b))! - counts.get(rank(a))! || value(b) - value(a));
}

export function showdownRows(record:Pick<HoldemSettlement, 'showdown'|'pots'>) {
  return record.showdown.map(hand => ({
    ...hand,
    five:orderedFive(hand),
    wins:record.pots.flatMap((p,i) => p.awards.some(a => a.seat === hand.seat) ? [i] : []),
  })).sort((a,b) => (a.wins[0] ?? Infinity) - (b.wins[0] ?? Infinity) || b.level - a.level);
}
