import { TripResponse, TripStatus } from '../../core/models/trip.model';
import { groupTrips } from './trip-groups';

const trip = (id: number, status: TripStatus, startDate: string, endDate = startDate) =>
  ({ id, status, startDate, endDate }) as TripResponse;

const ids = (trips: TripResponse[]) => trips.map((t) => t.id);

describe('groupTrips', () => {
  const mixed = () => [
    // Started first but ended last, so the order shows which date is used
    trip(1, 'COMPLETED', '2026-01-01', '2026-06-30'),
    trip(2, 'UPCOMING', '2027-05-09'),
    trip(3, 'IN_PROGRESS', '2026-12-18', '2026-12-22'),
    trip(4, 'COMPLETED', '2026-03-01', '2026-03-05'),
    trip(5, 'UPCOMING', '2027-01-12'),
  ];

  it('features the running trip', () => {
    const groups = groupTrips(mixed());
    expect(groups.featured?.id).toBe(3);
    expect(ids(groups.upcoming)).toEqual([5, 2]);
    expect(ids(groups.completed)).toEqual([1, 4]);
  });

  it('features the soonest trip when none is running', () => {
    const groups = groupTrips([trip(1, 'UPCOMING', '2027-05-09'), trip(2, 'UPCOMING', '2027-01-12')]);
    expect(groups.featured?.id).toBe(2);
    expect(ids(groups.upcoming)).toEqual([1]);
  });

  it('keeps a second running trip in the list', () => {
    const groups = groupTrips([
      trip(1, 'UPCOMING', '2026-12-19'),
      trip(2, 'IN_PROGRESS', '2026-12-18'),
      trip(3, 'IN_PROGRESS', '2026-12-16'),
    ]);
    expect(groups.featured?.id).toBe(3);
    expect(ids(groups.upcoming)).toEqual([2, 1]);
  });

  it('features nothing when all are completed', () => {
    const groups = groupTrips([trip(1, 'COMPLETED', '2026-01-01')]);
    expect(groups.featured).toBeNull();
    expect(groups.upcoming).toEqual([]);
    expect(ids(groups.completed)).toEqual([1]);
  });

  it('does not change the given list', () => {
    const trips = mixed();
    groupTrips(trips);
    expect(ids(trips)).toEqual([1, 2, 3, 4, 5]);
  });
});
