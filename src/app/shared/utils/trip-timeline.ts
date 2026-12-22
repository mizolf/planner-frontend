import { TripResponse } from '../../core/models/trip.model';
import { daysUntil } from './days-until';
import { addDays, toIsoDate } from './iso-date';
import { parseLocalDate } from './parse-local-date';

/** Shorter free time only makes the page longer. */
const MIN_FREE_DAYS = 3;

export interface TimelineTrip {
  kind: 'trip';
  trip: TripResponse;
  /** The year of departure, only when it changes; never for a running trip. */
  year: string | null;
}

export interface TimelineFree {
  kind: 'free';
  /** yyyy-MM-dd, the first free day. */
  from: string;
  /** The last free day; null when nothing is planned after it. */
  to: string | null;
  days: number | null;
}

export type TimelineItem = TimelineTrip | TimelineFree;

/** The active trips, in the order they come in, with the free time from tomorrow on. */
export function buildTimeline(activeTrips: TripResponse[], today = new Date()): TimelineItem[] {
  if (activeTrips.length === 0) return [];

  const items: TimelineItem[] = [];
  const todayDate = toIsoDate(today);
  let year = todayDate.slice(0, 4);
  let freeFrom = addDays(todayDate, 1);

  for (const trip of activeTrips) {
    // Negative when trips overlap, or when the server is in another day than the browser
    const days = daysUntil(trip.startDate, parseLocalDate(freeFrom));
    if (days >= MIN_FREE_DAYS) {
      items.push({ kind: 'free', from: freeFrom, to: addDays(trip.startDate, -1), days });
    }

    // A running trip may have started last year, but the timeline is already in this one
    const tripYear = trip.status === 'IN_PROGRESS' ? year : trip.startDate.slice(0, 4);
    items.push({ kind: 'trip', trip, year: tripYear === year ? null : tripYear });
    year = tripYear;

    const dayAfter = addDays(trip.endDate, 1);
    if (dayAfter > freeFrom) freeFrom = dayAfter;
  }

  items.push({ kind: 'free', from: freeFrom, to: null, days: null });
  return items;
}
