import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import {
  ComponentFixture,
  DeferBlockBehavior,
  DeferBlockState,
  TestBed,
} from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import * as L from 'leaflet';
import { environment } from '../../../environments/environment';
import { TripResponse } from '../../core/models/trip.model';
import { User } from '../../core/models/user.model';
import { TripService } from '../../core/services/trip.service';
import { UserService } from '../../core/services/user.service';
import { ProfilePageComponent } from './profile-page.component';
import { VisitedListComponent } from './visited-list/visited-list.component';
import { VisitedMapComponent } from './visited-map/visited-map.component';

const trip = (id: number, destination: string, startDate: string, endDate: string) =>
  ({
    id,
    name: `Trip ${id}`,
    destination,
    latitude: null,
    longitude: null,
    startDate,
    endDate,
    status: 'COMPLETED',
  }) as TripResponse;

const ROME_OLD = trip(1, 'Rim, Italija', '2023-03-02', '2023-03-05');
const ROME_NEW = trip(2, 'Rim, Italija', '2025-10-16', '2025-10-19');
const PRAGUE = trip(3, 'Prag, Češka', '2026-05-08', '2026-05-10');

describe('ProfilePageComponent', () => {
  let fixture: ComponentFixture<ProfilePageComponent>;
  let host: HTMLElement;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [ProfilePageComponent, TranslateModule.forRoot()],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
      deferBlockBehavior: DeferBlockBehavior.Manual,
    });
    http = TestBed.inject(HttpTestingController);
    TestBed.inject(UserService).setCurrentUser({
      id: 1,
      fullName: 'Ana Marija Horvat',
      email: 'ana@example.com',
      preferredInterests: ['FOOD'],
    } as User);
    fixture = TestBed.createComponent(ProfilePageComponent);
    host = fixture.nativeElement;
    fixture.detectChanges();
  });

  const listRequest = () => http.expectOne(`${environment.apiUrl}/trips`);
  const loadTrips = (...trips: TripResponse[]) => {
    listRequest().flush(trips);
    fixture.detectChanges();
  };
  const query = (selector: string) => host.querySelector<HTMLElement>(selector);
  const placesLinks = () =>
    Array.from(host.querySelectorAll('[data-places] a')).map((a) => a.getAttribute('href'));
  const expectPersonalParts = () => {
    expect(query('app-profile-name')!.textContent).toContain('Ana Marija Horvat');
    expect(query('app-profile-interests')!.textContent).toContain('TRIPS.INTERESTS.FOOD');
  };

  it('shows who the user is and the way to the settings', () => {
    loadTrips();
    expectPersonalParts();
    expect(query('[data-initials]')!.textContent!.trim()).toBe('AH');
    expect(query('a[href="/settings"]')!.getAttribute('aria-label')).toBe('NAV.SETTINGS');
  });

  it('shows a skeleton only for the places while the trips load', () => {
    expectPersonalParts();
    expect(query('[data-skeleton]')).not.toBeNull();
    expect(host.textContent).not.toContain('PROFILE.VISITED.EMPTY_TEXT');

    loadTrips(PRAGUE);
    expect(query('[data-skeleton]')).toBeNull();
    expect(query('app-visited-list')).not.toBeNull();
  });

  it('can load the trips again after an error', () => {
    listRequest().flush(null, { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();
    expectPersonalParts();
    expect(host.textContent).toContain('HOME.ERROR_LOADING_TRIPS');
    expect(query('dl')).toBeNull();

    Array.from(host.querySelectorAll('button'))
      .find((b) => b.textContent!.includes('HOME.RETRY'))!
      .click();
    loadTrips(PRAGUE);
    expect(query('app-visited-list')).not.toBeNull();
  });

  it('invites to the first trip', () => {
    loadTrips();
    expect(host.textContent).toContain('PROFILE.VISITED.EMPTY_TITLE');
    expect(host.textContent).toContain('PROFILE.VISITED.EMPTY_TEXT');
    expect(placesLinks()).toEqual(['/home']);
    expect(query('dl')).toBeNull();
  });

  it('explains the empty list while no trip has ended', () => {
    loadTrips({ ...PRAGUE, status: 'UPCOMING' });
    expect(host.textContent).not.toContain('PROFILE.VISITED.EMPTY_TITLE');
    expect(host.textContent).toContain('PROFILE.VISITED.EMPTY_TEXT');
    expect(placesLinks()).toEqual(['/my-trips']);
    expect(query('dl')).toBeNull();
  });

  it('counts trips, places and days', () => {
    loadTrips(ROME_OLD, ROME_NEW, PRAGUE);
    const numbers = Array.from(host.querySelectorAll('dd')).map((dd) => dd.textContent!.trim());
    expect(numbers).toEqual(['3', '2', '11']);
  });

  it('opens one place at a time and closes it again', () => {
    loadTrips(ROME_OLD, ROME_NEW, PRAGUE);
    const page = fixture.componentInstance;
    const [prague, rome] = Array.from(
      host.querySelectorAll<HTMLElement>('app-visited-list button'),
    );
    rome.click();
    fixture.detectChanges();
    expect(page.selectedKey()).toBe('rim, italija');
    expect(placesLinks()).toEqual(['/trips/2', '/trips/1']);

    prague.click();
    fixture.detectChanges();
    expect(placesLinks()).toEqual(['/trips/3']);

    page.toggle(page.selectedKey()!);
    expect(page.selectedKey()).toBeNull();
  });

  it('forgets the selected place when it is gone', () => {
    loadTrips(ROME_NEW, PRAGUE);
    fixture.componentInstance.toggle('rim, italija');
    TestBed.inject(TripService).refreshTrips();
    loadTrips(PRAGUE);
    expect(fixture.componentInstance.selectedKey()).toBeNull();
  });

  it('lets only one part save at a time', () => {
    loadTrips();
    const click = (selector: string) => {
      query(selector)!.click();
      fixture.detectChanges();
    };
    click('button[aria-label="PROFILE.NAME.EDIT"]');
    click('button[aria-label="PROFILE.INTERESTS.EDIT"]');
    const save = (part: string) => query(`${part} button[type="submit"]`) as HTMLButtonElement;
    save('app-profile-name').click();
    fixture.detectChanges();
    expect(save('app-profile-interests').disabled).toBeTrue();
  });

  describe('with a map', () => {
    const AT_ROME = { ...ROME_NEW, latitude: 41.9, longitude: 12.5 };

    beforeEach(() => {
      // No network: without WebGL the map uses image tiles, and those are left empty
      spyOn(HTMLCanvasElement.prototype, 'getContext').and.returnValue(null);
      spyOn(
        L.TileLayer.prototype as unknown as { createTile(): HTMLElement },
        'createTile',
      ).and.callFake(() => document.createElement('img'));
    });

    const showMap = async () => {
      const [block] = await fixture.getDeferBlocks();
      await block.render(DeferBlockState.Complete);
      return fixture.debugElement.query(By.directive(VisitedMapComponent))
        .componentInstance as VisitedMapComponent;
    };

    it('has no map when no place has a position', async () => {
      loadTrips(ROME_NEW, PRAGUE);
      expect(await fixture.getDeferBlocks()).toEqual([]);
      expect(query('[data-map]')).toBeNull();
      expect(query('app-visited-list')).not.toBeNull();
    });

    it('opens a place from the map and shows it in the list', async () => {
      loadTrips(AT_ROME, PRAGUE);
      const list: VisitedListComponent = fixture.debugElement.query(
        By.directive(VisitedListComponent),
      ).componentInstance;
      const reveal = spyOn(list, 'reveal');
      const map = await showMap();

      map.toggled.emit('rim, italija');
      fixture.detectChanges();
      expect(map.selectedKey()).toBe('rim, italija');
      expect(list.selectedKey()).toBe('rim, italija');
      expect(reveal).toHaveBeenCalledOnceWith('rim, italija');

      map.toggled.emit('rim, italija');
      fixture.detectChanges();
      expect(list.selectedKey()).toBeNull();
      expect(reveal).toHaveBeenCalledTimes(1);
    });

    it('closes the open place when the map shows everything', async () => {
      loadTrips(AT_ROME, PRAGUE);
      const map = await showMap();
      fixture.componentInstance.toggle('rim, italija');
      map.cleared.emit();
      expect(fixture.componentInstance.selectedKey()).toBeNull();
    });
  });
});
