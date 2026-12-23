import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TranslateModule } from '@ngx-translate/core';
import { environment } from '../../../../environments/environment';
import { User } from '../../../core/models/user.model';
import { UserService } from '../../../core/services/user.service';
import { ToastService } from '../../../shared/services/toast.service';
import { ProfileNameComponent } from './profile-name.component';

const ana = { id: 1, fullName: 'Ana Kovač', email: 'ana@example.com' } as User;

describe('ProfileNameComponent', () => {
  let fixture: ComponentFixture<ProfileNameComponent>;
  let host: HTMLElement;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [ProfileNameComponent, TranslateModule.forRoot()],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    TestBed.inject(UserService).setCurrentUser(ana);
    fixture = TestBed.createComponent(ProfileNameComponent);
    host = fixture.nativeElement;
    document.body.appendChild(host);
    fixture.autoDetectChanges();
  });

  afterEach(() => http.verify());

  const pencil = () =>
    host.querySelector<HTMLButtonElement>('button[aria-label="PROFILE.NAME.EDIT"]');
  const field = () => host.querySelector<HTMLInputElement>('input');
  const button = (label: string) =>
    Array.from(host.querySelectorAll('button')).find((b) => b.textContent!.includes(label))!;
  const edit = () => {
    pencil()!.click();
    fixture.detectChanges();
  };
  const type = (value: string) => {
    field()!.value = value;
    field()!.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  };
  const submit = () => {
    host.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    fixture.detectChanges();
  };
  const saveRequest = () => http.expectOne(`${environment.apiUrl}/users/me/name`);
  const expectClosed = (name: string) => {
    expect(field()).toBeNull();
    expect(host.querySelector('h1')!.textContent!.trim()).toBe(name);
    expect(document.activeElement).toBe(pencil());
  };

  it('opens a labelled field with the name selected', () => {
    expect(host.textContent).toContain('ana@example.com');
    edit();
    expect(field()!.value).toBe('Ana Kovač');
    expect(field()!.labels![0].textContent!.trim()).toBe('PROFILE.NAME.LABEL');
    expect(document.activeElement).toBe(field());
    expect([field()!.selectionStart, field()!.selectionEnd]).toEqual([0, 9]);
    expect(pencil()).toBeNull();
  });

  it('does not save a name of spaces', () => {
    edit();
    type('   ');
    expect(host.textContent).not.toContain('PROFILE.NAME.REQUIRED');

    submit();
    http.expectNone(() => true);
    expect(host.textContent).toContain('PROFILE.NAME.REQUIRED');
    expect(field()!.getAttribute('aria-invalid')).toBe('true');
    expect(document.getElementById(field()!.getAttribute('aria-describedby')!)!.textContent)
      .toContain('PROFILE.NAME.REQUIRED');
    expect(document.activeElement).toBe(field());
    expect(host.querySelector('#profile-name-error')!.getAttribute('role')).toBe('alert');

    type('A');
    expect(host.textContent).toContain('PROFILE.NAME.TOO_SHORT');
    type('a'.repeat(101));
    expect(host.textContent).toContain('PROFILE.NAME.TOO_LONG');
    type('Ana');
    expect(field()!.hasAttribute('aria-invalid')).toBeFalse();
  });

  it('saves the name without the spaces around it', () => {
    const show = spyOn(TestBed.inject(ToastService), 'show');
    edit();
    type(' Ana Horvat ');
    submit();
    expect(fixture.componentInstance.busy()).toBeTrue();
    expect(button('PROFILE.SAVE').disabled).toBeTrue();
    expect(button('PROFILE.CANCEL').disabled).toBeTrue();

    const { request } = saveRequestWith({ ...ana, fullName: 'Ana Horvat' });
    expect(request.body).toEqual({ fullName: 'Ana Horvat' });
    expect(fixture.componentInstance.busy()).toBeFalse();
    expectClosed('Ana Horvat');
    expect(show).toHaveBeenCalledOnceWith({ message: 'PROFILE.NAME.SUCCESS', type: 'success' });
  });

  const saveRequestWith = (user: User) => {
    const request = saveRequest();
    request.flush(user);
    fixture.detectChanges();
    return request;
  };

  it('sends one request when the form is submitted twice', () => {
    edit();
    submit();
    submit();
    // expectOne would fail on a second request
    expect(saveRequestWith(ana).request.method).toBe('PUT');
  });

  it('stays open with the text when the server fails', () => {
    edit();
    type('Ana Horvat');
    submit();
    saveRequest().flush(null, { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();

    expect(field()!.value).toBe('Ana Horvat');
    expect(host.querySelector('[role="alert"]')!.textContent).toContain('PROFILE.NAME.ERROR');
    expect(fixture.componentInstance.busy()).toBeFalse();
    expect(button('PROFILE.SAVE').disabled).toBeFalse();

    submit();
    expect(host.querySelector('[role="alert"]')).toBeNull();
    saveRequestWith(ana);
  });

  it('gives up with the button and with Escape', () => {
    edit();
    type('Somebody');
    button('PROFILE.CANCEL').click();
    fixture.detectChanges();
    expectClosed('Ana Kovač');

    edit();
    expect(field()!.value).toBe('Ana Kovač');
    type('Somebody');
    field()!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    fixture.detectChanges();
    expectClosed('Ana Kovač');
  });

  it('does not give up while it is saving', () => {
    edit();
    submit();
    field()!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    fixture.detectChanges();
    expect(field()).not.toBeNull();
    saveRequestWith(ana);
  });

  it('waits while the other part of the page is saving', () => {
    edit();
    type('Ana Horvat');
    TestBed.inject(UserService).updatePreferences({ interests: [] }).subscribe();
    fixture.detectChanges();
    expect(button('PROFILE.SAVE').disabled).toBeTrue();
    expect(button('PROFILE.CANCEL').disabled).toBeFalse();
    expect(field()!.value).toBe('Ana Horvat');
    submit();
    http.expectNone(`${environment.apiUrl}/users/me/name`);

    http.expectOne(`${environment.apiUrl}/users/me/preferences`).flush(ana);
    fixture.detectChanges();
    expect(button('PROFILE.SAVE').disabled).toBeFalse();
    expect(field()!.value).toBe('Ana Horvat');
  });

  it('leaves the focus alone when the user has moved on', () => {
    const other = document.body.appendChild(document.createElement('button'));
    edit();
    submit();
    other.focus();
    saveRequestWith(ana);
    expect(field()).toBeNull();
    expect(document.activeElement).toBe(other);
    other.remove();
  });

  it('finishes saving after the user has left the page', () => {
    const show = spyOn(TestBed.inject(ToastService), 'show');
    edit();
    submit();
    fixture.destroy();
    saveRequest().flush({ ...ana, fullName: 'Ana Horvat' });
    expect(TestBed.inject(UserService).currentUser()!.fullName).toBe('Ana Horvat');
    expect(show).toHaveBeenCalledTimes(1);
  });
});
