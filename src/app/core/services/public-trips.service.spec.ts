import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { environment } from '../../../environments/environment';
import { PublicTripsService } from './public-trips.service';

describe('PublicTripsService', () => {
  let service: PublicTripsService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(PublicTripsService);
    http = TestBed.inject(HttpTestingController);
  });

  const request = (id: number) => http.expectOne(`${environment.apiUrl}/trips/public/${id}`);

  it('forgets a trip that is no longer wanted', () => {
    service.loadPublicTrip(1);
    const first = request(1);
    service.loadPublicTrip(2);

    expect(first.cancelled).toBeTrue();
    request(2).flush({ id: 2 });
    expect(service.detail()?.id).toBe(2);
  });

  it('forgets it when the window is closed', () => {
    service.loadPublicTrip(1);
    const first = request(1);
    service.clearDetail();

    expect(first.cancelled).toBeTrue();
    expect(service.detailLoading()).toBeFalse();
  });
});
