import type { Particle } from "../weatherScenarios";

export type MuralMaterial = 0 | 1 | 2;
export type MuralArt = "sun" | "night" | "fog" | "rain" | "snow" | "storm";
export type MuralTheme = "mosaic" | "dunhuang" | "persian";
export type View = [number, number, number, number];
export type Course = {
  color: string;
  period: number;
  source: number;
  rows: number;
  offset: number;
  points: [number, number, number][];
};
export type MuralEmitter = {
  kind: "rain" | "snow" | "storm";
  origin: View;
  endY: number;
  lean: number;
  accent: string;
  count: number;
  bolt?: [number, number][];
};
export type MuralScene = {
  title: string;
  view: View;
  courses: Course[];
  weather: MuralEmitter | null;
  moon?: [number, number, number];
};
export type MuralProfile = {
  art: MuralArt;
  sun?: number;
  moon?: boolean;
  thunder?: boolean;
  air?: { kind: "mist" | "fog" | "dust" | "smoke"; amount: number; frost?: boolean };
  fall?: { kinds: readonly Particle[]; amount: number; wind?: number; passing?: boolean; frost?: boolean };
};
