import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { environment } from '../../../environments/environment';
import { TripResponse, TripStatus } from '../../core/models/trip.model';
import { TripService } from '../../core/services/trip.service';
import { MyTripsPageComponent } from './my-trips-page.component';

const trip = (id: number, status: TripStatus, startDate: string, endDate = startDate) =>
  ({
    id,
    name: `Trip ${id}`,
    destination: 'Oslo, Norway',
    startDate,
    endDate,
    status,
    imageUrl: null,
  }) as TripResponse;

describe('MyTripsPageComponent', () => {
  let fixture: ComponentFixture<MyTripsPageComponent>;
  let host: HTMLElement;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [MyTripsPageComponent, TranslateModule.forRoot()],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(MyTripsPageComponent);
    host = fixture.nativeElement;
    fixture.detectChanges();
  });

  const listRequest = () => http.expectOne(`${environment.apiUrl}/trips`);
  const loadTrips = (...trips: TripResponse[]) => {
    listRequest().flush(trips);
    fixture.detectChanges();
  };

  const query = (selector: string) => host.querySelector<HTMLElement>(selector);
  const links = (component: string) =>
    Array.from(host.querySelectorAll(`${component} a`)).map((a) => a.getAttribute('href'));
  const button = (label: string) =>
    Array.from(host.querySelectorAll('button')).find((b) => b.textContent!.includes(label));

  it('shows the running trip first', () => {
    loadTrips(
      trip(1, 'COMPLETED', '2025-01-10'),
      trip(2, 'UPCOMING', '2027-05-01'),
      trip(3, 'IN_PROGRESS', '2026-12-18'),
      trip(4, 'UPCOMING', '2027-02-11'),
    );

    expect(links('app-featured-trip')).toEqual(['/trips/3']);
    expect(links('app-trip-row')).toEqual(['/trips/4', '/trips/2']);
    expect(host.textContent).toContain('MY_TRIPS.NOW');
    expect(host.textContent).toContain('MY_TRIPS.SUMMARY.RETURN');
    expect(host.textContent).toContain('MY_TRIPS.SUMMARY.DEPARTURE');
  });

  it('lists completed trips from the newest', () => {
    loadTrips(
      trip(1, 'COMPLETED', '2025-01-10'),
      trip(2, 'UPCOMING', '2027-05-01'),
      trip(3, 'COMPLETED', '2026-03-10'),
    );

    expect(links('app-completed-trip')).toEqual(['/trips/3', '/trips/1']);
    expect(host.textContent).toContain('MY_TRIPS.NEXT');
    expect(host.textContent).not.toContain('MY_TRIPS.SUMMARY.RETURN');
  });

  it('invites to a new trip when all are completed', () => {
    loadTrips(trip(1, 'COMPLETED', '2025-01-10'));

    expect(query('app-featured-trip')).toBeNull();
    expect(host.textContent).toContain('HOME.ALL_COMPLETED.TITLE');
    expect(host.textContent).toContain('MY_TRIPS.SUBTITLE');
    expect(links('app-completed-trip')).toEqual(['/trips/1']);
  });

  it('says so when nothing else is planned', () => {
    loadTrips(trip(1, 'IN_PROGRESS', '2026-12-18'));

    expect(host.textContent).toContain('MY_TRIPS.NO_MORE_PLANS');
    expect(host.textContent).not.toContain('MY_TRIPS.SUMMARY.DEPARTURE');
    expect(host.textContent).not.toContain('MY_TRIPS.COMPLETED');
  });

  it('invites to the first trip when there are none', () => {
    loadTrips();

    expect(host.textContent).toContain('HOME.EMPTY.TITLE');
    expect(host.textContent).not.toContain('HOME.CREATE_NEW_TRIP');
  });

  it('offers a retry when the list fails', () => {
    listRequest().flush(null, { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();

    button('HOME.RETRY')!.click();
    loadTrips(trip(1, 'UPCOMING', '2027-02-11'));
    expect(links('app-featured-trip')).toEqual(['/trips/1']);
  });

  describe('search', () => {
    const searchField = () => host.querySelector<HTMLInputElement>('input[type=search]');
    const search = (text: string) => {
      searchField()!.value = text;
      searchField()!.dispatchEvent(new Event('input'));
      fixture.detectChanges();
    };
    const loadTwoTrips = () =>
      loadTrips(
        { ...trip(1, 'UPCOMING', '2027-02-11'), name: 'Alps' },
        { ...trip(2, 'COMPLETED', '2026-03-10'), name: 'Vienna' },
      );

    it('replaces the sections with the results', () => {
      loadTwoTrips();
      search('vienna');

      expect(links('app-trip-row')).toEqual(['/trips/2']);
      expect(query('app-featured-trip')).toBeNull();
      expect(query('app-completed-trip')).toBeNull();
      expect(query('[role="status"]')!.textContent).toContain('MY_TRIPS.RESULTS');
    });

    it('returns to the sections when the search is cleared', () => {
      loadTwoTrips();
      search('xyz');

      button('MY_TRIPS.CLEAR_SEARCH')!.click();
      fixture.detectChanges();

      expect(searchField()!.value).toBe('');
      expect(document.activeElement).toBe(searchField());
      expect(query('app-featured-trip')).not.toBeNull();
    });

    it('says when nothing matches', () => {
      loadTwoTrips();
      search('xyz');

      expect(query('[role="status"]')!.textContent).toContain('MY_TRIPS.NO_RESULTS');
      expect(query('app-trip-row')).toBeNull();
    });

    it('updates the results when the list changes', () => {
      loadTwoTrips();
      search('vienna');

      TestBed.inject(TripService).addTrip({
        ...trip(3, 'UPCOMING', '2027-06-01'),
        name: 'Vienna again',
      });
      fixture.detectChanges();

      expect(links('app-trip-row')).toEqual(['/trips/3', '/trips/2']);
    });

    it('hides the search without trips', () => {
      loadTrips();
      expect(searchField()).toBeNull();
    });
  });
});
