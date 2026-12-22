import { parseLocalDate } from './parse-local-date';

export function addDays(date: string, days: number): string {
  const result = parseLocalDate(date);
  result.setDate(result.getDate() + days);
  return toIsoDate(result);
}

/** In local time; toISOString() would give the day before east of Greenwich. */
export function toIsoDate(date: Date): string {
  const two = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}
