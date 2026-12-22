import { addDays, toIsoDate } from './iso-date';

describe('iso date', () => {
  it('writes the local day, also just after midnight', () => {
    expect(toIsoDate(new Date(2027, 0, 5, 0, 10))).toBe('2027-01-05');
  });

  it('adds days over a new year and a clock change', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(addDays('2027-03-27', 2)).toBe('2027-03-29');
    expect(addDays('2027-06-21', 0)).toBe('2027-06-21');
  });
});
