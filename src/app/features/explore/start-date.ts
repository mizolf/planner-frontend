import { Season } from '../../core/models/explore.model';
import { parseLocalDate } from '../../shared/utils/parse-local-date';

export interface StartDateOption {
  labelKey: string;
  /** yyyy-MM-dd */
  date: string;
}

const FRIDAY = 5;
/** Month (from 0) and day on which a season starts. */
const SEASON_START: Partial<Record<Season, [number, number]>> = {
  SPRING: [2, 21],
  SUMMER: [5, 21],
  AUTUMN: [8, 23],
  WINTER: [11, 21],
};

/** Days that are offered as the start of a trip, all of them after today. */
export function startDateOptions(season: Season | null, today = new Date()): StartDateOption[] {
  const inDays = (days: number) =>
    new Date(today.getFullYear(), today.getMonth(), today.getDate() + days);

  const options = [
    {
      labelKey: 'EXPLORE.PANEL.NEXT_FRIDAY',
      date: toIsoDate(inDays((FRIDAY - today.getDay() + 7) % 7 || 7)),
    },
    { labelKey: 'EXPLORE.PANEL.IN_A_MONTH', date: toIsoDate(inDays(30)) },
  ];

  const start = season && SEASON_START[season];
  if (start) {
    const thisYear = new Date(today.getFullYear(), ...start);
    const next = thisYear >= inDays(1) ? thisYear : new Date(today.getFullYear() + 1, ...start);
    options.push({ labelKey: `EXPLORE.PANEL.SEASON_START.${season}`, date: toIsoDate(next) });
  }

  return options.filter(
    (option, i) => options.findIndex((other) => other.date === option.date) === i,
  );
}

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
