import type { RecordShopDecoration } from "../types";

const referenceArtists = ["jj", "jay", "leehom", "david"] as const;
export type RecordShopReferenceArtist = typeof referenceArtists[number];

export function isRecordShopReferenceArtist(artist: RecordShopDecoration["artist"] | undefined): artist is RecordShopReferenceArtist {
  return referenceArtists.some(value => value === artist);
}
