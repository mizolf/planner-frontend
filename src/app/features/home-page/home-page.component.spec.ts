import { ComponentFixture, DeferBlockBehavior, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { environment } from '../../../environments/environment';
import { TripResponse, TripStatus } from '../../core/models/trip.model';
import { TripService } from '../../core/services/trip.service';
import { HomePageComponent } from './home-page.component';

const trip = (id: number, status: TripStatus, startDate: string, endDate = startDate) =>
  ({
    id,
    name: `Trip ${id}`,
    destination: 'Oslo, Norway',
    latitude: null,
    longitude: null,
    startDate,
    endDate,
    status,
    budget: 0,
    imageUrl: null,
  }) as unknown as TripResponse;

const detail = (of: TripResponse, activity: string) => ({
  ...of,
  members: [],
  days: [
    {
      id: of.id * 10,
      dayNumber: 1,
      date: of.startDate,
      title: null,
      notes: null,
      activities: [{ id: 1, name: activity, latitude: null, longitude: null, cost: null }],
    },
  ],
});

describe('HomePageComponent', () => {
  let fixture: ComponentFixture<HomePageComponent>;
  let host: HTMLElement;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HomePageComponent, TranslateModule.forRoot()],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
      // The map stays a placeholder, so Leaflet is never loaded
      deferBlockBehavior: DeferBlockBehavior.Manual,
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(HomePageComponent);
    host = fixture.nativeElement;
    fixture.detectChanges();
  });

  /** Twice: the first pass starts a request or delivers its result, the second draws it. */
  const update = () => {
    fixture.detectChanges();
    fixture.detectChanges();
  };
  const loadTrips = (...trips: TripResponse[]) => {
    http.expectOne(`${environment.apiUrl}/trips`).flush(trips);
    update();
  };
  const detailRequest = (id: number) => http.expectOne(`${environment.apiUrl}/trips/${id}`);

  const query = (selector: string) => host.querySelector<HTMLElement>(selector);
  const heroTitle = () => query('app-next-trip h2')?.textContent?.trim();
  const planText = () => query('app-day-plan')?.textContent ?? '';
  const dayCards = () =>
    Array.from(host.querySelectorAll<HTMLButtonElement>('app-day-plan li button'));
  const pressed = () => dayCards().map((card) => card.getAttribute('aria-pressed') === 'true');
  const openLink = () => query('app-next-trip a')!.getAttribute('href');
  const otherTripIds = () => fixture.componentInstance.otherTrips().map((t) => t.id);

  it('invites to the first trip when there are none', () => {
    loadTrips();

    expect(host.textContent).toContain('HOME.EMPTY.TITLE');
    expect(query('app-explore-section')).not.toBeNull();
    expect(query('app-recommended-trips')).not.toBeNull();
    expect(query('app-next-trip')).toBeNull();
    expect(host.textContent).not.toContain('HOME.CREATE_NEW_TRIP');
  });

  it('offers a new trip when all trips are completed', () => {
    loadTrips(
      trip(1, 'COMPLETED', '2025-01-10'),
      trip(2, 'COMPLETED', '2026-03-10'),
    );

    expect(host.textContent).toContain('HOME.ALL_COMPLETED.TITLE');
    expect(query('app-next-trip')).toBeNull();
    expect(query('app-day-plan')).toBeNull();
    expect(query('app-activity-feed')).toBeNull();
    expect(otherTripIds()).toEqual([2, 1]);
  });

  it('puts the next trip first and orders the others', () => {
    loadTrips(
      trip(1, 'COMPLETED', '2025-01-10'),
      trip(2, 'UPCOMING', '2027-05-01'),
      trip(3, 'COMPLETED', '2026-03-10'),
      trip(4, 'UPCOMING', '2027-02-11'),
      trip(5, 'IN_PROGRESS', '2026-12-18'),
    );

    expect(heroTitle()).toBe('Trip 5');
    expect(otherTripIds()).toEqual([4, 2, 3, 1]);
    expect(query('a[href="/my-trips"]')).toBeNull();
    expect(query('app-explore-section')).toBeNull();
    detailRequest(5);
  });

  it('shows four other trips at most and links to the rest', () => {
    loadTrips(...[1, 2, 3, 4, 5, 6].map((id) => trip(id, 'UPCOMING', `2027-02-0${id}`)));

    expect(otherTripIds()).toEqual([2, 3, 4, 5]);
    expect(query('a[href="/my-trips"]')).not.toBeNull();
  });

  it('puts the other trips in two columns, but a single one in the whole row', () => {
    const columns = () =>
      query('a[href="/trips/2"]')!.closest('ul')!.classList.contains('lg:grid-cols-2');
    const [first, second, third] = [1, 2, 3].map((id) => trip(id, 'UPCOMING', `2027-02-0${id}`));
    loadTrips(first, second);
    expect(columns()).toBeFalse();

    TestBed.inject(TripService).addTrip(third);
    update();
    expect(columns()).toBeTrue();
  });

  it('hides the other trips when there is only one trip', () => {
    loadTrips(trip(1, 'UPCOMING', '2027-02-11'));
    expect(host.textContent).not.toContain('HOME.OTHER_TRIPS');
  });

  it('shows the plan when the details arrive', () => {
    const next = trip(1, 'UPCOMING', '2027-02-11', '2027-02-12');
    loadTrips(next);
    expect(heroTitle()).toBe('Trip 1');
    expect(query('app-day-plan [data-skeleton]')).not.toBeNull();

    detailRequest(1).flush(detail(next, 'Museum'));
    update();

    expect(planText()).toContain('Museum');
    expect(dayCards().length).toBe(2);
  });

  it('chooses a day, opens it from the button, and goes back to the whole trip', () => {
    const next = trip(1, 'UPCOMING', '2027-02-11', '2027-02-12');
    loadTrips(next);
    detailRequest(1).flush(detail(next, 'Museum'));
    update();
    expect(openLink()).toBe('/trips/1');
    expect(pressed()).toEqual([false, false]);

    dayCards()[0].click();
    update();
    expect(pressed()).toEqual([true, false]);
    expect(openLink()).toBe('/trips/1?day=10');
    // The activity of that day has no coordinates
    expect(query('app-next-trip [role="status"]')!.textContent).toContain('NO_LOCATIONS');

    // Nobody has added the second day yet, so there is no day to open
    dayCards()[1].click();
    update();
    expect(pressed()).toEqual([false, true]);
    expect(openLink()).toBe('/trips/1');
    expect(query('app-next-trip [role="status"]')!.textContent).toContain('NOTHING_PLANNED');

    dayCards()[1].click();
    update();
    expect(pressed()).toEqual([false, false]);
    expect(query('app-next-trip [role="status"]')!.textContent!.trim()).toBe('');
  });

  it('forgets the chosen day when the next trip changes', () => {
    const first = trip(1, 'UPCOMING', '2027-02-11');
    const sooner = trip(2, 'UPCOMING', '2027-01-05');
    loadTrips(first);
    detailRequest(1).flush(detail(first, 'Museum'));
    update();
    dayCards()[0].click();
    update();

    TestBed.inject(TripService).addTrip(sooner);
    update();
    detailRequest(2).flush(detail(sooner, 'Harbour'));
    update();

    expect(pressed()).toEqual([false]);
    expect(openLink()).toBe('/trips/2');
  });

  it('keeps the next trip when its details fail, and can try again', () => {
    const next = trip(1, 'UPCOMING', '2027-02-11');
    loadTrips(next);

    for (let attempt = 0; attempt < 2; attempt++) {
      detailRequest(1).flush(null, { status: 500, statusText: 'Server Error' });
      update();
      expect(heroTitle()).toBe('Trip 1');
      expect(planText()).toContain('HOME.DAY_PLAN.ERROR');

      query('app-day-plan button')!.click();
      update();
      expect(query('app-day-plan [data-skeleton]')).not.toBeNull();
    }

    detailRequest(1).flush(detail(next, 'Museum'));
    update();
    expect(planText()).toContain('Museum');
  });

  it('never shows the plan of the previous trip for a new one', () => {
    const first = trip(1, 'UPCOMING', '2027-02-11');
    const sooner = trip(2, 'UPCOMING', '2027-01-05');
    loadTrips(first);
    detailRequest(1).flush(detail(first, 'Museum'));
    update();

    TestBed.inject(TripService).addTrip(sooner);
    // Before the new request has even started
    expect(fixture.componentInstance.nextTripDetail()).toBeNull();
    update();
    expect(heroTitle()).toBe('Trip 2');
    expect(planText()).not.toContain('Museum');

    detailRequest(2).flush(detail(sooner, 'Harbour'));
    update();
    expect(planText()).toContain('Harbour');
  });

  it('cancels the request of the previous trip', () => {
    loadTrips(trip(1, 'UPCOMING', '2027-02-11'));
    const old = detailRequest(1);

    TestBed.inject(TripService).addTrip(trip(2, 'UPCOMING', '2027-01-05'));
    update();

    expect(old.cancelled).toBeTrue();
    detailRequest(2);
  });

  it('does not use an old list when loading the trips again fails', () => {
    const next = trip(1, 'UPCOMING', '2027-02-11');
    loadTrips(next);
    detailRequest(1).flush(detail(next, 'Museum'));
    update();

    fixture.componentInstance.retryLoadTrips();
    update();
    http
      .expectOne(`${environment.apiUrl}/trips`)
      .flush(null, { status: 500, statusText: 'Server Error' });
    update();

    http.expectNone(`${environment.apiUrl}/trips/1`);
    expect(host.textContent).not.toContain('HOME.CREATE_NEW_TRIP');
  });

  it('can load the trips again after an error', () => {
    http
      .expectOne(`${environment.apiUrl}/trips`)
      .flush(null, { status: 500, statusText: 'Server Error' });
    update();
    expect(host.textContent).toContain('HOME.ERROR_LOADING_TRIPS');

    fixture.componentInstance.retryLoadTrips();
    loadTrips(trip(1, 'UPCOMING', '2027-02-11'));
    expect(heroTitle()).toBe('Trip 1');
  });
});
