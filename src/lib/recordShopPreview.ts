import type { RecordShopAlbum, RecordShopDecoration } from "../types";
import { appearanceAsset } from "./appearanceAsset";
import type { RecordShopReferenceArtist } from "./recordShopReferenceTheme";

export function recordShopFeltPortrait(artist: RecordShopReferenceArtist) {
  const file = artist === "jj" ? "jj-held-doll" : `${artist}-felt-doll`;
  return appearanceAsset(`/assets/activity/record-shop/felt/${file}.webp`);
}

export const recordShopArtists = ["jay", "leehom", "david", "jj", "jolin", "stefanie", "elva", "fish"] as const;

export const recordShopFeltPreviewAlbums: Record<RecordShopReferenceArtist, RecordShopAlbum> = {
  jay: {
    id: "jay-fantasy", name: "范特西", title: "简单爱", tier: "gold",
    cover: "https://api.sermo.jyonn.space/resources/assets/242/display/b4eb6ca55430f2339caf844441d669e894f0ad783e4bb2653f50e8cb7432906a",
    clip: "https://api.sermo.jyonn.space/resources/assets/464/display/4a41c5e0f7fb1a3a0dcc0e89b10adb5e4ec5cead4317ffb9901ec333b8d02099",
  },
  leehom: {
    id: "leehom-only", name: "唯一", title: "唯一", tier: "gold",
    cover: "https://api.sermo.jyonn.space/resources/assets/303/display/83f1daf821b9bd58684cbc6e18572d6050827748b77e134245a54828f1100b36",
    clip: "https://api.sermo.jyonn.space/resources/assets/510/display/b7d66823ad33f3c311be7c7cb1ef636b77039116af01061914aa493627c18d4a",
  },
  david: {
    id: "david-dt", name: "陶喆同名专辑", title: "爱，很简单", tier: "gold",
    cover: "https://api.sermo.jyonn.space/resources/assets/354/display/794c7f46fc350395db2d8bfae10995efd5cd7b036bfacdfdceea6ebbbac19180",
    clip: "https://api.sermo.jyonn.space/resources/assets/490/display/6932d9cc2a3a08f9f65456d9be6505e4cc6652b3fba0a86ba50e1f83a2c73762",
  },
  jj: {
    id: "jj-second-heaven", name: "第二天堂", title: "江南", tier: "gold",
    cover: "https://api.sermo.jyonn.space/resources/assets/391/display/311b156d0687f98235239efb505ab837c1298ca4b5f5eb49e8dc533a32df4aed",
    clip: "https://api.sermo.jyonn.space/resources/assets/439/display/5a23ce88907d5132cdeb1a95b84f81c21b71297f53347ee764e25f665db3505c",
  },
};

export const recordShopPreviews: Record<RecordShopDecoration["artist"], RecordShopDecoration> = {
  jay: {
    artist: "jay",
    portrait: recordShopFeltPortrait("jay"),
  },
  leehom: {
    artist: "leehom",
    portrait: recordShopFeltPortrait("leehom"),
  },
  david: {
    artist: "david",
    portrait: recordShopFeltPortrait("david"),
  },
  jj: {
    artist: "jj",
    portrait: appearanceAsset("/assets/activity/record-shop/felt/jj-poster.webp"),
  },
  jolin: {
    artist: "jolin",
    portrait: appearanceAsset("/assets/activity/record-shop/preview-jolin-portrait.webp"),
    album: {
      id: "jolin-1446276817",
      name: "Ugly Beauty",
      title: "怪美的",
      tier: "gold",
      cover: appearanceAsset("/assets/activity/record-shop/preview-jolin-album.webp"),
      clip: "https://api.sermo.jyonn.space/resources/assets/537/display/6326f88edf5d54cf3a4e1068200144318671a163ff8d1902d8d2c8f4553d68f4",
    },
  },
  stefanie: {
    artist: "stefanie",
    portrait: appearanceAsset("/assets/activity/record-shop/preview-stefanie-portrait.webp"),
    album: {
      id: "stefanie-990152978",
      name: "孙燕姿",
      title: "天黑黑",
      tier: "gold",
      cover: appearanceAsset("/assets/activity/record-shop/preview-stefanie-album.webp"),
      clip: "https://api.sermo.jyonn.space/resources/assets/596/display/e031a5cbfe442174057976477e1bed457cf4070b86a70ad621dd83f5ef146826",
    },
  },
  elva: {
    artist: "elva",
    portrait: appearanceAsset("/assets/activity/record-shop/preview-elva-portrait.webp"),
    album: {
      id: "elva-905208168",
      name: "萧亚轩",
      title: "最熟悉的陌生人",
      tier: "gold",
      cover: appearanceAsset("/assets/activity/record-shop/preview-elva-album.webp"),
      clip: "https://api.sermo.jyonn.space/resources/assets/635/display/c79894698447175bfc69ae75e34bea352c26a8649ff11879017119c2a54890a7",
    },
  },
  fish: {
    artist: "fish",
    portrait: appearanceAsset("/assets/activity/record-shop/preview-fish-portrait.webp"),
    album: {
      id: "fish-1692291088",
      name: "勇气",
      title: "勇气",
      tier: "gold",
      cover: appearanceAsset("/assets/activity/record-shop/preview-fish-album.webp"),
      clip: "https://api.sermo.jyonn.space/resources/assets/672/display/fad5a7d8011703ac1c1af1f84cbed0c8074a9f8715ffac7f59e6dcf81a1774cd",
    },
  },
};
