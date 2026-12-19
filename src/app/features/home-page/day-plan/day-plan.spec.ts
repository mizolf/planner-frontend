import { TripDayResponse, TripStatus } from '../../../core/models/trip.model';
import { buildDayPlan } from './day-plan';

const TODAY = new Date(2026, 11, 19, 23, 30);

const trip = (startDate: string, endDate: string, status: TripStatus = 'UPCOMING') => ({
  startDate,
  endDate,
  status,
});

const record = (id: number, date: string, names: string[] = [], title: string | null = null) =>
  ({
    id,
    dayNumber: id,
    date,
    title,
    activities: names.map((name) => ({ name })),
  }) as unknown as TripDayResponse;

describe('buildDayPlan', () => {
  it('has a card for every date, also without a day record', () => {
    const plan = buildDayPlan(
      trip('2027-02-11', '2027-02-13'),
      [record(5, '2027-02-12', ['Museum'], 'Old town')],
      TODAY,
    );

    expect(plan.days.map((d) => d.date)).toEqual(['2027-02-11', '2027-02-12', '2027-02-13']);
    expect(plan.days.map((d) => d.dayId)).toEqual([null, 5, null]);
    expect(plan.days[1].title).toBe('Old town');
    expect(plan.days[0].activities).toEqual([]);
  });

  it('crosses a month and a daylight-saving change without losing a day', () => {
    const month = buildDayPlan(trip('2027-02-27', '2027-03-02'), [], TODAY);
    expect(month.days.map((d) => d.date)).toEqual([
      '2027-02-27',
      '2027-02-28',
      '2027-03-01',
      '2027-03-02',
    ]);

    const clocks = buildDayPlan(trip('2027-03-27', '2027-03-29'), [], TODAY);
    expect(clocks.days.map((d) => d.date)).toEqual(['2027-03-27', '2027-03-28', '2027-03-29']);
  });

  it('shows two activities and counts the rest', () => {
    const [day] = buildDayPlan(
      trip('2027-02-11', '2027-02-11'),
      [record(1, '2027-02-11', ['A', 'B', 'C', 'D'])],
      TODAY,
    ).days;

    expect(day.activities).toEqual(['A', 'B']);
    expect(day.moreCount).toBe(2);
  });

  it('merges records of the same date and opens the one with a plan', () => {
    const plan = buildDayPlan(
      trip('2027-02-11', '2027-02-11'),
      [record(3, '2027-02-11', ['C']), record(2, '2027-02-11', ['B']), record(1, '2027-02-11')],
      TODAY,
    );

    expect(plan.days.length).toBe(1);
    expect(plan.days[0].activities).toEqual(['B', 'C']);
    expect(plan.days[0].dayId).toBe(2);
    expect(plan.plannedCount).toBe(1);
  });

  it('ignores records outside the trip dates', () => {
    const plan = buildDayPlan(
      trip('2027-02-11', '2027-02-12'),
      [record(1, '2027-02-10', ['A']), record(2, '2027-02-13', ['B'])],
      TODAY,
    );

    expect(plan.days.length).toBe(2);
    expect(plan.plannedCount).toBe(0);
  });

  it('starts a trip in progress today, but counts the whole trip', () => {
    const plan = buildDayPlan(
      trip('2026-12-17', '2026-12-21', 'IN_PROGRESS'),
      [record(1, '2026-12-17', ['A']), record(4, '2026-12-20', ['B'])],
      TODAY,
    );

    expect(plan.days.map((d) => d.date)).toEqual(['2026-12-19', '2026-12-20', '2026-12-21']);
    expect(plan.days.map((d) => d.isToday)).toEqual([true, false, false]);
    expect(plan.plannedCount).toBe(2);
    expect(plan.totalCount).toBe(5);
  });

  it('shows all days when a trip in progress has none left', () => {
    const plan = buildDayPlan(trip('2026-12-17', '2026-12-18', 'IN_PROGRESS'), [], TODAY);
    expect(plan.days.length).toBe(2);
  });

  it('stays fast when the end date is mistyped', () => {
    const plan = buildDayPlan(
      trip('2027-02-11', '9999-02-11'),
      [record(1, '2027-02-12', ['A']), record(2, '2027-02-12', ['B'])],
      TODAY,
    );

    expect(plan.days.length).toBe(14);
    expect(plan.hasMore).toBeTrue();
    expect(plan.plannedCount).toBe(1);
    expect(plan.totalCount).toBeGreaterThan(2_900_000);
  });

  it('shows at most 14 days', () => {
    const exact = buildDayPlan(trip('2027-02-01', '2027-02-14'), [], TODAY);
    expect(exact.days.length).toBe(14);
    expect(exact.hasMore).toBeFalse();

    const longer = buildDayPlan(
      trip('2027-02-01', '2027-02-15'),
      [record(1, '2027-02-15', ['A'])],
      TODAY,
    );
    expect(longer.days.length).toBe(14);
    expect(longer.hasMore).toBeTrue();
    expect(longer.totalCount).toBe(15);
    expect(longer.plannedCount).toBe(1);
  });
});
