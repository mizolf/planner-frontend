import { TripDayResponse, TripResponse } from '../../../core/models/trip.model';
import { daysUntil } from '../../../shared/utils/days-until';
import { parseLocalDate } from '../../../shared/utils/parse-local-date';

/** Longer plans end with a link to the whole plan. */
export const MAX_DAYS = 14;
const ACTIVITIES_SHOWN = 2;

export interface PlanDay {
  /** yyyy-MM-dd */
  date: string;
  /** Day to open on the trip page; null when nobody has added this day yet. */
  dayId: number | null;
  title: string | null;
  activities: string[];
  /** How many more activities the day has. */
  moreCount: number;
  isToday: boolean;
}

export interface DayPlan {
  days: PlanDay[];
  /** True when the trip has more days than are shown. */
  hasMore: boolean;
  /** Days with at least one activity, over the whole trip. */
  plannedCount: number;
  totalCount: number;
}

/** One entry per calendar date of the trip, whether or not the trip has a day record for it. */
export function buildDayPlan(
  trip: Pick<TripResponse, 'startDate' | 'endDate' | 'status'>,
  records: TripDayResponse[],
  today: Date = new Date(),
): DayPlan {
  const { startDate, endDate } = trip;
  // Counted, not listed: a mistyped year would otherwise make millions of days.
  const totalCount = Math.max(0, daysUntil(endDate, parseLocalDate(startDate)) + 1);

  const passed = trip.status === 'IN_PROGRESS' ? Math.max(0, -daysUntil(startDate, today)) : 0;
  // The server decides the status, so near midnight its "today" can differ from ours.
  const first = passed < totalCount ? passed : 0;
  const remaining = totalCount - first;

  const plannedDates = records
    .filter((r) => r.activities.length > 0 && r.date >= startDate && r.date <= endDate)
    .map((r) => r.date);

  const todayKey = toDateKey(today);
  return {
    days: datesFrom(startDate, first, Math.min(remaining, MAX_DAYS)).map((date) =>
      toPlanDay(date, records, date === todayKey),
    ),
    hasMore: remaining > MAX_DAYS,
    plannedCount: new Set(plannedDates).size,
    totalCount,
  };
}

function toPlanDay(date: string, records: TripDayResponse[], isToday: boolean): PlanDay {
  const sameDate = records
    .filter((r) => r.date === date)
    .sort((a, b) => a.dayNumber - b.dayNumber);
  const names = sameDate.flatMap((r) => r.activities.map((a) => a.name));
  const toOpen = sameDate.find((r) => r.activities.length > 0) ?? sameDate[0];

  return {
    date,
    dayId: toOpen?.id ?? null,
    title: sameDate.find((r) => r.title)?.title ?? null,
    activities: names.slice(0, ACTIVITIES_SHOWN),
    moreCount: Math.max(0, names.length - ACTIVITIES_SHOWN),
    isToday,
  };
}

/** `count` dates in a row, the first one `offset` days after `startDate`. */
function datesFrom(startDate: string, offset: number, count: number): string[] {
  const start = parseLocalDate(startDate);
  return Array.from({ length: count }, (_, i) =>
    toDateKey(new Date(start.getFullYear(), start.getMonth(), start.getDate() + offset + i)),
  );
}

/** Local yyyy-MM-dd; toISOString would give the UTC date. */
function toDateKey(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}
