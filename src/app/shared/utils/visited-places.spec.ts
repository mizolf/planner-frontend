import { TripResponse } from '../../core/models/trip.model';
import { visitedDays, visitedPlaces } from './visited-places';

const trip = (values: Partial<TripResponse>) =>
  ({
    id: 1,
    destination: 'Rim, Italija',
    latitude: null,
    longitude: null,
    startDate: '2026-05-08',
    endDate: '2026-05-10',
    status: 'COMPLETED',
    ...values,
  }) as TripResponse;

const days = (startDate: string, endDate: string) =>
  visitedDays(visitedPlaces([trip({ startDate, endDate })]));

describe('visitedPlaces', () => {
  it('takes only completed trips', () => {
    const places = visitedPlaces([
      trip({ id: 1, status: 'UPCOMING' }),
      trip({ id: 2, status: 'COMPLETED' }),
      trip({ id: 3, status: 'IN_PROGRESS' }),
    ]);
    expect(places.flatMap((place) => place.trips.map((t) => t.id))).toEqual([2]);
  });

  it('is empty without trips', () => {
    expect(visitedPlaces([])).toEqual([]);
    expect(visitedDays([])).toBe(0);
  });

  it('joins the trips to one place, the newest first', () => {
    const places = visitedPlaces([
      trip({ id: 1, destination: ' rim, italija ', endDate: '2023-03-05' }),
      trip({ id: 2, destination: 'Rim, Italija', endDate: '2025-10-19' }),
    ]);
    expect(places.length).toBe(1);
    expect(places[0].key).toBe('rim, italija');
    expect(places[0].name).toBe('Rim');
    expect(places[0].trips.map((t) => t.id)).toEqual([2, 1]);
  });

  it('shows the part before the comma', () => {
    expect(visitedPlaces([trip({ destination: 'Rim, Italija' })])[0].name).toBe('Rim');
    expect(visitedPlaces([trip({ destination: ' Prag ' })])[0].name).toBe('Prag');
    expect(visitedPlaces([trip({ destination: ', Italija' })])[0].name).toBe(', Italija');
  });

  it('shows whole names when two places would look the same', () => {
    const places = visitedPlaces([
      trip({ destination: 'Pariz, Francuska', endDate: '2026-05-10' }),
      trip({ destination: 'pariz, SAD', endDate: '2025-05-10' }),
      trip({ destination: 'Prag, Češka', endDate: '2024-05-10' }),
    ]);
    expect(places.map((place) => place.name)).toEqual(['Pariz, Francuska', 'pariz, SAD', 'Prag']);
  });

  it('puts the most recently visited place first', () => {
    const places = visitedPlaces([
      trip({ destination: 'Rim', endDate: '2023-03-05' }),
      trip({ destination: 'Prag', endDate: '2024-05-10' }),
      trip({ destination: 'Rim', endDate: '2025-10-19' }),
    ]);
    expect(places.map((place) => place.name)).toEqual(['Rim', 'Prag']);
  });

  it('takes the position from the newest trip that has one', () => {
    const [place] = visitedPlaces([
      trip({ endDate: '2023-03-05', latitude: 1, longitude: 2 }),
      trip({ endDate: '2024-03-05', latitude: 41.9, longitude: 12.5 }),
      trip({ endDate: '2025-03-05' }),
    ]);
    expect(place.position).toEqual([41.9, 12.5]);
  });

  it('needs both coordinates, and zero is one', () => {
    expect(visitedPlaces([trip({ latitude: 45, longitude: null })])[0].position).toBeNull();
    expect(visitedPlaces([trip({ latitude: 0, longitude: 0 })])[0].position).toEqual([0, 0]);
  });
});

describe('visitedDays', () => {
  it('counts the first and the last day', () => {
    expect(days('2026-05-08', '2026-05-10')).toBe(3);
    expect(days('2026-05-08', '2026-05-08')).toBe(1);
  });

  it('is not confused by a daylight-saving change', () => {
    expect(days('2026-03-28', '2026-03-30')).toBe(3);
  });

  it('adds up all trips of all places', () => {
    const places = visitedPlaces([
      trip({ destination: 'Rim' }),
      trip({ destination: 'Rim' }),
      trip({ destination: 'Prag', startDate: '2024-01-01', endDate: '2024-01-02' }),
    ]);
    expect(visitedDays(places)).toBe(8);
  });
});
