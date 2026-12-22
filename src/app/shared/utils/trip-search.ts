import { TripResponse, TripStatus } from '../../core/models/trip.model';
import { parseLocalDate } from './parse-local-date';
import { groupTrips } from './trip-groups';

/** Words a person may type for a status. Never shown, so they are not translation keys. */
const STATUS_WORDS: Record<string, Record<TripStatus, string>> = {
  en: {
    IN_PROGRESS: 'in progress now',
    UPCOMING: 'upcoming next',
    COMPLETED: 'completed past',
  },
  hr: {
    IN_PROGRESS: 'u tijeku sada',
    UPCOMING: 'nadolazeće nadolazeća sljedeće',
    COMPLETED: 'završeno završena prošlo prošla',
  },
};

/** One or two digits are a day, and "2" must not find "2027" or "25". */
const DAY = /^\d{1,2}$/;

/**
 * Trips in which every word of the query starts some word of the trip: its name, destination,
 * months, first and last day, years or status. A day must match as a whole. The order is the
 * same as on the page.
 */
export function searchTrips(trips: TripResponse[], query: string, lang: string): TripResponse[] {
  const { featured, upcoming, completed } = groupTrips(trips);
  const ordered = [...(featured ? [featured] : []), ...upcoming, ...completed];

  const queryWords = toWords(query);
  if (queryWords.length === 0) return ordered;

  const describe = createDescriber(lang);
  return ordered.filter((trip) => {
    const tripWords = toWords(describe(trip));
    return queryWords.every((word) =>
      DAY.test(word)
        ? tripWords.includes(word)
        : tripWords.some((tripWord) => tripWord.startsWith(word)),
    );
  });
}

/** Lower case, without diacritics: "Čakovec, Hrvatska" → ["cakovec", "hrvatska"]. */
export function toWords(text: string): string[] {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/đ/g, 'd') // the only Croatian letter that NFD does not take apart
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
}

/** Puts everything a trip can be found by into one text. */
function createDescriber(lang: string): (trip: TripResponse) => string {
  const month = new Intl.DateTimeFormat(lang, { month: 'long' });
  // Croatian has another form of the month next to a day: "svibanj", but "9. svibnja"
  const dayAndMonth = new Intl.DateTimeFormat(lang, { day: 'numeric', month: 'long' });
  const statusWords = STATUS_WORDS[lang] ?? STATUS_WORDS['en'];

  return (trip) => {
    const start = parseLocalDate(trip.startDate);
    const end = parseLocalDate(trip.endDate);
    const parts = [
      trip.name,
      trip.destination,
      dayAndMonth.format(start),
      dayAndMonth.format(end),
      statusWords[trip.status],
    ];
    const current = new Date(start.getFullYear(), start.getMonth(), 1);
    while (current <= end) {
      parts.push(month.format(current), String(current.getFullYear()));
      current.setMonth(current.getMonth() + 1);
    }
    return parts.join(' ');
  };
}
