import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../environments/environment';
import { User } from '../models/user.model';
import { UserService } from './user.service';

describe('UserService', () => {
  let service: UserService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(UserService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('saves a new name and keeps the user from the answer', () => {
    const saved = { id: 1, fullName: 'Ana', preferredInterests: ['FOOD'] } as User;
    service.setCurrentUser({ id: 1, fullName: 'Ana Horvat' } as User);

    service.updateName({ fullName: 'Ana' }).subscribe();
    const request = http.expectOne(`${environment.apiUrl}/users/me/name`);
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual({ fullName: 'Ana' });
    expect(service.currentUser()!.fullName).toBe('Ana Horvat');

    request.flush(saved);
    expect(service.currentUser()).toEqual(saved);
  });

  it('does not bring back a user who has logged out in the meantime', () => {
    const ana = { id: 1, fullName: 'Ana' } as User;
    const saves = [
      () => service.updateName({ fullName: 'Ana' }),
      () => service.updatePreferences({ interests: [] }),
      () => service.completeOnboarding(),
    ];
    for (const save of saves) {
      service.setCurrentUser(ana);
      save().subscribe();
      service.clearCurrentUser();
      http.expectOne(() => true).flush(ana);
      expect(service.currentUser()).toBeNull();

      service.setCurrentUser(ana);
      save().subscribe();
      service.setCurrentUser({ id: 2, fullName: 'Ivan' } as User);
      http.expectOne(() => true).flush(ana);
      expect(service.currentUser()!.id).toBe(2);
    }
  });

  it('says that it is saving until the answer comes, also a bad one', () => {
    service.setCurrentUser({ id: 1 } as User);
    expect(service.saving()).toBeFalse();
    service.updateName({ fullName: 'Ana' }).subscribe();
    expect(service.saving()).toBeTrue();
    http.expectOne(() => true).flush({ id: 1 });
    expect(service.saving()).toBeFalse();

    service.updatePreferences({ interests: [] }).subscribe({ error: () => {} });
    expect(service.saving()).toBeTrue();
    http.expectOne(() => true).flush(null, { status: 500, statusText: 'Server Error' });
    expect(service.saving()).toBeFalse();
  });
});
