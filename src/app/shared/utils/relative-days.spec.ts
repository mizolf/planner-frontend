import { formatRelativeDays } from './relative-days';

describe('formatRelativeDays', () => {
  it('speaks about days up to 59, then months, then years', () => {
    expect(formatRelativeDays(0, 'hr')).toBe('danas');
    expect(formatRelativeDays(1, 'hr')).toBe('sutra');
    expect(formatRelativeDays(21, 'hr')).toBe('za 21 dan');
    expect(formatRelativeDays(59, 'hr')).toBe('za 59 dana');
    expect(formatRelativeDays(60, 'hr')).toBe('za 2 mjeseca');
    expect(formatRelativeDays(141, 'hr')).toBe('za 5 mjeseci');
    expect(formatRelativeDays(730, 'hr')).toBe('za 2 godine');
    expect(formatRelativeDays(-1, 'hr')).toBe('jučer');
    expect(formatRelativeDays(-92, 'en')).toBe('3 months ago');
  });
});
