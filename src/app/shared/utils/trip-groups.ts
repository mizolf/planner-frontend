import { TripResponse } from '../../core/models/trip.model';

export interface TripGroups {
  /** The running trip, or the one that starts first; null when all are completed. */
  featured: TripResponse | null;
  /** Every other active trip, in the same order. */
  upcoming: TripResponse[];
  /** From the newest. */
  completed: TripResponse[];
}

const isRunning = (trip: TripResponse) => trip.status === 'IN_PROGRESS';

export function groupTrips(trips: TripResponse[]): TripGroups {
  const [featured = null, ...upcoming] = trips
    .filter((trip) => trip.status !== 'COMPLETED')
    .sort(
      (a, b) =>
        Number(isRunning(b)) - Number(isRunning(a)) || a.startDate.localeCompare(b.startDate),
    );
  const completed = trips
    .filter((trip) => trip.status === 'COMPLETED')
    .sort((a, b) => b.endDate.localeCompare(a.endDate));

  return { featured, upcoming, completed };
}
