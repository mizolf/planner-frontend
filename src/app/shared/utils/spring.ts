/**
 * Motion that a person can interrupt, kept free of the DOM so it can be tested.
 * The unit is up to the caller: pixels for a sheet, slides for a carousel.
 */

export interface SpringOptions {
  /** Closer to the target than this, and slower than `restSpeed`, counts as at rest. */
  restDistance?: number;
  restSpeed?: number;
  /** From this speed on, a throw gets a small bounce. */
  bounceFrom?: number;
}

/** A spring that always continues from its current position and speed. */
export class Spring {
  velocity = 0;
  private target: number;
  private damping = 1;
  private response = 0.35;
  private readonly restDistance: number;
  private readonly restSpeed: number;
  private readonly bounceFrom: number;

  constructor(
    public value: number,
    { restDistance = 0.5, restSpeed = 5, bounceFrom = 250 }: SpringOptions = {},
  ) {
    this.target = value;
    this.restDistance = restDistance;
    this.restSpeed = restSpeed;
    this.bounceFrom = bounceFrom;
  }

  /** Where it is going, or where it is when at rest. */
  get goal(): number {
    return this.target;
  }

  /**
   * `velocity` is per second. A real flick gets a small bounce, everything else none.
   * `response` is roughly how long it takes to arrive, in seconds.
   */
  animateTo(target: number, velocity = this.velocity, response = 0.35): void {
    this.target = target;
    this.velocity = velocity;
    this.response = response;
    this.damping = Math.abs(velocity) > this.bounceFrom ? 0.8 : 1;
  }

  jumpTo(value: number): void {
    this.value = this.target = value;
    this.velocity = 0;
  }

  /** Advances by `seconds` and returns true once the spring has come to rest. */
  step(seconds: number): boolean {
    const stiffness = (2 * Math.PI) / this.response;
    const steps = Math.ceil(seconds / 0.004);
    const dt = seconds / steps;
    for (let i = 0; i < steps; i++) {
      this.velocity +=
        (-stiffness * stiffness * (this.value - this.target) -
          2 * this.damping * stiffness * this.velocity) *
        dt;
      this.value += this.velocity * dt;
    }
    if (
      Math.abs(this.value - this.target) < this.restDistance &&
      Math.abs(this.velocity) < this.restSpeed
    ) {
      this.jumpTo(this.target);
      return true;
    }
    return false;
  }
}

/** Where a flick would come to rest, like a scroll that is slowing down. */
export function project(position: number, velocity: number): number {
  const deceleration = 0.996;
  return position + ((velocity / 1000) * deceleration) / (1 - deceleration);
}

/** How much of a drag still counts as its final speed, in milliseconds. */
const MEMORY = 90;
/** A finger that rested longer than this before lifting has no momentum. */
const PAUSE = 80;

/** Remembers the last moment of a drag, to know how fast it was let go. */
export class VelocityTracker {
  private points: { time: number; value: number }[] = [];

  reset(): void {
    this.points = [];
  }

  add(value: number, time = performance.now()): void {
    this.points = this.points.filter((point) => time - point.time < MEMORY);
    this.points.push({ time, value });
  }

  /** Per second. */
  velocity(now = performance.now()): number {
    const first = this.points[0];
    const last = this.points[this.points.length - 1];
    if (!first || last.time === first.time || now - last.time > PAUSE) return 0;
    return ((last.value - first.value) / (last.time - first.time)) * 1000;
  }
}
