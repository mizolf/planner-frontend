import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { TripResponse, TripStatus } from '../../../core/models/trip.model';
import { FeaturedTripComponent } from './featured-trip.component';

describe('FeaturedTripComponent', () => {
  beforeEach(() => {
    jasmine.clock().install().mockDate(new Date(2026, 11, 19, 10, 0));
    TestBed.configureTestingModule({
      imports: [FeaturedTripComponent, TranslateModule.forRoot()],
      providers: [provideRouter([])],
    });
  });

  afterEach(() => jasmine.clock().uninstall());

  /** The day marks from the first to the last: past, today or future. */
  const dayMarks = (status: TripStatus, startDate: string, endDate: string) => {
    const fixture = TestBed.createComponent(FeaturedTripComponent);
    fixture.componentRef.setInput('trip', {
      id: 1,
      name: 'Trip 1',
      destination: 'Oslo, Norway',
      status,
      startDate,
      endDate,
      imageUrl: null,
    } as TripResponse);
    fixture.detectChanges();
    const host: HTMLElement = fixture.nativeElement;
    return Array.from(host.querySelectorAll('[data-day]')).map((day) =>
      day.getAttribute('data-day'),
    );
  };

  it('marks the days of a running trip', () => {
    expect(dayMarks('IN_PROGRESS', '2026-12-17', '2026-12-21')).toEqual([
      'past',
      'past',
      'today',
      'future',
      'future',
    ]);
  });

  it('marks a day even when the server is already in another day', () => {
    expect(dayMarks('IN_PROGRESS', '2026-12-20', '2026-12-21')).toEqual(['today', 'future']);
    expect(dayMarks('IN_PROGRESS', '2026-12-17', '2026-12-18')).toEqual(['past', 'today']);
  });

  it('has no marks for a trip longer than 21 days, or one that has not started', () => {
    expect(dayMarks('IN_PROGRESS', '2026-12-10', '2026-12-30').length).toBe(21);
    expect(dayMarks('IN_PROGRESS', '2026-12-10', '2026-12-31')).toEqual([]);
    expect(dayMarks('UPCOMING', '2027-01-12', '2027-01-14')).toEqual([]);
  });

  it('has no empty paragraph without a description', () => {
    const description = (text: string | null) => {
      const fixture = TestBed.createComponent(FeaturedTripComponent);
      fixture.componentRef.setInput('trip', {
        id: 1,
        name: 'Trip 1',
        destination: 'Oslo, Norway',
        status: 'UPCOMING',
        startDate: '2027-01-12',
        endDate: '2027-01-14',
        description: text,
        imageUrl: null,
      } as TripResponse);
      fixture.detectChanges();
      return fixture.nativeElement.querySelector('[data-description]')?.textContent.trim();
    };

    expect(description('Snow and sauna')).toBe('Snow and sauna');
    expect(description('')).toBeUndefined();
    expect(description(null)).toBeUndefined();
  });
});
