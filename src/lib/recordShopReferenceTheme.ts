import type { RecordShopDecoration } from "../types";
import { appearanceAsset } from "./appearanceAsset";

const referenceArtists = ["jj", "jay", "leehom", "david"] as const;
export type RecordShopReferenceArtist = typeof referenceArtists[number];

export function isRecordShopReferenceArtist(artist: RecordShopDecoration["artist"] | undefined): artist is RecordShopReferenceArtist {
  return referenceArtists.some(value => value === artist);
}

export function recordShopFeltPortrait(artist: RecordShopReferenceArtist) {
  const file = artist === "jj" ? "jj-held-doll" : `${artist}-felt-doll`;
  return appearanceAsset(`/assets/activity/record-shop/felt/${file}.webp`);
}
