import { Spring, VelocityTracker, project } from './spring';

describe('Spring', () => {
  const settle = (spring: Spring) => {
    const seen: number[] = [];
    for (let i = 0; i < 300 && !spring.step(1 / 60); i++) seen.push(spring.value);
    return seen;
  };

  it('comes to rest on its target without overshooting', () => {
    const spring = new Spring(630);
    spring.animateTo(390);
    const seen = settle(spring);

    expect(spring.value).toBe(390);
    expect(Math.min(...seen)).toBeGreaterThan(389);
  });

  it('turns around from where it is, without a jump', () => {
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

  it('works in small units, such as slides', () => {
    const spring = new Spring(0, { restDistance: 0.0005, restSpeed: 0.005, bounceFrom: 0.3 });
    spring.animateTo(1);
    spring.step(1 / 60);

    // With limits meant for pixels it would already be "at rest" on 1
    expect(spring.value).toBeGreaterThan(0);
    expect(spring.value).toBeLessThan(0.5);
    expect(spring.goal).toBe(1);
  });

  it('takes longer with a longer response', () => {
    const quick = new Spring(0);
    const slow = new Spring(0);
    quick.animateTo(100);
    slow.animateTo(100, 0, 1.7);
    quick.step(0.1);
    slow.step(0.1);

    expect(slow.value).toBeLessThan(quick.value);
  });
});

describe('project', () => {
  it('lets a flick travel further than the finger did', () => {
    expect(project(100, 0)).toBe(100);
    expect(project(100, 1000)).toBeCloseTo(349);
  });
});

describe('VelocityTracker', () => {
  it('measures only the last moment before the release', () => {
    const tracker = new VelocityTracker();
    tracker.add(0, 0);
    tracker.add(10, 200);
    tracker.add(40, 230);

    expect(tracker.velocity(230)).toBeCloseTo(1000);
    // The finger stopped before it was lifted
    expect(tracker.velocity(400)).toBe(0);
  });

  it('has no speed after a single point or a reset', () => {
    const tracker = new VelocityTracker();
    tracker.add(5, 0);
    expect(tracker.velocity(0)).toBe(0);

    tracker.add(50, 20);
    tracker.reset();
    expect(tracker.velocity(20)).toBe(0);
  });
});
