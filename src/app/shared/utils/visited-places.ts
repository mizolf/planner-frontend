import { TripResponse } from '../../core/models/trip.model';
import { daysUntil } from './days-until';
import { parseLocalDate } from './parse-local-date';
import { groupTrips } from './trip-groups';

export interface VisitedPlace {
  /** `destination` without surrounding spaces, in lower case. */
  key: string;
  name: string;
  /** From the newest trip that has one; null when none does. */
  position: [lat: number, lng: number] | null;
  /** From the newest. */
  trips: TripResponse[];
}

/** Places of the completed trips, the most recently visited first. */
export function visitedPlaces(trips: TripResponse[]): VisitedPlace[] {
  const byKey = new Map<string, TripResponse[]>();
  for (const trip of groupTrips(trips).completed) {
    const key = trip.destination.trim().toLowerCase();
    byKey.set(key, [...(byKey.get(key) ?? []), trip]);
  }

  const shortNames = [...byKey.keys()].map(beforeComma);
  return [...byKey].map(([key, visits]) => {
    const destination = visits[0].destination.trim();
    const isAmbiguous = shortNames.filter((name) => name === beforeComma(key)).length > 1;
    return {
      key,
      name: isAmbiguous ? destination : beforeComma(destination),
      position: positionOf(visits),
      trips: visits,
    };
  });
}

/** Days of all trips together, each with its first and last day. */
export function visitedDays(places: VisitedPlace[]): number {
  return places
    .flatMap((place) => place.trips)
    .reduce((sum, trip) => sum + daysUntil(trip.endDate, parseLocalDate(trip.startDate)) + 1, 0);
}

function beforeComma(destination: string): string {
  return destination.split(',')[0].trim() || destination;
}

function positionOf(trips: TripResponse[]): VisitedPlace['position'] {
  for (const { latitude, longitude } of trips) {
    if (latitude != null && longitude != null) return [latitude, longitude];
  }
  return null;
}
