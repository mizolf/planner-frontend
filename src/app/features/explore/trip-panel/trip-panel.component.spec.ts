import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { environment } from '../../../../environments/environment';
import { PublicTripSummaryResponse } from '../../../core/models/community.model';
import { FeaturedTemplateResponse } from '../../../core/models/explore.model';
import { ToastService } from '../../../shared/services/toast.service';
import { ExploreItem } from '../explore-item';
import { TripPanelComponent } from './trip-panel.component';

const base = { name: 'Bali', destination: 'Ubud, Bali', durationDays: 4, imageUrl: null, interests: [] };
const template: ExploreItem = {
  kind: 'template',
  trip: {
    ...base,
    id: 7,
    slug: 'bali',
    styleSlug: 'relax',
    description: 'Four mindful days.',
    recommendedSeason: 'SUMMER',
    estimatedBudget: 900,
  } as unknown as FeaturedTemplateResponse,
};
const community: ExploreItem = {
  kind: 'community',
  trip: { ...base, id: 7, ownerDisplayName: 'Lucija P.', memberCount: 4 } as unknown as PublicTripSummaryResponse,
};
const detail = {
  id: 7,
  days: [
    { dayNumber: 1, notes: 'Keep day one light.', activities: [{ name: 'Yoga', location: 'Ubud', startTime: '06:30:00' }] },
    { dayNumber: 2, notes: null, activities: [{ name: 'Dinner', location: null, startTime: null }] },
  ],
};

const api = environment.apiUrl;
const cases = [
  { item: template, plan: `${api}/explore/styles/relax/templates/bali`, save: `${api}/explore/styles/relax/templates/bali/apply` },
  { item: community, plan: `${api}/trips/public/7`, save: `${api}/trips/7/clone` },
];

describe('TripPanelComponent', () => {
  let fixture: ComponentFixture<TripPanelComponent>;
  let host: HTMLElement;
  let http: HttpTestingController;
  let source: HTMLElement;
  let opener: HTMLButtonElement;
  let reducedMotion: boolean;

  beforeEach(() => {
    reducedMotion = true; // no animation, so a test can look at the result right away
    const real = window.matchMedia.bind(window);
    spyOn(window, 'matchMedia').and.callFake((query: string) =>
      query.includes('prefers-reduced-motion') ? ({ get matches() { return reducedMotion; } } as MediaQueryList) : real(query),
    );
    TestBed.configureTestingModule({
      imports: [TripPanelComponent, TranslateModule.forRoot()],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
    spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
    fixture = TestBed.createComponent(TripPanelComponent);
    host = fixture.nativeElement;
    document.body.appendChild(host);
    fixture.detectChanges();

    source = document.createElement('div');
    opener = document.createElement('button');
    source.appendChild(opener);
    document.body.appendChild(source);
  });

  afterEach(() => {
    host.remove();
    source.remove();
    document.body.style.overflow = '';
  });

  const one = (selector: string) => host.querySelector<HTMLElement>(selector)!;
  const modal = () => host.querySelector<HTMLElement>('[aria-modal=true]');
  const act = (action: () => void) => {
    action();
    fixture.detectChanges();
    fixture.detectChanges();
  };
  const click = (selector: string) => act(() => one(selector).click());
  const open = (item: ExploreItem) =>
    act(() => {
      opener.focus();
      fixture.componentInstance.open(item, source);
    });
  const escape = () =>
    act(() => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })));
  const pick = (date: string) =>
    act(() => {
      const input = one('#trip-start-date') as HTMLInputElement;
      input.value = date;
      input.dispatchEvent(new Event('input'));
    });
  const daysFromNow = (days: number) => {
    const date = new Date();
    date.setDate(date.getDate() + days);
    return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
      .map((part) => String(part).padStart(2, '0'))
      .join('-');
  };

  for (const { item, plan, save } of cases) {
    describe(`with a ${item.kind} trip`, () => {
      it('shows the name at once and the days when they arrive', () => {
        open(item);
        expect(modal()!.textContent).toContain('Bali');
        expect(modal()!.querySelectorAll('[data-day]').length).toBe(0);

        act(() => http.expectOne(plan).flush(detail));
        expect(modal()!.querySelectorAll('[data-day]').length).toBe(2);
        expect(modal()!.textContent).toContain('06:30');
        expect(modal()!.textContent).toContain('Keep day one light.');
        expect(modal()!.textContent).not.toContain('null');
      });

      it('can try to load the plan again', () => {
        open(item);
        act(() => http.expectOne(plan).flush(null, { status: 500, statusText: 'Error' }));
        click('[data-retry]');
        act(() => http.expectOne(plan).flush(detail));
        expect(modal()!.querySelectorAll('[data-day]').length).toBe(2);
      });

      it('saves with the date alone and goes to the new trip', () => {
        const toast = spyOn(TestBed.inject(ToastService), 'show');
        open(item);
        act(() => http.expectOne(plan).flush(detail));
        click('[data-start]');
        pick('2099-06-21');
        click('[data-save]');

        const request = http.expectOne(save);
        expect(request.request.body).toEqual({ startDate: '2099-06-21' });
        act(() => request.flush({ id: 42 }));

        expect(modal()).toBeNull();
        expect(document.body.style.overflow).toBe('');
        expect(TestBed.inject(Router).navigate).toHaveBeenCalledOnceWith(['/trips', 42]);
        expect(toast).toHaveBeenCalledOnceWith({ message: 'EXPLORE.PANEL.SAVED', type: 'success' });
      });

      const errors = [
        { status: 409, body: { code: 'OVERLAPPING_DATES' }, message: 'EXPLORE.APPLY.DATES_OVERLAP' },
        { status: 404, body: null, message: 'EXPLORE.PANEL.ERROR_NOT_FOUND' },
        { status: 400, body: null, message: 'EXPLORE.APPLY.ERROR_VALIDATION' },
        { status: 500, body: null, message: 'EXPLORE.PANEL.ERROR_GENERIC' },
      ];
      for (const { status, body, message } of errors) {
        it(`stays on the date after a ${status}`, () => {
          open(item);
          click('[data-start]');
          pick('2099-06-21');
          click('[data-save]');
          act(() => http.expectOne(save).flush(body, { status, statusText: 'Error' }));

          expect(modal()!.textContent).toContain(message);
          expect((one('#trip-start-date') as HTMLInputElement).value).toBe('2099-06-21');

          pick('2099-07-01');
          expect(modal()!.textContent).not.toContain(message);
        });
      }

      it('saves once, and cannot be closed meanwhile', () => {
        open(item);
        click('[data-start]');
        pick('2099-06-21');
        const button = one('[data-save]');
        button.click();
        button.click();
        fixture.detectChanges();
        http.expectOne(save); // fails when there are two

        escape();
        click('[data-close]');
        expect(modal()).not.toBeNull();
      });
    });
  }

  it('shows the budget of a community trip only when there is one', () => {
    const withBudget = (budget: number | null) =>
      ({ kind: 'community', trip: { ...community.trip, budget } }) as ExploreItem;
    open(withBudget(900));
    expect(one('[data-caption]').textContent).toContain('900\u00a0€');
    escape();
    open(withBudget(null));
    expect(one('[data-caption]').textContent).not.toContain('€');
    escape();
    open(withBudget(0));
    expect(one('[data-caption]').textContent).not.toContain('€');
  });

  it('offers days and tells when the trip ends', () => {
    open(template);
    click('[data-start]');
    expect(host.querySelectorAll('[data-date-option]').length).toBe(3);
    click('[data-date-option]');
    expect(one('[data-date-option]').getAttribute('aria-pressed')).toBe('true');
    expect((one('#trip-start-date') as HTMLInputElement).value).not.toBe('');
    expect(modal()!.textContent).toContain('EXPLORE.PANEL.RETURN');
    expect(fixture.componentInstance.returnDate()).not.toBe('');

    pick('2099-06-21');
    expect(fixture.componentInstance.returnDate()).toBe('2099-06-24');
  });

  it('asks for a date from today on', () => {
    open(template);
    click('[data-start]');
    click('[data-save]');
    expect(modal()!.textContent).toContain('EXPLORE.PANEL.DATE_REQUIRED');

    pick(daysFromNow(-1));
    click('[data-save]');
    expect(modal()!.textContent).toContain('EXPLORE.PANEL.DATE_PAST');
    http.expectNone((request) => request.method === 'POST');

    pick(daysFromNow(0));
    click('[data-save]');
    http.expectOne((request) => request.method === 'POST');
  });

  it('does not show the plan of the trip that was open before', () => {
    open(community);
    const late = http.expectOne(`${api}/trips/public/7`);
    escape();
    open({ kind: 'community', trip: { ...community.trip, id: 8, name: 'Vis' } as PublicTripSummaryResponse });
    expect(late.cancelled).toBeTrue();
    expect(modal()!.textContent).toContain('Vis');
    act(() => http.expectOne(`${api}/trips/public/8`).flush({ ...detail, id: 8 }));
    expect(modal()!.querySelectorAll('[data-day]').length).toBe(2);
  });

  it('starts from the plan each time, with no date left over', () => {
    open(template);
    click('[data-start]');
    pick('2099-06-21');
    escape();
    open(template);
    expect(one('#trip-start-date')).toBeNull();
    click('[data-start]');
    expect((one('#trip-start-date') as HTMLInputElement).value).toBe('');
  });

  it('closes in three ways, gives the focus back and lets the page scroll', () => {
    const ways = [escape, () => click('[data-close]'), () => click('[data-scrim]')];
    for (const close of ways) {
      open(template);
      expect(document.body.style.overflow).toBe('hidden');
      expect(document.activeElement).toBe(modal());
      expect(source.style.opacity).toBe('0');

      close();
      expect(modal()).toBeNull();
      expect(document.body.style.overflow).toBe('');
      expect(document.activeElement).toBe(opener);
    }
  });

  it('lets the next page scroll when it is left open', () => {
    open(template);
    fixture.destroy();
    expect(document.body.style.overflow).toBe('');
    expect(source.style.opacity).toBe('');
  });

  it('keeps the focus on the button after a failed save', async () => {
    open(template);
    click('[data-start]');
    pick('2099-06-21');
    one('[data-save]').focus();
    click('[data-save]');
    // The browser takes the focus from a disabled button with the next frame
    await new Promise((resolve) => setTimeout(resolve, 60));
    act(() => http.expectOne(cases[0].save).flush(null, { status: 500, statusText: 'Error' }));
    expect(document.activeElement).toBe(one('[data-save]'));
  });

  it('brings the Tab key back when the focused button is gone', () => {
    open(template);
    act(() => http.expectOne(cases[0].plan).flush(null, { status: 500, statusText: 'Error' }));
    one('[data-retry]').focus();
    click('[data-retry]');
    expect(document.activeElement).toBe(document.body);
    act(() =>
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true })),
    );
    expect(document.activeElement).toBe(one('[data-close]'));
  });

  it('keeps the Tab key inside', () => {
    open(template);
    act(() => http.expectOne(cases[0].plan).flush(detail));
    const tab = (shiftKey = false) =>
      act(() =>
        document.activeElement!.dispatchEvent(
          new KeyboardEvent('keydown', { key: 'Tab', shiftKey, bubbles: true, cancelable: true }),
        ),
      );
    one('[data-start]').focus();
    tab();
    expect(document.activeElement).toBe(one('[data-close]'));
    tab(true);
    expect(document.activeElement).toBe(one('[data-start]'));
  });

  describe('with motion', () => {
    const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
    const pointer = (type: string, clientY: number, target: EventTarget = one('[data-hero]')) =>
      target.dispatchEvent(
        new PointerEvent(type, { clientY, buttons: 1, pointerId: 1, isPrimary: true, button: 0, bubbles: true }),
      );
    const pull = async (distance: number) => {
      pointer('pointerdown', 100);
      pointer('pointermove', 110);
      for (let i = 1; i <= 4; i++) pointer('pointermove', 110 + (distance * i) / 4);
      await wait(100); // hold still, so that only the distance counts
      pointer('pointerup', 110 + distance);
      fixture.detectChanges();
    };

    beforeEach(async () => {
      reducedMotion = false;
      open(template);
      spyOn(one('[data-hero]'), 'setPointerCapture');
      await wait(900);
    });

    it('comes back after a short pull', async () => {
      await pull(40);
      expect(modal()).not.toBeNull();
    });

    it('closes after a long pull, and is then gone', async () => {
      await pull(window.innerHeight * 0.6);
      expect(modal()).toBeNull();
      expect(document.body.style.overflow).toBe('');
      await wait(1200);
      fixture.detectChanges();
      expect(one('[data-hero]')).toBeNull();
      expect(source.style.opacity).toBe('');
    });

    it('lets go when the button is released outside of the photo', () => {
      const rest = one('[role=dialog]').style.transform;
      pointer('pointerdown', 100);
      pointer('pointerup', 100, document.body);
      pointer('pointermove', 110);
      pointer('pointermove', 200);
      expect(one('[role=dialog]').style.transform).toBe(rest);
    });

    it('does not stand in the way of the next trip while it closes', () => {
      expect(getComputedStyle(one('[data-scrim]')).pointerEvents).toBe('auto');
      const scroller = one('[role=group]');
      scroller.style.cssText = 'height: 20px; overflow: auto; flex: none';
      act(() => http.expectOne(cases[0].plan).flush(detail));
      scroller.scrollTop = 30;
      expect(scroller.scrollTop).toBe(30);

      click('[data-close]');
      expect(getComputedStyle(one('[data-scrim]')).pointerEvents).toBe('none');
      open(community);
      expect(modal()).not.toBeNull();
      expect(one('[role=group]').scrollTop).toBe(0);
    });

    it('can be caught while it is closing', async () => {
      click('[data-close]');
      await wait(60);
      expect(modal()).toBeNull();
      pointer('pointerdown', 100);
      pointer('pointerup', 100);
      await wait(900);
      fixture.detectChanges();
      expect(modal()).not.toBeNull();
      expect(document.body.style.overflow).toBe('hidden');
    });
  });
});
