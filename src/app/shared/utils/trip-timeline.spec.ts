import { TripResponse, TripStatus } from '../../core/models/trip.model';
import { buildTimeline } from './trip-timeline';

const TODAY = new Date(2026, 11, 22, 15, 0);

const trip = (id: number, startDate: string, endDate: string, status: TripStatus = 'UPCOMING') =>
  ({ id, status, startDate, endDate }) as TripResponse;

/** Short form: "trip 1 2027" or "free 2026-12-23 2027-01-11 20". */
const timeline = (...trips: TripResponse[]) =>
  buildTimeline(trips, TODAY).map((item) =>
    item.kind === 'trip'
      ? `trip ${item.trip.id} ${item.year}`
      : `free ${item.from} ${item.to} ${item.days}`,
  );

describe('buildTimeline', () => {
  it('puts the free time around a trip', () => {
    expect(timeline(trip(1, '2027-01-12', '2027-01-14'))).toEqual([
      'free 2026-12-23 2027-01-11 20',
      'trip 1 2027',
      'free 2027-01-15 null null',
    ]);
  });

  it('gives the year only when it changes', () => {
    expect(
      timeline(
        trip(1, '2026-12-24', '2026-12-26'),
        trip(2, '2027-01-02', '2027-01-03'),
        trip(3, '2027-01-05', '2027-01-06'),
      ),
    ).toEqual([
      'trip 1 null',
      'free 2026-12-27 2027-01-01 6',
      'trip 2 2027',
      'trip 3 null',
      'free 2027-01-07 null null',
    ]);
  });

  it('leaves out free time shorter than three days', () => {
    expect(timeline(trip(1, '2026-12-25', '2026-12-25'))[0]).toBe('trip 1 null');
    expect(timeline(trip(1, '2026-12-26', '2026-12-26'))[0]).toBe('free 2026-12-23 2026-12-25 3');
  });

  it('starts with the running trip', () => {
    expect(timeline(trip(1, '2026-12-20', '2026-12-24', 'IN_PROGRESS'))).toEqual([
      'trip 1 null',
      'free 2026-12-25 null null',
    ]);
  });

  it('does not repeat the current year after a trip that started last year', () => {
    const items = buildTimeline(
      [trip(1, '2026-12-28', '2027-01-05', 'IN_PROGRESS'), trip(2, '2027-02-10', '2027-02-12')],
      new Date(2027, 0, 3),
    );
    expect(items.map((item) => (item.kind === 'trip' ? item.year : 'free'))).toEqual([
      null,
      'free',
      null,
      'free',
    ]);
  });

  it('counts from the latest return when old trips overlap', () => {
    expect(
      timeline(trip(1, '2027-02-01', '2027-02-20'), trip(2, '2027-02-05', '2027-02-08')).slice(1),
    ).toEqual(['trip 1 2027', 'trip 2 null', 'free 2027-02-21 null null']);
  });

  it('has no negative free time when the server is in another day', () => {
    expect(timeline(trip(1, '2026-12-22', '2026-12-23'))[0]).toBe('trip 1 null');
    expect(timeline(trip(1, '2026-12-21', '2026-12-23'))[0]).toBe('trip 1 null');
    expect(timeline(trip(1, '2026-12-21', '2026-12-21', 'IN_PROGRESS'))).toEqual([
      'trip 1 null',
      'free 2026-12-23 null null',
    ]);
  });

  it('counts whole days over a daylight-saving change', () => {
    expect(
      timeline(trip(1, '2027-02-27', '2027-02-28'), trip(2, '2027-05-01', '2027-05-02'))[2],
    ).toBe('free 2027-03-01 2027-04-30 61');
  });

  it('is empty without trips', () => {
    expect(timeline()).toEqual([]);
  });
});
