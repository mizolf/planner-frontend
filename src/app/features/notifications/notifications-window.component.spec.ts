import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { environment } from '../../../environments/environment';
import { NotificationsService } from '../../core/services/notifications.service';
import { NotificationsWindowComponent } from './notifications-window.component';

@Component({ standalone: true, template: '' })
class EmptyPageComponent {}

const invite = {
  id: 1,
  tripId: 10,
  tripName: 'Rome',
  tripDestination: null,
  inviterName: 'Ana',
  role: 'EDITOR',
  expiresAt: '2099-01-01T10:00:00Z',
};

describe('NotificationsWindowComponent', () => {
  const api = environment.apiUrl;
  let fixture: ComponentFixture<NotificationsWindowComponent>;
  let host: HTMLElement;
  let http: HttpTestingController;
  let closed: jasmine.Spy;
  let markSeen: jasmine.Spy;
  let screen: EventTarget & { matches: boolean };

  beforeEach(() => {
    screen = Object.assign(new EventTarget(), { matches: true });
    spyOn(window, 'matchMedia').and.returnValue(screen as unknown as MediaQueryList);
    TestBed.configureTestingModule({
      imports: [NotificationsWindowComponent, TranslateModule.forRoot()],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([{ path: 'home', component: EmptyPageComponent }]),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    markSeen = spyOn(TestBed.inject(NotificationsService), 'markSeen');
  });

  const update = () => {
    fixture.detectChanges();
    TestBed.flushEffects();
    fixture.detectChanges();
  };
  const open = () => {
    fixture = TestBed.createComponent(NotificationsWindowComponent);
    closed = jasmine.createSpy('closed');
    fixture.componentInstance.closed.subscribe(closed);
    host = fixture.nativeElement;
    update();
  };
  const invitesRequest = () => http.expectOne(`${api}/me/invites`);
  const feedRequest = () => http.expectOne((req) => req.url === `${api}/activity-feed`);
  const dialog = () => host.querySelector<HTMLElement>('[aria-labelledby=notifications-title]')!;
  const button = (text: string) =>
    Array.from(host.querySelectorAll('button')).find((b) => b.textContent!.trim().endsWith(text))!;
  const escape = () => {
    (document.activeElement ?? document.body).dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
    );
    update();
  };

  it('takes the focus and loads both lists', () => {
    open();
    expect(document.activeElement).toBe(dialog());
    invitesRequest();
    feedRequest();
  });

  it('closes on Escape, on the button and on a click outside', () => {
    open();
    escape();
    expect(closed).toHaveBeenCalledTimes(1);

    host.querySelector<HTMLButtonElement>('header button')!.click();
    expect(closed).toHaveBeenCalledTimes(2);

    host.querySelector<HTMLElement>('[data-backdrop]')!.click();
    expect(closed).toHaveBeenCalledTimes(3);
  });

  it('closes when the page changes', async () => {
    open();
    await TestBed.inject(Router).navigateByUrl('/home');
    expect(closed).toHaveBeenCalled();
  });

  it('leaves Escape to the question about declining while it is open', () => {
    open();
    invitesRequest().flush([invite]);
    update();
    button('INVITES.MINE.DECLINE').click();
    update();

    escape();
    expect(host.querySelector('[aria-modal=true]')).toBeNull();
    expect(closed).not.toHaveBeenCalled();

    escape();
    expect(closed).toHaveBeenCalledTimes(1);
  });

  it('keeps the focus inside when the answered invite disappears', () => {
    open();
    invitesRequest().flush([invite]);
    update();
    const accept = button('INVITES.MINE.ACCEPT');
    accept.focus();
    accept.click();
    http.expectOne(`${api}/me/invites/1/accept`).flush(null);
    update();

    expect(document.activeElement).toBe(dialog());
  });

  it('marks the activities as seen only when they have loaded', () => {
    open();
    const request = feedRequest();
    markSeen.calls.reset();
    request.flush(null, { status: 500, statusText: 'Server Error' });
    update();
    expect(markSeen).not.toHaveBeenCalled();
    expect(host.textContent).toContain('ACTIVITY_FEED.ERROR_LOADING');

    button('HOME.RETRY').click();
    update();
    feedRequest().flush({ content: [] });
    update();
    expect(markSeen).toHaveBeenCalled();
  });

  it('holds the page still only while it covers the screen', () => {
    open();
    expect(document.body.style.overflow).toBe('');

    screen.matches = false;
    screen.dispatchEvent(new Event('change'));
    update();
    expect(document.body.style.overflow).toBe('hidden');

    fixture.destroy();
    expect(document.body.style.overflow).toBe('');
  });
});
