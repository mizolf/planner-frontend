import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TranslateModule } from '@ngx-translate/core';
import { environment } from '../../../../environments/environment';
import { Interest } from '../../../core/models/trip.model';
import { User } from '../../../core/models/user.model';
import { UserService } from '../../../core/services/user.service';
import { ToastService } from '../../../shared/services/toast.service';
import { ProfileInterestsComponent } from './profile-interests.component';

const user = (...preferredInterests: Interest[]) => ({ id: 1, preferredInterests }) as User;

describe('ProfileInterestsComponent', () => {
  let fixture: ComponentFixture<ProfileInterestsComponent>;
  let host: HTMLElement;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [ProfileInterestsComponent, TranslateModule.forRoot()],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  const create = (...interests: Interest[]) => {
    TestBed.inject(UserService).setCurrentUser(user(...interests));
    fixture = TestBed.createComponent(ProfileInterestsComponent);
    host = fixture.nativeElement;
    document.body.appendChild(host);
    fixture.autoDetectChanges();
  };
  const button = (text: string) =>
    Array.from(host.querySelectorAll('button')).find((b) => b.textContent!.includes(text));
  const click = (text: string) => {
    button(text)!.click();
    fixture.detectChanges();
  };
  const toggle = (interest: Interest) => click(`TRIPS.INTERESTS.${interest}`);
  const interestsIn = (selector: string) =>
    Array.from(host.querySelectorAll(selector)).map(
      (el) => el.textContent!.match(/TRIPS\.INTERESTS\.([A-Z]+)/)![1],
    );
  const shown = () => interestsIn('li');
  const pressed = () => interestsIn('button[aria-pressed="true"]');
  const save = () => {
    click('PROFILE.SAVE');
    return http.expectOne(`${environment.apiUrl}/users/me/preferences`);
  };

  it('shows the interests in the common order', () => {
    create('HISTORY', 'FOOD', 'NATURE');
    expect(shown()).toEqual(['FOOD', 'NATURE', 'HISTORY']);
    expect(host.textContent).toContain('PROFILE.INTERESTS.WHY');
    expect(button('PROFILE.EDIT')!.getAttribute('aria-label')).toBe('PROFILE.INTERESTS.EDIT');
  });

  it('invites to choose when there are none', () => {
    create();
    expect(host.textContent).toContain('PROFILE.INTERESTS.EMPTY');
    expect(button('PROFILE.INTERESTS.CHOOSE')).toBeDefined();
    expect(button('PROFILE.EDIT')).toBeUndefined();
  });

  it('goes back to the saved choice when the user gives up', () => {
    create('FOOD');
    click('PROFILE.EDIT');
    expect(document.activeElement).toBe(button('TRIPS.INTERESTS.CULTURE')!);
    toggle('NATURE');
    toggle('FOOD');
    click('PROFILE.CANCEL');
    expect(shown()).toEqual(['FOOD']);
    expect(document.activeElement).toBe(button('PROFILE.EDIT')!);

    click('PROFILE.EDIT');
    expect(pressed()).toEqual(['FOOD']);
    toggle('NATURE');
    button('TRIPS.INTERESTS.NATURE')!.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
    );
    fixture.detectChanges();
    expect(shown()).toEqual(['FOOD']);
  });

  it('saves the choice', () => {
    const show = spyOn(TestBed.inject(ToastService), 'show');
    create('FOOD');
    click('PROFILE.EDIT');
    toggle('NATURE');
    const request = save();
    expect(request.request.body).toEqual({ interests: ['FOOD', 'NATURE'] });
    expect(fixture.componentInstance.busy()).toBeTrue();
    expect(button('PROFILE.SAVE')!.disabled).toBeTrue();
    expect(button('PROFILE.CANCEL')!.disabled).toBeTrue();

    request.flush(user('FOOD', 'NATURE'));
    fixture.detectChanges();
    expect(shown()).toEqual(['FOOD', 'NATURE']);
    expect(fixture.componentInstance.busy()).toBeFalse();
    expect(document.activeElement).toBe(button('PROFILE.EDIT')!);
    expect(show).toHaveBeenCalledOnceWith({
      message: 'PROFILE.INTERESTS.SUCCESS',
      type: 'success',
    });
  });

  it('can save no interests at all', () => {
    create('FOOD');
    click('PROFILE.EDIT');
    toggle('FOOD');
    const request = save();
    expect(request.request.body).toEqual({ interests: [] });
    request.flush(user());
    fixture.detectChanges();
    expect(document.activeElement).toBe(button('PROFILE.INTERESTS.CHOOSE')!);
  });

  it('keeps the choice when the server fails', () => {
    create('FOOD');
    click('PROFILE.EDIT');
    toggle('NATURE');
    save().flush(null, { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();
    expect(pressed()).toEqual(['FOOD', 'NATURE']);
    expect(host.querySelector('[role="alert"]')!.textContent).toContain('PROFILE.INTERESTS.ERROR');
    expect(fixture.componentInstance.busy()).toBeFalse();
  });

  it('waits while the other part of the page is saving', () => {
    create('FOOD');
    click('PROFILE.EDIT');
    toggle('NATURE');
    TestBed.inject(UserService).updateName({ fullName: 'Ana' }).subscribe();
    fixture.detectChanges();
    expect(button('PROFILE.SAVE')!.disabled).toBeTrue();
    expect(button('PROFILE.CANCEL')!.disabled).toBeFalse();
    expect(pressed()).toEqual(['FOOD', 'NATURE']);
    http.expectOne(`${environment.apiUrl}/users/me/name`).flush(user('FOOD'));
  });

  it('leaves the focus alone when the user has moved on', () => {
    const other = document.body.appendChild(document.createElement('button'));
    create('FOOD');
    click('PROFILE.EDIT');
    const request = save();
    other.focus();
    request.flush(user('FOOD'));
    fixture.detectChanges();
    expect(shown()).toEqual(['FOOD']);
    expect(document.activeElement).toBe(other);
    other.remove();
  });

  it('finishes saving after the user has left the page', () => {
    create('FOOD');
    click('PROFILE.EDIT');
    const request = save();
    fixture.destroy();
    request.flush(user('NATURE'));
    expect(TestBed.inject(UserService).currentUser()!.preferredInterests).toEqual(['NATURE']);
  });
});
