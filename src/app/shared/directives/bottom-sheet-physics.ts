/**
 * Motion rules for the bottom sheet, kept free of the DOM so they can be tested.
 * All positions are the sheet's top edge in pixels: smaller = further open.
 */

export type SheetDetent = "full" | "half" | "peek";
export type SheetPositions = Record<SheetDetent, number>;

/** Space left above the fully open sheet, so the map stays visible behind it. */
export const FULL_TOP = 72;
/** Slightly over half open, so that the first row of the list is in sight. */
const HALF_TOP_SHARE = 0.45;

export function sheetPositions(
  stageHeight: number,
  peekHeight: number,
): SheetPositions {
  const peek = Math.max(stageHeight - peekHeight, FULL_TOP);
  return {
    full: FULL_TOP,
    half: Math.min(Math.round(stageHeight * HALF_TOP_SHARE), peek),
    peek,
  };
}

/**
 * Whether a move belongs to the sheet rather than to the list inside it.
 * `dx`/`dy` are measured from the first touch; positive `dy` is downwards.
 */
export function sheetOwnsMove(
  dx: number,
  dy: number,
  atFull: boolean,
  scrollTop: number,
): boolean {
  if (Math.abs(dy) <= Math.abs(dx)) return false; // sideways: e.g. the day strip
  return dy > 0 ? scrollTop <= 0 : !atFull;
}

export function nearestDetent(
  position: number,
  positions: SheetPositions,
): SheetDetent {
  return (Object.keys(positions) as SheetDetent[]).reduce((best, detent) =>
    Math.abs(positions[detent] - position) <
    Math.abs(positions[best] - position)
      ? detent
      : best,
  );
}

/** Follows the finger exactly between the ends and resists more and more beyond them. */
export function softClamp(value: number, min: number, max: number): number {
  if (value < min) return min - resist(min - value);
  if (value > max) return max + resist(value - max);
  return value;
}

function resist(overshoot: number): number {
  const limit = 120;
  return (overshoot * limit * 0.55) / (limit + 0.55 * overshoot);
}
