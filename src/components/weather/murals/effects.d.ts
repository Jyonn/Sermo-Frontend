import type { MuralEmitter, MuralMaterial, MuralProfile, View } from "./types";
export function createAtmosphere(canvas: HTMLCanvasElement): {
  setScene(mode: MuralMaterial, profile: MuralProfile, emitter?: MuralEmitter | null, moon?: [number, number, number]): void;
  draw(view: View, seconds: number): void;
};
