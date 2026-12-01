import type { WeatherArtRecipe } from "../components/weatherPainting";

export { disk, fill, line, points, rgba, stroke } from "../components/weatherPainting";

export type WeatherPreviewStyle = WeatherArtRecipe & { name: string; detail: string };

type Color = readonly [number, number, number];

export function mix(from: Color, to: Color, progress: number): Color {
  return [
    Math.round(from[0] + (to[0] - from[0]) * progress),
    Math.round(from[1] + (to[1] - from[1]) * progress),
    Math.round(from[2] + (to[2] - from[2]) * progress),
  ];
}
