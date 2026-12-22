import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { TripResponse, TripStatus } from '../../../core/models/trip.model';
import { TripTimelineComponent } from './trip-timeline.component';

describe('TripTimelineComponent', () => {
  beforeEach(() => {
    jasmine.clock().install().mockDate(new Date(2026, 11, 22, 10, 0));
    TestBed.configureTestingModule({
      imports: [TripTimelineComponent, TranslateModule.forRoot()],
      providers: [provideRouter([])],
    });
  });

  afterEach(() => jasmine.clock().uninstall());

  const trip = (id: number, startDate: string, endDate: string, status: TripStatus = 'UPCOMING') =>
    ({ id, name: `Trip ${id}`, destination: 'Oslo, Norway', status, startDate, endDate, imageUrl: null }) as TripResponse;

  const show = (...trips: TripResponse[]) => {
    const fixture = TestBed.createComponent(TripTimelineComponent);
    fixture.componentRef.setInput('trips', trips);
    const planned: string[] = [];
    fixture.componentInstance.plan.subscribe((date) => planned.push(date));
    fixture.detectChanges();
    const host: HTMLElement = fixture.nativeElement;
    return { host, planned, free: Array.from(host.querySelectorAll('button')) };
  };

  it('shows the first trip large and the others as rows', () => {
    const { host } = show(
      trip(1, '2027-01-12', '2027-01-14'),
      trip(2, '2027-04-22', '2027-04-26'),
      trip(3, '2027-06-28', '2027-07-07'),
    );

    const order = Array.from(host.querySelectorAll('app-featured-trip a, app-trip-row a'));
    expect(order.map((a) => a.getAttribute('href'))).toEqual(['/trips/1', '/trips/2', '/trips/3']);
    expect(host.querySelectorAll('app-featured-trip').length).toBe(1);
  });

  it('gives the first free day of the chosen time', () => {
    const { free, planned } = show(trip(1, '2027-01-12', '2027-01-14'));

    free.forEach((button) => button.click());
    expect(planned).toEqual(['2026-12-23', '2027-01-15']);
  });

  it('speaks about days up to 20, then about whole weeks', () => {
    const translate = TestBed.inject(TranslateService);
    const forms = (unit: string) => ({ FEW: `{{count}} ${unit}`, OTHER: `{{count}} ${unit}` });
    translate.setTranslation('en', {
      MY_TRIPS: { TIMELINE: { FREE_DAYS: forms('days'), FREE_WEEKS: forms('weeks') } },
    });
    translate.use('en');
    const freeUntil = (start: string) => show(trip(1, start, start)).free[0].textContent;

    expect(freeUntil('2027-01-12')).toContain('20 days');
    expect(freeUntil('2027-01-13')).toContain('3 weeks');
    expect(freeUntil('2027-01-19')).toContain('3 weeks'); // 27 days
    expect(freeUntil('2027-01-20')).toContain('4 weeks');
  });

  it('marks today, also during a trip', () => {
    const today = 'MY_TRIPS.TIMELINE.TODAY';
    expect(show(trip(1, '2027-01-12', '2027-01-14')).host.textContent).toContain(today);
    expect(show(trip(1, '2026-12-20', '2026-12-24', 'IN_PROGRESS')).host.textContent).toContain(today);
  });
});
