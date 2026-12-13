export type CardGame = 'landlord' | 'classic' | 'firefight';

export function playingCardRank(id: number) {
  const face = id % 54;
  return face < 52 ? Math.floor(face / 4) : face - 39;
}

type Pattern = {kind: string; high: number; size: number; stars: number; special: number};

function shape(ranks: number[], game: CardGame): Pattern | undefined {
  if (!ranks.length) return;
  const counts = Array(15).fill(0) as number[];
  ranks.forEach(rank => counts[rank]++);
  const used = counts.map((count, rank) => count ? rank : -1).filter(rank => rank >= 0);
  const high = used[used.length - 1];
  const size = ranks.length;
  const pattern = (kind: string, top = high, stars = 0, special = 0) => ({kind, high: top, size, stars, special});
  if (game === 'landlord' && size === 2 && counts[13] === 1 && counts[14] === 1) return pattern('rocket', high, 10);
  if (used.length === 1) {
    if (size <= 3) return pattern(['single','pair','triple'][size - 1]);
    if (high < 13 && size <= (game === 'landlord' ? 4 : 8)) return pattern('bomb', high, size);
  }
  const run = high < 12 && high - used[0] + 1 === used.length;
  const copies = counts[high];
  if (run && used.every(rank => counts[rank] === copies)) {
    if (copies === 1 && used.length >= 5) return pattern('straight');
    if (copies === 2 && used.length >= 3) return pattern('pairs');
    if (copies === 3 && used.length >= (game === 'landlord' ? 2 : 3)) return pattern('plane');
    if (game === 'firefight' && copies >= 4 && copies <= 8 && used.length >= 3 && used.length <= 6) {
      return pattern('chain', high, copies + used.length);
    }
  }
  if (game !== 'landlord') return;
  const wings = (first: number, last: number, count: number, unit: number) => {
    const extra = used.filter(rank => rank < first || rank > last).map(rank => counts[rank]);
    return unit === 2 ? extra.length === count && extra.every(value => value === 2)
      : extra.every(value => value <= 2) && extra.reduce((sum, value) => sum + value, 0) === count;
  };
  for (const rank of used) {
    if (counts[rank] === 3 && size === 4 && wings(rank,rank,1,1)) return pattern('triple_single',rank);
    if (counts[rank] === 3 && size === 5 && wings(rank,rank,1,2)) return pattern('triple_pair',rank);
    if (counts[rank] === 4 && size === 6 && wings(rank,rank,2,1)) return pattern('four_singles',rank);
    if (counts[rank] === 4 && size === 8 && wings(rank,rank,2,2)) return pattern('four_pairs',rank);
  }
  for (const unit of [1,2]) {
    const length = size / (3 + unit);
    if (length < 2 || !Number.isInteger(length)) continue;
    for (let end = 11; end >= length - 1; end--) {
      const start = end - length + 1;
      if (counts.slice(start, end + 1).every(count => count === 3) && wings(start,end,length,unit)) {
        return pattern(unit === 1 ? 'plane_singles' : 'plane_pairs',end);
      }
    }
  }
}

function strength(left: Pattern, right: Pattern) {
  return left.stars - right.stars || left.special - right.special || right.size - left.size || left.high - right.high;
}

export function classifyCardPlay(cards: number[], game: CardGame) {
  const ranks = cards.map(playingCardRank);
  if (game !== 'landlord' && ranks.every(rank => rank >= 13)) {
    if (ranks.length === 4) return {kind:'royal', high:14, size:4, stars:game === 'firefight' ? 7 : 9, special:1};
    if (ranks.length === 3 && game === 'firefight') return {kind:'three_jokers', high:14, size:3, stars:6, special:-1};
  }
  const wild = game === 'firefight' ? ranks.filter(rank => rank === 14).length : 0;
  if (!wild || ranks.length < 2) return shape(ranks,game);
  const fixed = ranks.filter(rank => rank !== 14);
  let best: Pattern | undefined;
  for (let first = 0; first <= 14; first++) {
    for (let second = first; second <= (wild === 1 ? first : 14); second++) {
      const next = shape(wild === 1 ? [...fixed,first] : [...fixed,first,second],game);
      if (next && (!best || strength(next,best) > 0)) best = next;
    }
  }
  return best;
}

export function isLegalPlay(cards: number[], last: number[], game: CardGame) {
  if (!cards.length || cards.length !== new Set(cards).size) return false;
  const candidate = classifyCardPlay(cards,game);
  const previous = classifyCardPlay(last,game);
  if (!candidate) return false;
  if (!previous) return true;
  if (candidate.stars || previous.stars) return strength(candidate,previous) > 0;
  return candidate.kind === previous.kind && candidate.size === previous.size && candidate.high > previous.high;
}

// Keep the server's strategic suggestion first, then offer natural alternatives.
// Enumerate ranks, not physical card subsets (up to 27 cards in Shuangkou).
const rankKey = (ids: number[]) => ids.map(playingCardRank).sort((a,b) => a-b).join(',');

function cardHints(hand: number[], last: number[], game: CardGame, suggested: number[]) {
  if (!suggested.length) return [];
  const groups = Array.from({length:15}, () => [] as number[]);
  for (const card of hand) groups[playingCardRank(card)].push(card);
  const seen = new Set<string>();
  const choices: number[][] = [];
  const add = (ids: number[]) => {
    const id = rankKey(ids);
    if (!seen.has(id) && isLegalPlay(ids,last,game)) {
      seen.add(id);
      choices.push(ids);
    }
  };
  add(suggested);
  const prior = classifyCardPlay(last, game);
  const same = (kind: string) => !prior || prior.kind === kind;
  for (const [index,kind] of ['single','pair','triple'].entries()) {
    if (!same(kind)) continue;
    const size = index + 1;
    for (const group of groups) if (group.length >= size && group.length < 4) add(group.slice(0,size));
  }
  for (const [index,kind] of ['straight','pairs','plane'].entries()) {
    if (!same(kind)) continue;
    const copies = index + 1;
    const min = [5,3,game === 'landlord' ? 2 : 3][index];
    for (let start = 0; start <= 12-min; start++) {
      const run: number[] = [];
      for (let i = start; i < 12 && groups[i].length >= copies; i++) {
        run.push(...groups[i].slice(0,copies));
        if (run.length >= min*copies && (!prior || prior.size === run.length)) add([...run]);
      }
    }
  }
  if (game === 'landlord') {
    for (const group of groups) if (group.length === 3) {
      for (const other of groups) if (other !== group && other.length && other.length < 3) {
        if (same('triple_single')) add([...group,other[0]]);
        if (same('triple_pair') && other.length === 2) add([...group,...other]);
      }
    }
  }
  for (const group of groups) if (group.length >= 4) add(group);
  const jokers = [...groups[13],...groups[14]];
  if (jokers.length >= 2) add(jokers);
  return choices;
}

export function nextCardHint(hand: number[], last: number[], game: CardGame, suggested: number[], selected: number[]) {
  if (!selected.length && isLegalPlay(suggested,last,game)) return suggested;
  const choices = cardHints(hand,last,game,suggested);
  const wanted = rankKey(selected);
  const current = choices.findIndex(ids => rankKey(ids) === wanted);
  return choices.length ? choices[(current + 1) % choices.length] : [];
}

export function leadOptions(hand: number[], game: CardGame, suggested: number[]) {
  const types = new Map<string,number[]>();
  for (const ids of cardHints(hand,[],game,suggested)) {
    const kind = classifyCardPlay(ids,game)!.kind;
    if ((types.get(kind)?.length ?? 0) < ids.length) types.set(kind,ids);
  }
  // Leave high-value bombs to explicit selection unless the server recommends one.
  const first = classifyCardPlay(suggested,game)?.kind;
  return [...types].filter(([kind,ids]) => kind === first || !classifyCardPlay(ids,game)?.stars)
    .sort(([a,x],[b,y]) => a === first ? -1 : b === first ? 1 : y.length - x.length)
    .slice(0,3);
}
