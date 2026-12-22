import {
  landing,
  shortestTarget,
  surpriseTarget,
  visiblePositions,
  wrapIndex,
} from './carousel-physics';

describe('carousel physics', () => {
  it('goes round in both directions', () => {
    expect([8, -1, 15, -9, -8].map((p) => wrapIndex(p, 8))).toEqual([0, 7, 7, 7, 0]);
    expect([2, -1].map((p) => wrapIndex(p, 2))).toEqual([0, 1]);
    expect(wrapIndex(3, 1)).toBe(0);
  });

  it('shows two trips on each side of the middle one', () => {
    expect(visiblePositions(-0.4)).toEqual([-2, -1, 0, 1, 2]);
    expect(visiblePositions(7.6)).toEqual([6, 7, 8, 9, 10]);
  });

  it('takes the shorter way to a trip', () => {
    expect(shortestTarget(0, 7, 8)).toBe(-1);
    expect(shortestTarget(9, 0, 8)).toBe(8);
    expect(shortestTarget(0, 1, 2)).toBe(1);
  });

  it('lets a flick move on and a slow release fall back', () => {
    expect(landing(0.2, 0)).toBe(0);
    expect(landing(0.2, 0.5)).toBe(1);
    expect(landing(0.8, -0.5)).toBe(0);
    expect(landing(-0.2, 0)).toBe(0);
  });

  it('surprises after more than one turn, never with the same trip', () => {
    for (const random of [0, 0.5, 0.999]) {
      const target = surpriseTarget(3, 8, random);
      expect(target).toBeGreaterThan(11);
      expect(wrapIndex(target, 8)).not.toBe(3);
    }
    expect(surpriseTarget(0, 1, 0.5)).toBe(0);
  });
});
