import { EXPLORER_ART } from "./explorer.ts";
import {activityAsset} from './activityAsset.ts';
import {activityThemeForKey} from './activityTheme.ts';
import {LANDLORD_TITLE} from './landlord.ts';
import {isFourPlayerGame} from './tabletop.ts';

export interface ActivityPresentation {
  palette?: "sage" | "rose" | "ocean" | "gold";
  artwork_url?: string;
  title_art_url?: string;
  artwork_layout?: "image" | "keychain-sheet";
}

export function safeActivityImage(value: unknown): string | undefined {
  if (typeof value !== "string" || value.length > 1000 || /[\x00-\x1f\\]/.test(value)) return undefined;
  if (/^\/(?!\/)[^\\]*$/.test(value)) return activityAsset(value);
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password ? activityAsset(url.href) : undefined;
  } catch { return undefined; }
}

export function activityPresentation(activity?: { key?: string; original_key?: string; theme?: string; presentation?: ActivityPresentation } | null): ActivityPresentation {
  const originalKey = activity?.original_key ?? activity?.key;
  const theme=activity?.theme||activityThemeForKey(originalKey);
  const bgm = theme==='bgm';
  const duel = theme==='number_duel';
  const explorer = theme==='explorer';
  const friendly = theme==='spider-man-4';
  const starry = theme==='starry-night';
  const baxian = theme==='baxian';
  const vip = theme==='permanent-vip';
  const recordShop = theme==='record-shop';
  const women = originalKey === 'record-shop-women';
  const custom = activity?.presentation;
  if (theme === 'landlord' || isFourPlayerGame(theme)) return {
    palette: theme === 'shuangkou' ? 'rose' : theme === 'relay' ? 'ocean' : 'sage',
    artwork_layout: 'image', artwork_url: `/activity/${theme}/banner.webp`,
    title_art_url: theme === 'landlord' ? LANDLORD_TITLE : `/activity/${theme}/title.webp`,
  };
  const recordShopArt = women ? 'record-shop-women' : 'record-shop';
  return {
    palette: ["sage", "rose", "ocean", "gold"].includes(custom?.palette ?? "") ? custom!.palette : explorer ? "ocean" : women ? "rose" : "sage",
    artwork_layout: custom?.artwork_layout === "keychain-sheet" || (!custom?.artwork_url && bgm) ? "keychain-sheet" : "image",
    artwork_url: duel ? "/activity/number-duel/banner.webp" : explorer ? EXPLORER_ART.banner : safeActivityImage(custom?.artwork_url) ?? (recordShop ? activityAsset(`/assets/activity/${recordShopArt}-banner.webp`) : baxian ? '/assets/activity/baxian-banner-clean.webp' : starry ? 'https://api.sermo.jyonn.space/resources/assets/96/display/197e672103b9d0d35015623505bb5ce2e0cd9a51a657cb121173db61265dbfef' : friendly ? 'https://api.sermo.jyonn.space/resources/assets/83/display/6bf6d8746a239a5361f2aa67f6fd05b5d323602337d303d8d4baa2b2748884fc' : bgm ? "https://api.sermo.jyonn.space/resources/assets/37/display/aada6284cc38241d3010cca3b976d6ae0aac7567dbb6e1d91ec2a21ee156e4bc" : undefined),
    title_art_url: safeActivityImage(custom?.title_art_url) ?? (recordShop ? activityAsset(`/assets/activity/wordmarks/${recordShopArt}.webp`) : vip ? '/assets/activity/wordmarks/permanent-vip.webp' : friendly ? '/assets/activity/wordmarks/friendly-neighbor.webp' : starry ? '/assets/activity/wordmarks/starry-night-v2.webp' : baxian ? 'https://api.sermo.jyonn.space/resources/assets/97/display/ae7c175937ef04783fd8b797d59ae536a837464051885c7b1d4be815869c5cab' : explorer ? EXPLORER_ART.title : bgm ? "https://api.sermo.jyonn.space/resources/assets/38/display/91ba51a2dd3fc196ac9951aadddd7a28f55652dd71885e0092f3d3c850866c1d" : duel ? "https://api.sermo.jyonn.space/resources/assets/79/display/f63dd318cfbf703e2d8ea775f9d356c84349dbb946e83cae65bd7a6bc1f513ff" : undefined),
  };
}
