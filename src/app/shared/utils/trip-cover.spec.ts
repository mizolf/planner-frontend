import { coverLabel, coverTone } from './trip-cover';

describe('coverTone', () => {
  it('is derived from the digits of the trip id', () => {
    expect(coverTone(3)).toBe('sky');
    expect(coverTone(1)).toBe('earth');
    expect(coverTone(2)).toBe('sunset');
    expect(coverTone(12)).toBe('sky');
  });
});

describe('coverLabel', () => {
  it('takes the first three letters of the city', () => {
    expect(coverLabel('Amsterdam, Netherlands')).toBe('AMS');
    expect(coverLabel('Čakovec, Hrvatska')).toBe('ČAK');
    expect(coverLabel('St. Moritz')).toBe('STM');
  });

  it('shows a dash when there are no letters to use', () => {
    expect(coverLabel('')).toBe('—');
    expect(coverLabel('東京')).toBe('—');
  });
});
