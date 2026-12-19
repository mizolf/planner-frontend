import { daysUntil } from './days-until';

describe('daysUntil', () => {
  it('counts whole calendar days', () => {
    expect(daysUntil('2027-02-11', new Date(2026, 11, 19, 10, 0))).toBe(54);
  });

  it('returns 1 for tomorrow at any time of day', () => {
    expect(daysUntil('2026-12-20', new Date(2026, 11, 19, 0, 0))).toBe(1);
    expect(daysUntil('2026-12-20', new Date(2026, 11, 19, 23, 59))).toBe(1);
  });

  it('returns 0 for today', () => {
    expect(daysUntil('2026-12-19', new Date(2026, 11, 19, 23, 59))).toBe(0);
  });

  it('returns a negative number for a past date', () => {
    expect(daysUntil('2026-12-16', new Date(2026, 11, 19, 10, 0))).toBe(-3);
  });

  // Only meaningful in a time zone with daylight saving, e.g. Europe/Zagreb
  it('is not shifted by a daylight-saving change', () => {
    expect(daysUntil('2027-03-29', new Date(2027, 2, 27, 10, 0))).toBe(2);
    expect(daysUntil('2027-11-01', new Date(2027, 9, 30, 10, 0))).toBe(2);
  });
});
