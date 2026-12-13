// Match the server's 136-tile rules. A face has four physical copies.
// Never infer the wall or inspect other players' concealed hands.
function sets(counts: number[]): boolean {
  const first = counts.findIndex(Boolean);
  if (first < 0) return true;
  if (counts[first] >= 3) {
    counts[first] -= 3;
    const ok = sets(counts);
    counts[first] += 3;
    if (ok) return true;
  }
  if (first >= 27 || first % 9 > 6 || !counts[first+1] || !counts[first+2]) return false;
  for (let i = first; i <= first+2; i++) counts[i]--;
  const ok = sets(counts);
  for (let i = first; i <= first+2; i++) counts[i]++;
  return ok;
}

function complete(counts: number[], closed: boolean) {
  if (closed && (counts.every(n => !(n % 2)) ||
    (counts.filter(Boolean).length === 13 && [0,8,9,17,18,26,27,28,29,30,31,32,33].every(i => counts[i])))) return true;
  return counts.some((count,i) => {
    if (count < 2) return false;
    counts[i] -= 2;
    const ok = sets(counts);
    counts[i] += 2;
    return ok;
  });
}

// A key of -1 is an existing wait between turns. Otherwise keys are discard faces.
export function mahjongWaits(hand: number[], exposed: number, visible: Array<number | null>) {
  const waits = new Map<number, number[]>();
  const full = 14 - 3 * exposed;
  if (hand.length !== full && hand.length !== full - 1) return waits;
  const counts = Array<number>(34).fill(0);
  for (const tile of hand) counts[Math.floor(tile / 4)]++;
  const known = counts.slice();
  for (const tile of visible) if (tile !== null) known[Math.floor(tile / 4)]++;
  const discards = hand.length === full ? counts.flatMap((n,i) => n ? [i] : []) : [-1];
  for (const discard of discards) {
    if (discard >= 0) counts[discard]--;
    const winning: number[] = [];
    for (let i = 0; i < 34; i++) {
      if (known[i] >= 4) continue;
      counts[i]++;
      if (complete(counts,exposed === 0)) winning.push(i);
      counts[i]--;
    }
    if (winning.length) waits.set(discard,winning);
    if (discard >= 0) counts[discard]++;
  }
  return waits;
}
