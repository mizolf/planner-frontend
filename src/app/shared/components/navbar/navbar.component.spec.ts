import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { environment } from '../../../../environments/environment';
import { InviteService } from '../../../core/services/invite.service';
import { NotificationsService } from '../../../core/services/notifications.service';
import { NavbarComponent } from './navbar.component';

@Component({ standalone: true, template: '' })
class EmptyPageComponent {}

describe('NavbarComponent', () => {
  const hasNewActivity = signal(false);
  let fixture: ComponentFixture<NavbarComponent>;
  let host: HTMLElement;

  beforeEach(() => {
    hasNewActivity.set(false);
    TestBed.configureTestingModule({
      imports: [NavbarComponent, TranslateModule.forRoot()],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([{ path: '**', component: EmptyPageComponent }]),
        { provide: NotificationsService, useValue: { hasNewActivity, markSeen: () => {} } },
      ],
    });
    fixture = TestBed.createComponent(NavbarComponent);
    host = fixture.nativeElement;
    fixture.detectChanges();
  });

  const bell = () => host.querySelector<HTMLButtonElement>('[aria-haspopup=dialog]')!;
  const openWindow = () => host.querySelector('app-notifications-window');

  it('shows the number of invites and a dot for new activity', () => {
    expect(bell().querySelector('[role=status]')).toBeNull();
    expect(bell().querySelector('[data-new-activity]')).toBeNull();
    expect(bell().getAttribute('aria-label')).toBe('NAVBAR.NOTIFICATIONS_ARIA');

    TestBed.inject(InviteService).loadMyInvites();
    TestBed.inject(HttpTestingController)
      .expectOne(`${environment.apiUrl}/me/invites`)
      .flush([{ id: 1 }, { id: 2 }]);
    hasNewActivity.set(true);
    fixture.detectChanges();

    expect(bell().querySelector('[role=status]')!.textContent!.trim()).toBe('2');
    expect(bell().querySelector('[data-new-activity]')).not.toBeNull();
    expect(bell().getAttribute('aria-label')).toBe('NAVBAR.NOTIFICATIONS_ARIA_NEW');
  });

  it('opens the window outside the bar and gives the focus back', () => {
    bell().click();
    fixture.detectChanges();
    TestBed.flushEffects();

    expect(openWindow()).not.toBeNull();
    expect(openWindow()!.closest('header, [data-tabs]')).toBeNull();
    expect(bell().getAttribute('aria-expanded')).toBe('true');
    expect(openWindow()!.contains(document.activeElement)).toBeTrue();

    openWindow()!.querySelector<HTMLButtonElement>('header button')!.click();
    fixture.detectChanges();
    expect(openWindow()).toBeNull();
    expect(document.activeElement).toBe(bell());
  });

  // On a small screen the window covers them, so the focus would be out of sight
  it('takes the tabs out of reach while the notifications are open', () => {
    const tabs = host.querySelector('[data-tabs]')!;
    expect(tabs.hasAttribute('inert')).toBeFalse();
    bell().click();
    fixture.detectChanges();
    expect(tabs.hasAttribute('inert')).toBeTrue();
    bell().click();
    fixture.detectChanges();
    expect(tabs.hasAttribute('inert')).toBeFalse();
  });

  it('closes the notifications for the profile menu, without a focus on the bell', () => {
    bell().click();
    fixture.detectChanges();
    host.querySelector<HTMLButtonElement>('[data-avatar]')!.click();
    fixture.detectChanges();
    expect(openWindow()).toBeNull();
    expect(host.querySelector('#profile-menu')).not.toBeNull();
    expect(document.activeElement).not.toBe(bell());
  });

  describe('glass', () => {
    beforeEach(() => (document.body.style.minHeight = '3000px'));
    afterEach(() => {
      window.scrollTo(0, 0);
      document.body.style.minHeight = '';
    });

    const scrollTo = (top: number) => {
      window.scrollTo(0, top);
      window.dispatchEvent(new Event('scroll'));
      fixture.detectChanges();
    };
    const glass = () => fixture.nativeElement.querySelector('[data-glass]') as HTMLElement;

    it('appears when the page scrolls', () => {
      expect(glass()).toHaveClass('opacity-0');
      scrollTo(100);
      expect(glass()).toHaveClass('opacity-100');
      expect(glass()).not.toHaveClass('opacity-0');
      scrollTo(0);
      expect(glass()).toHaveClass('opacity-0');
    });

    it('is there from the start on a page that is already scrolled', () => {
      window.scrollTo(0, 100);
      fixture = TestBed.createComponent(NavbarComponent);
      fixture.detectChanges();
      expect(glass()).toHaveClass('opacity-100');
    });

    // Its backdrop-filter would trap position: fixed elements inside of it
    it('contains nothing', () => {
      expect(glass().childElementCount).toBe(0);
    });
  });

  it('follows the address', async () => {
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/trips/1?day=4');
    expect(fixture.componentInstance.section()).toBe('my-trips');
    expect(fixture.componentInstance.accountPage()).toBeFalse();

    await router.navigateByUrl('/settings');
    expect(fixture.componentInstance.section()).toBeNull();
    expect(fixture.componentInstance.accountPage()).toBeTrue();
  });
});
