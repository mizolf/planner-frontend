import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { environment } from '../../../environments/environment';
import { User } from '../../core/models/user.model';
import { ActivityFeedService } from '../../core/services/activity-feed.service';
import { InviteService } from '../../core/services/invite.service';
import { TripService } from '../../core/services/trip.service';
import { UserService } from '../../core/services/user.service';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  let auth: AuthService;
  let users: UserService;
  let invites: InviteService;
  let feed: ActivityFeedService;
  let trips: TripService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    auth = TestBed.inject(AuthService);
    users = TestBed.inject(UserService);
    invites = TestBed.inject(InviteService);
    feed = TestBed.inject(ActivityFeedService);
    trips = TestBed.inject(TripService);
    http = TestBed.inject(HttpTestingController);
  });

  const invitesRequest = () => http.expectOne(`${environment.apiUrl}/me/invites`);
  const feedRequest = () => http.expectOne((req) => req.url === `${environment.apiUrl}/activity-feed`);

  it('forgets the user and their notifications when the token is cleared', () => {
    users.setCurrentUser({ id: 1, fullName: 'Ana' } as unknown as User);
    invites.loadMyInvites();
    invitesRequest().flush([{ id: 1 }]);
    feed.loadRecentActivities();
    feedRequest().flush({ content: [{ id: 1 }] });
    expect(invites.pendingCount()).toBe(1);
    expect(feed.activities().length).toBe(1);

    auth.clearToken();

    expect(users.currentUser()).toBeNull();
    expect(invites.pendingCount()).toBe(0);
    expect(feed.activities()).toEqual([]);
  });

  it('forgets that loading the previous user failed', () => {
    users.loadCurrentUser();
    http
      .expectOne(`${environment.apiUrl}/users/me`)
      .flush(null, { status: 500, statusText: 'Server Error' });
    expect(users.error()).not.toBeNull();

    auth.clearToken();
    expect(users.error()).toBeNull();
  });

  it('drops answers that were still on their way for the previous user', () => {
    invites.loadMyInvites();
    feed.loadRecentActivities();
    users.loadCurrentUser();
    trips.loadTrips();

    auth.clearToken();

    expect(http.expectOne(`${environment.apiUrl}/users/me`).cancelled).toBeTrue();
    expect(http.expectOne(`${environment.apiUrl}/trips`).cancelled).toBeTrue();
    expect(invitesRequest().cancelled).toBeTrue();
    expect(feedRequest().cancelled).toBeTrue();
    expect(invites.loading()).toBeFalse();
    expect(feed.loading()).toBeFalse();
  });
});
