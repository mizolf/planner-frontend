import {
  FULL_TOP,
  Spring,
  nearestDetent,
  project,
  sheetOwnsMove,
  sheetPositions,
  softClamp,
} from "./bottom-sheet-physics";

describe("bottom sheet physics", () => {
  const positions = sheetPositions(780, 150);

  it("orders the three positions from open to closed", () => {
    expect(positions).toEqual({ full: FULL_TOP, half: 351, peek: 630 });
  });

  it("never puts the half position below the peek position on short screens", () => {
    const short = sheetPositions(260, 150);
    expect(short.half).toBeLessThanOrEqual(short.peek);
    expect(short.full).toBeLessThanOrEqual(short.half);
  });

  describe("sheetOwnsMove", () => {
    it("opens the sheet first, and only then lets the list scroll", () => {
      expect(sheetOwnsMove(0, -10, false, 0)).toBeTrue();
      expect(sheetOwnsMove(0, -10, true, 0)).toBeFalse();
    });

    it("closes the sheet only when the list is at its top", () => {
      expect(sheetOwnsMove(0, 10, true, 0)).toBeTrue();
      expect(sheetOwnsMove(0, 10, true, 40)).toBeFalse();
    });

    it("leaves sideways moves to the day strip", () => {
      expect(sheetOwnsMove(12, -8, false, 0)).toBeFalse();
    });
  });

  it("lets a flick travel further than the finger did", () => {
    // Let go near half, but moving fast: it should go on to the next position.
    expect(nearestDetent(340, positions)).toBe("half");
    expect(nearestDetent(project(340, -1200), positions)).toBe("full");
    expect(nearestDetent(project(420, 1200), positions)).toBe("peek");
  });

  it("follows the finger between the ends and resists beyond them", () => {
    expect(softClamp(300, 72, 630)).toBe(300);
    const pulled = softClamp(72 - 100, 72, 630);
    expect(pulled).toBeLessThan(72);
    expect(pulled).toBeGreaterThan(72 - 100);
  });

  describe("Spring", () => {
    const settle = (spring: Spring) => {
      const seen: number[] = [];
      for (let i = 0; i < 300 && !spring.step(1 / 60); i++) seen.push(spring.value);
      return seen;
    };

    it("comes to rest on its target without overshooting", () => {
      const spring = new Spring(630);
      spring.animateTo(390);
      const seen = settle(spring);

      expect(spring.value).toBe(390);
      expect(Math.min(...seen)).toBeGreaterThan(389);
    });

    it("turns around from where it is, without a jump", () => {
      const spring = new Spring(630);
      spring.animateTo(72);
      for (let i = 0; i < 6; i++) spring.step(1 / 60);
      const before = spring.value;
      spring.animateTo(630);
      spring.step(1 / 600);

      expect(Math.abs(spring.value - before)).toBeLessThan(10);
      settle(spring);
      expect(spring.value).toBe(630);
    });
  });
});
