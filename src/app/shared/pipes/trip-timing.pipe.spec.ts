import { TestBed } from '@angular/core/testing';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { TripResponse, TripStatus } from '../../core/models/trip.model';
import { TripTimingPipe } from './trip-timing.pipe';

const trip = (status: TripStatus, startDate: string, endDate: string) =>
  ({ status, startDate, endDate }) as TripResponse;

describe('TripTimingPipe', () => {
  let pipe: TripTimingPipe;

  beforeEach(() => {
    jasmine.clock().install().mockDate(new Date(2026, 11, 19, 10, 0));
    TestBed.configureTestingModule({ imports: [TranslateModule.forRoot()] });
    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('en', { MY_TRIPS: { DAY_OF: 'Day {{day}} of {{total}}' } });
    translate.setTranslation('hr', { MY_TRIPS: { DAY_OF: 'Dan {{day}} od {{total}}' } });
    translate.use('en');
    pipe = TestBed.runInInjectionContext(() => new TripTimingPipe());
  });

  afterEach(() => jasmine.clock().uninstall());

  it('says which day of a running trip it is', () => {
    expect(pipe.transform(trip('IN_PROGRESS', '2026-12-18', '2026-12-22'))).toBe('Day 2 of 5');
  });

  it('counts to the start and from the end', () => {
    expect(pipe.transform(trip('UPCOMING', '2027-01-12', '2027-01-14'))).toBe('in 24 days');
    expect(pipe.transform(trip('COMPLETED', '2026-12-10', '2026-12-18'))).toBe('yesterday');
  });

  it('stays sensible when the server is already in another day', () => {
    expect(pipe.transform(trip('IN_PROGRESS', '2026-12-20', '2026-12-24'))).toBe('Day 1 of 5');
    expect(pipe.transform(trip('IN_PROGRESS', '2026-12-14', '2026-12-18'))).toBe('Day 5 of 5');
    expect(pipe.transform(trip('UPCOMING', '2026-12-18', '2026-12-22'))).toBe('today');
    expect(pipe.transform(trip('COMPLETED', '2026-12-15', '2026-12-20'))).toBe('today');
  });

  it('follows a change of language', () => {
    TestBed.inject(TranslateService).use('hr');
    expect(pipe.transform(trip('IN_PROGRESS', '2026-12-18', '2026-12-22'))).toBe('Dan 2 od 5');
    expect(pipe.transform(trip('UPCOMING', '2027-01-12', '2027-01-14'))).toBe('za 24 dana');
  });
});
