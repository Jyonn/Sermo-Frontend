import type { createPath } from "./paths";
import type { MuralMaterial, View } from "./types";
export function createRenderer(canvas: HTMLCanvasElement): {
  setScene(image: HTMLImageElement, paths: ReturnType<typeof createPath>[], mode: MuralMaterial, snow?: boolean): void;
  draw(view: View, seconds: number): void;
  dispose(): void;
};
