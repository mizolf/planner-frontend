import { TestBed } from '@angular/core/testing';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { LocalizedDateRangePipe } from './localized-date-range.pipe';

describe('LocalizedDateRangePipe', () => {
  let pipe: LocalizedDateRangePipe;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [TranslateModule.forRoot()] });
    pipe = TestBed.runInInjectionContext(() => new LocalizedDateRangePipe());
  });

  it('writes the shared month and year only once in Croatian', () => {
    TestBed.inject(TranslateService).use('hr');
    expect(pipe.transform('2027-01-12', '2027-01-14')).toBe('12. – 14. sij 2027.');
    expect(pipe.transform('2027-02-25', '2027-03-01')).toBe('25. velj – 1. ožu 2027.');
    expect(pipe.transform('2026-12-30', '2027-01-03')).toBe('30. pro 2026. – 3. sij 2027.');
    expect(pipe.transform('2027-01-03', '2027-01-03')).toBe('3. sij 2027.');
  });

  it('writes the shared month and year only once in English', () => {
    TestBed.inject(TranslateService).use('en');
    expect(pipe.transform('2027-01-12', '2027-01-14')).toBe('Jan 12 – 14, 2027');
  });

  it('shows nothing for an invalid date', () => {
    expect(pipe.transform('', '2027-01-03')).toBe('');
    expect(pipe.transform('2027-01-03', '')).toBe('');
  });
});
