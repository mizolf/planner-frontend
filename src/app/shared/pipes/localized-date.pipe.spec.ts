import { TestBed } from '@angular/core/testing';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { LocalizedDatePipe } from './localized-date.pipe';

describe('LocalizedDatePipe', () => {
  let pipe: LocalizedDatePipe;

  const setUp = (lang: string) => {
    TestBed.configureTestingModule({ imports: [TranslateModule.forRoot()] });
    TestBed.inject(TranslateService).use(lang);
    pipe = TestBed.runInInjectionContext(() => new LocalizedDatePipe());
  };

  it('formats the short parts of a date in English', () => {
    setUp('en');
    expect(pipe.transform('2027-02-11', 'weekdayShort')).toBe('Thu');
    expect(pipe.transform('2027-02-11', 'dayOfMonth')).toBe('11');
    expect(pipe.transform('2026-05-01', 'monthYear')).toBe('May 2026');
    expect(pipe.transform('2027-02-11', 'monthShort')).toBe('Feb');
  });

  it('formats the short parts of a date in Croatian', () => {
    setUp('hr');
    expect(pipe.transform('2027-02-11', 'weekdayShort')).toBe('čet');
    expect(pipe.transform('2027-02-11', 'dayOfMonth')).toBe('11.');
    expect(pipe.transform('2026-05-01', 'monthYear')).toBe('svibanj 2026.');
    expect(pipe.transform('2027-02-11', 'monthShort')).toBe('velj');
  });
});
