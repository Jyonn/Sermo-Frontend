import type { Course } from "./types";
export const CYCLE: number;
export const IMAGE_SIZE: [number, number];
export function createPath(course: Course): Course & {
  knots: { x: number; y: number; width: number; nx: number; ny: number }[];
  length: number;
  spacing: number;
};
