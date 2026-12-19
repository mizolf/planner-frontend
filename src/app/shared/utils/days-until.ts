import { parseLocalDate } from './parse-local-date';

const DAY_MS = 24 * 60 * 60 * 1000;

/** Calendar days from today to a yyyy-MM-dd date, in local time; negative for past dates. */
export function daysUntil(date: string, today: Date = new Date()): number {
  const midnight = new Date(today);
  midnight.setHours(0, 0, 0, 0);
  // Round: a day with a daylight-saving change lasts 23 or 25 hours
  return Math.round((parseLocalDate(date).getTime() - midnight.getTime()) / DAY_MS);
}
