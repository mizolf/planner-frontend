import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { environment } from '../../../environments/environment';
import { ActivityFeedService } from './activity-feed.service';

describe('ActivityFeedService', () => {
  let service: ActivityFeedService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(ActivityFeedService);
    http = TestBed.inject(HttpTestingController);
  });

  const request = () => http.expectOne((req) => req.url === `${environment.apiUrl}/activity-feed`);

  it('keeps the old list when loading it again fails', () => {
    service.loadRecentActivities();
    request().flush({ content: [{ id: 1 }] });

    service.loadRecentActivities();
    request().flush(null, { status: 500, statusText: 'Server Error' });
    expect(service.activities().length).toBe(1);
    expect(service.error()).not.toBeNull();
  });

  it('uses only the newest of two loads', () => {
    service.loadRecentActivities();
    const old = request();
    service.loadRecentActivities();

    expect(old.cancelled).toBeTrue();
    request().flush({ content: [{ id: 2 }] });
    expect(service.activities().map((item) => item.id)).toEqual([2]);
    expect(service.loading()).toBeFalse();
  });
});
