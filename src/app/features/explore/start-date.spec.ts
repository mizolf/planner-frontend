import { addDays, startDateOptions } from './start-date';

describe('start date', () => {
  const tuesday = new Date(2026, 11, 22, 23, 30);
  const dates = (...args: Parameters<typeof startDateOptions>) =>
    startDateOptions(...args).map((option) => option.date);

  it('offers next Friday, a month from now and the start of the season', () => {
    expect(startDateOptions('SUMMER', tuesday)).toEqual([
      { labelKey: 'EXPLORE.PANEL.NEXT_FRIDAY', date: '2026-12-25' },
      { labelKey: 'EXPLORE.PANEL.IN_A_MONTH', date: '2027-01-21' },
      { labelKey: 'EXPLORE.PANEL.SEASON_START.SUMMER', date: '2027-06-21' },
    ]);
  });

  it('means the Friday after when today is Friday', () => {
    expect(dates(null, new Date(2026, 11, 25))[0]).toBe('2027-01-01');
  });

  it('never offers a season that has already started', () => {
    expect(dates('WINTER', tuesday)[2]).toBe('2027-12-21');
  });

  it('has no season for a trip that is good all year', () => {
    expect(dates('YEAR_ROUND', tuesday).length).toBe(2);
    expect(dates(null, tuesday).length).toBe(2);
  });

  it('does not offer the same day twice', () => {
    expect(dates('SUMMER', new Date(2027, 4, 22))).toEqual(['2027-05-28', '2027-06-21']);
  });

  it('adds days over a new year and a clock change', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(addDays('2027-03-27', 2)).toBe('2027-03-29');
    expect(addDays('2027-06-21', 0)).toBe('2027-06-21');
  });
});
