const DAYS_IN_MONTH = 30.4;
const FIRST_DAY_IN_MONTHS = 60;
const FIRST_MONTH_IN_YEARS = 24;

const formatterCache = new Map<string, Intl.RelativeTimeFormat>();

function getFormatter(lang: string): Intl.RelativeTimeFormat {
  let formatter = formatterCache.get(lang);
  if (!formatter) {
    formatter = new Intl.RelativeTimeFormat(lang, { numeric: 'auto' });
    formatterCache.set(lang, formatter);
  }
  return formatter;
}

/** A number of days in words, e.g. 24 → "in 24 days", -92 → "3 months ago". */
export function formatRelativeDays(days: number, lang: string): string {
  const formatter = getFormatter(lang);
  const distance = Math.abs(days);
  if (distance < FIRST_DAY_IN_MONTHS) return formatter.format(days, 'day');

  const direction = Math.sign(days);
  const months = Math.round(distance / DAYS_IN_MONTH);
  if (months < FIRST_MONTH_IN_YEARS) return formatter.format(direction * months, 'month');
  return formatter.format(direction * Math.round(months / 12), 'year');
}
