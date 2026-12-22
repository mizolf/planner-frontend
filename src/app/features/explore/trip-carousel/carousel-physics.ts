/**
 * The maths of an endless carousel, kept free of the DOM so it can be tested.
 *
 * A position is counted in slides and has no end. With 8 trips, 8 is the first trip
 * again and -1 is the last one. Speeds are in slides per second.
 */
import { project } from '../../../shared/utils/spring';

/** Frames that are reused for the trips around the middle, however many trips there are. */
export const FRAME_COUNT = 5;
/** From this speed on, letting go always moves on to the next trip. */
export const FLICK = 0.3;

/** The trip at a position, from 0 to `count` - 1. */
export function wrapIndex(position: number, count: number): number {
  return (((position % count) + count) % count) + 0;
}

/** Whole positions that are drawn around the current one, from left to right. */
export function visiblePositions(position: number): number[] {
  const first = Math.round(position) - Math.floor(FRAME_COUNT / 2);
  return Array.from({ length: FRAME_COUNT }, (_, i) => first + i);
}

/** The nearest position that shows the trip `index`, in either direction. */
export function shortestTarget(from: number, index: number, count: number): number {
  const forward = wrapIndex(index - from, count);
  return from + (forward > count / 2 ? forward - count : forward);
}

/** Where the carousel stops after it is let go. */
export function landing(position: number, velocity: number): number {
  let target = Math.round(project(position, velocity));
  if (velocity > FLICK) target = Math.max(target, Math.ceil(position));
  if (velocity < -FLICK) target = Math.min(target, Math.floor(position));
  return target + 0; // never -0
}

/** More than one full turn ahead, and never the same trip. `random` is from [0, 1). */
export function surpriseTarget(from: number, count: number, random: number): number {
  if (count < 2) return from;
  return from + count + 1 + Math.floor(random * (count - 1));
}
