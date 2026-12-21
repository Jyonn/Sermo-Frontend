import type {HoldemSettlement} from './tabletop';

type Hand = HoldemSettlement['showdown'][number];

// Preserve the server's exact five. Group matching ranks before kickers.
export function orderedFive({five, level}: Hand) {
  const rank = (card:number) => (Math.floor(card / 4) + 1) % 13 + 2;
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
