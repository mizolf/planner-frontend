import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { of, throwError } from 'rxjs';
import { AuthService } from '../../../auth/services/auth.service';
import { User } from '../../../core/models/user.model';
import { LanguageService } from '../../../core/services/language.service';
import { UserService } from '../../../core/services/user.service';
import { ProfileMenuComponent } from './profile-menu.component';

@Component({ standalone: true, template: '' })
class EmptyPageComponent {}

describe('ProfileMenuComponent', () => {
  let fixture: ComponentFixture<ProfileMenuComponent>;
  let host: HTMLElement;
  let storedLang: string | null;

  beforeEach(() => {
    storedLang = localStorage.getItem('lang');
    TestBed.configureTestingModule({
      imports: [ProfileMenuComponent, TranslateModule.forRoot()],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([{ path: '**', component: EmptyPageComponent }]),
      ],
    });
    fixture = TestBed.createComponent(ProfileMenuComponent);
    host = fixture.nativeElement;
    fixture.detectChanges();
  });

  afterEach(() => {
    if (storedLang === null) localStorage.removeItem('lang');
    else localStorage.setItem('lang', storedLang);
  });

  const avatar = () => host.querySelector<HTMLButtonElement>('[data-avatar]')!;
  const menu = () => host.querySelector<HTMLElement>('#profile-menu');
  const button = (text: string) =>
    Array.from(host.querySelectorAll('button')).find((b) => b.textContent!.includes(text))!;
  const open = () => {
    avatar().click();
    fixture.detectChanges();
    expect(menu()).not.toBeNull();
  };
  const pressEscape = () => {
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    fixture.detectChanges();
  };
  const leaveTo = (relatedTarget: Element | null) => {
    button('HR').dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget }));
    fixture.detectChanges();
  };

  it('opens from the avatar', () => {
    const opened = jasmine.createSpy('opened');
    fixture.componentInstance.opened.subscribe(opened);
    expect(menu()).toBeNull();
    expect(avatar().getAttribute('aria-expanded')).toBe('false');
    expect(avatar().getAttribute('aria-label')).toBe('NAVBAR.USER_MENU_ARIA');

    open();
    expect(avatar().getAttribute('aria-expanded')).toBe('true');
    expect(avatar().getAttribute('aria-controls')).toBe('profile-menu');
    expect(avatar().hasAttribute('aria-haspopup')).toBeFalse();
    expect(opened).toHaveBeenCalledTimes(1);

    avatar().click();
    fixture.detectChanges();
    expect(menu()).toBeNull();
    expect(opened).toHaveBeenCalledTimes(1);
  });

  it('closes with Escape and gives the focus back', () => {
    open();
    button('HR').focus();
    pressEscape();
    expect(menu()).toBeNull();
    expect(document.activeElement).toBe(avatar());
  });

  it('leaves the focus alone on Escape while it is closed', () => {
    pressEscape();
    expect(document.activeElement).not.toBe(avatar());
  });

  it('closes with a click outside', () => {
    open();
    host.querySelector<HTMLElement>('[data-backdrop]')!.click();
    fixture.detectChanges();
    expect(menu()).toBeNull();
  });

  it('closes when the page changes, and for a link to the same page', async () => {
    const router = TestBed.inject(Router);
    for (const _ of ['another page', 'the same page']) {
      open();
      await router.navigateByUrl('/profile');
      fixture.detectChanges();
      expect(menu()).toBeNull();
    }
  });

  it('closes when the focus moves out of it', () => {
    open();
    leaveTo(avatar());
    expect(menu()).withContext('focus is on the avatar').not.toBeNull();
    // Safari does not focus a button on click, so the focus goes nowhere
    leaveTo(null);
    expect(menu()).withContext('focus is nowhere').not.toBeNull();
    leaveTo(document.body);
    expect(menu()).toBeNull();
  });

  it('changes the language and stays open', () => {
    const use = spyOn(TestBed.inject(LanguageService), 'use').and.callThrough();
    open();
    expect(button('HR').getAttribute('aria-pressed')).toBe('false');
    expect(button('EN').getAttribute('aria-pressed')).toBe('true');

    button('HR').click();
    fixture.detectChanges();
    expect(use).toHaveBeenCalledOnceWith('hr');
    expect(button('HR').getAttribute('aria-pressed')).toBe('true');
    expect(button('EN').getAttribute('aria-pressed')).toBe('false');
    expect(menu()).not.toBeNull();
  });

  it('shows who is signed in once the user has loaded', () => {
    open();
    expect(host.querySelector('[data-identity]')).toBeNull();
    expect(avatar().textContent!.trim()).toBe('?');

    TestBed.inject(UserService).setCurrentUser({
      fullName: 'Ana Marija Horvat',
      email: 'ana@example.com',
    } as User);
    fixture.detectChanges();
    const identity = host.querySelector('[data-identity]')!.textContent!;
    expect(identity).toContain('Ana Marija Horvat');
    expect(identity).toContain('ana@example.com');
    expect(avatar().textContent!.trim()).toBe('AM');
  });

  it('marks the avatar on an account page', () => {
    expect(avatar().querySelector('.ring-primary')).toBeNull();
    fixture.componentRef.setInput('accountPage', true);
    fixture.detectChanges();
    expect(avatar().querySelector('.ring-primary')).not.toBeNull();
  });

  it('logs out, also when the request fails', () => {
    const auth = TestBed.inject(AuthService);
    const logout = spyOn(auth, 'logout').and.returnValue(of(''));
    const forceLogout = spyOn(auth, 'forceLogout');
    open();
    button('NAV.LOGOUT').click();
    fixture.detectChanges();
    expect(logout).toHaveBeenCalledTimes(1);
    expect(forceLogout).not.toHaveBeenCalled();
    expect(menu()).toBeNull();

    logout.and.returnValue(throwError(() => new Error('offline')));
    open();
    button('NAV.LOGOUT').click();
    expect(forceLogout).toHaveBeenCalledTimes(1);
  });
});
