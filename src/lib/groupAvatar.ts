export interface GroupAvatarMember {
  name: string;
  uri?: string | null;
  cacheKey?: string | null;
}

// Bubble centers and radii in the studio's 100 × 100 square, front to back.
const bubbles = {
  1: [[45, 45, 42]],
  2: [[32, 67, 31], [68, 33, 30]],
  3: [[30, 52, 29], [71, 27, 26], [72, 74, 24]],
  4: [[30, 68, 29], [71, 30, 27], [23, 22, 21], [78, 79, 20]],
} as const;

export function groupPortraits(members?: GroupAvatarMember[] | null) {
  return members?.filter(member => member?.name?.trim()).slice(0, 4) ?? [];
}

export function groupBubbleLayout(count: number) {
  if (count < 1) return [];
  const spots = bubbles[count === 1 ? 1 : count === 2 ? 2 : count === 3 ? 3 : 4];
  return spots.map(([x, y, r], index) => ({
    left: `${x - r}%`,
    top: `${y - r}%`,
    width: `${2 * r}%`,
    zIndex: spots.length - index,
  }));
}
