import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { environment } from '../../../environments/environment';
import { User } from '../models/user.model';
import { ActivityFeedService } from './activity-feed.service';
import { NotificationsService } from './notifications.service';
import { UserService } from './user.service';

const ME = 901;
const OTHER = 902;

describe('NotificationsService', () => {
  let service: NotificationsService;
  let http: HttpTestingController;

  const forget = () =>
    [ME, OTHER].forEach((id) => localStorage.removeItem(`notifications_seen_at:${id}`));

  beforeEach(() => {
    forget();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(NotificationsService);
    http = TestBed.inject(HttpTestingController);
    logIn(ME);
  });

  afterEach(forget);

  const logIn = (id: number) =>
    TestBed.inject(UserService).setCurrentUser({ id } as unknown as User);
  const event = (actorId: number | null, createdAt: string, eventType = 'ACTIVITY_ADDED') => ({
    id: 1,
    actorId,
    createdAt,
    eventType,
  });
  const load = (...content: ReturnType<typeof event>[]) => {
    TestBed.inject(ActivityFeedService).loadRecentActivities();
    http.expectOne((req) => req.url === `${environment.apiUrl}/activity-feed`).flush({ content });
  };

  it('reports only what other people did', () => {
    load(event(ME, '2026-12-19T10:00:00Z'));
    expect(service.hasNewActivity()).toBeFalse();

    load(event(OTHER, '2026-12-19T10:00:00Z'));
    expect(service.hasNewActivity()).toBeTrue();
  });

  it('counts a deleted user as another person', () => {
    load(event(null, '2026-12-19T10:00:00Z'));
    expect(service.hasNewActivity()).toBeTrue();
  });

  it('ignores events that the feed does not show', () => {
    load(event(OTHER, '2026-12-19T10:00:00Z', 'INVITE_DECLINED'));
    expect(service.hasNewActivity()).toBeFalse();
  });

  it('is quiet after everything was seen, until something newer comes', () => {
    load(event(OTHER, '2026-12-19T10:00:00Z'));
    service.markSeen();
    expect(service.hasNewActivity()).toBeFalse();

    // The backend leaves out zeros, so the texts cannot be compared: "00.5Z" < "00Z"
    load(event(OTHER, '2026-12-19T10:00:00.5Z'));
    expect(service.hasNewActivity()).toBeTrue();
  });

  it('remembers separately for each user', () => {
    load(event(null, '2026-12-19T10:00:00Z'));
    service.markSeen();

    logIn(OTHER);
    expect(service.hasNewActivity()).toBeTrue();
    logIn(ME);
    expect(service.hasNewActivity()).toBeFalse();
  });
});
