import { appearanceAsset } from "./appearanceAsset";
import type { ProfileCardTheme } from "../types";

export const baseProfileCardThemes = ["default", "classic", "level-12", "vip", "spider-city", "explorer-romance"] as const;

export const musicProfileCards = {
  accusefive: { level: 13, rarity: "rare" },
  "landlords-cat": { level: 14, rarity: "rare" },
  mayday: { level: 16, rarity: "legendary" },
} as const;

export type MusicProfileCardTheme = keyof typeof musicProfileCards;
export type PortraitMusicProfileTheme = Extract<MusicProfileCardTheme, "mayday">;

export function isMusicProfileCard(value: unknown): value is MusicProfileCardTheme {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(musicProfileCards, value);
}

export function visibleProfileCardTheme(value?: string): ProfileCardTheme {
  return isMusicProfileCard(value) ? value : baseProfileCardThemes.find(theme => theme === value) ?? "default";
}

export function isPortraitMusicProfile(value: unknown): value is PortraitMusicProfileTheme {
  return value === "mayday";
}

export function musicProfileAsset(theme: MusicProfileCardTheme, file: "backdrop" | "frames" | "poster" | "portrait") {
  return appearanceAsset(`/assets/profile-card-themes/music/${theme}/${file}.webp`);
}
