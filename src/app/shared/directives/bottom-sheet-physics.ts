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

/** Where a flick would come to rest, like a scroll that is slowing down. */
export function project(position: number, velocity: number): number {
  const deceleration = 0.996;
  return position + ((velocity / 1000) * deceleration) / (1 - deceleration);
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

/** A spring that always continues from its current position and speed. */
export class Spring {
  velocity = 0;
  private target: number;
  private damping = 1;

  constructor(public value: number) {
    this.target = value;
  }

  /** `velocity` in px/s. A real flick gets a small bounce, everything else none. */
  animateTo(target: number, velocity = this.velocity): void {
    this.target = target;
    this.velocity = velocity;
    this.damping = Math.abs(velocity) > 250 ? 0.8 : 1;
  }

  jumpTo(value: number): void {
    this.value = this.target = value;
    this.velocity = 0;
  }

  /** Advances by `seconds` and returns true once the spring has come to rest. */
  step(seconds: number): boolean {
    const stiffness = (2 * Math.PI) / 0.35;
    const steps = Math.ceil(seconds / 0.004);
    const dt = seconds / steps;
    for (let i = 0; i < steps; i++) {
      this.velocity +=
        (-stiffness * stiffness * (this.value - this.target) -
          2 * this.damping * stiffness * this.velocity) *
        dt;
      this.value += this.velocity * dt;
    }
    if (Math.abs(this.value - this.target) < 0.5 && Math.abs(this.velocity) < 5) {
      this.jumpTo(this.target);
      return true;
    }
    return false;
  }
}
