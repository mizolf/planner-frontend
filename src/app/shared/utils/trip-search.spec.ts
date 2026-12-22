import { TripResponse, TripStatus } from '../../core/models/trip.model';
import { searchTrips } from './trip-search';

const trip = (
  id: number,
  name: string,
  destination: string,
  startDate: string,
  endDate: string,
  status: TripStatus,
) => ({ id, name, destination, startDate, endDate, status }) as TripResponse;

describe('searchTrips', () => {
  const trips = [
    trip(1, 'Julijske Alpe', 'Bohinj, Slovenija', '2027-02-25', '2027-03-01', 'UPCOMING'),
    trip(2, 'Vis s obitelji', 'Vis, Hrvatska', '2027-05-09', '2027-05-15', 'UPCOMING'),
    trip(3, 'Izlet', 'Đurđevac, Hrvatska', '2026-05-02', '2026-05-05', 'COMPLETED'),
    trip(4, 'Vikend', 'Čakovec, Hrvatska', '2025-11-12', '2025-11-14', 'COMPLETED'),
  ];
  const ids = (query: string, lang = 'hr') => searchTrips(trips, query, lang).map((t) => t.id);

  it('finds a trip by name, place, month and year', () => {
    expect(ids('vis')).toEqual([2]);
    expect(ids('hrvatska')).toEqual([2, 3, 4]);
    expect(ids('veljača')).toEqual([1]);
    expect(ids('ožujak')).toEqual([1]); // ends on 1 March
    expect(ids('2025')).toEqual([4]);
    expect(ids('february', 'en')).toEqual([1]);
  });

  it('does not need Croatian letters or upper case', () => {
    expect(ids('velj')).toEqual([1]);
    expect(ids('CAKOVEC')).toEqual([4]);
    expect(ids('durdevac')).toEqual([3]);
  });

  it('needs every word to match', () => {
    expect(ids('hrvatska svibanj')).toEqual([2, 3]);
    expect(ids('hrvatska svibanj 2026')).toEqual([3]);
  });

  it('understands a day with a month, and the status', () => {
    expect(ids('9. svibnja')).toEqual([2]);
    expect(ids('završena')).toEqual([3, 4]);
    expect(ids('nadolazeća')).toEqual([1, 2]);
  });

  it('does not take a day for the start of a year or of another day', () => {
    expect(ids('2. svibnja')).toEqual([3]);
    expect(ids('1. svibnja')).toEqual([]);
    expect(ids('20. svibnja')).toEqual([]);
    expect(ids('202')).toEqual([1, 2, 3, 4]); // a year that is still being typed
  });

  it('finds a month in the middle of a long trip', () => {
    const long = trip(5, 'Azija', 'Hanoi, Vijetnam', '2027-01-31', '2027-03-02', 'UPCOMING');
    expect(searchTrips([long], 'veljača', 'hr')).toEqual([long]);
  });

  it('matches the start of a word only', () => {
    expect(ids('ohinj')).toEqual([]);
  });

  it('returns every trip for an empty query', () => {
    expect(ids('   ')).toEqual([1, 2, 3, 4]);
  });
});
