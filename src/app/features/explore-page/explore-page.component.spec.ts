import { Location } from '@angular/common';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { environment } from '../../../environments/environment';
import { PublicTripSummaryResponse } from '../../core/models/community.model';
import { FeaturedTemplateResponse } from '../../core/models/explore.model';
import { User } from '../../core/models/user.model';
import { UserService } from '../../core/services/user.service';
import { TripCarouselComponent } from '../explore/trip-carousel/trip-carousel.component';
import { TripPanelComponent } from '../explore/trip-panel/trip-panel.component';
import { ExplorePageComponent } from './explore-page.component';

const template = (id: number, name: string, styleSlug: string, interests: string[]) =>
  ({
    id, name, styleSlug, interests, slug: `trip-${id}`, styleName: `Style ${styleSlug}`,
    destination: 'Somewhere', durationDays: 3, estimatedBudget: null, imageUrl: null, description: null,
    recommendedSeason: 'SUMMER',
  }) as unknown as FeaturedTemplateResponse;
const templates = [
  template(1, 'Ibiza', 'nightlife', ['NIGHTLIFE']),
  template(2, 'Prague', 'weekend-escape', ['FOOD']),
  template(3, 'Bali', 'relax', ['NATURE', 'FOOD']),
  template(4, 'Mars', 'space', []),
];
const communityTrips = [1, 2, 3, 4, 5].map(
  (id) =>
    ({
      id, name: `Shared ${id}`, destination: 'Vis', durationDays: 3, memberCount: 4,
      ownerDisplayName: 'Lucija P.', interests: [], imageUrl: null,
    }) as unknown as PublicTripSummaryResponse,
);
const page = (content: PublicTripSummaryResponse[]) => ({ content, number: 0, totalPages: 1 });

describe('ExplorePageComponent', () => {
  const templatesUrl = `${environment.apiUrl}/explore/templates`;
  let fixture: ComponentFixture<ExplorePageComponent>;
  let host: HTMLElement;
  let http: HttpTestingController;
  let data: Record<string, string>;

  beforeEach(() => {
    data = {};
    const real = window.matchMedia.bind(window);
    spyOn(window, 'matchMedia').and.callFake((query: string) =>
      query.includes('prefers-reduced-motion') ? ({ matches: true } as MediaQueryList) : real(query),
    );
    TestBed.configureTestingModule({
      imports: [ExplorePageComponent, TranslateModule.forRoot()],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { data } } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    TestBed.inject(UserService).setCurrentUser({ preferredInterests: ['NATURE', 'FOOD'] } as User);
    spyOn(TestBed.inject(Location), 'replaceState');
    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('en', { EXPLORE: { MOOD: { STYLE: { relax: 'Unwind' } } } });
    translate.use('en');
  });

  afterEach(() => {
    host?.remove();
    document.body.style.overflow = '';
  });

  const wait = (ms = 0) => new Promise((resolve) => setTimeout(resolve, ms));
  /** Work that waits for a render runs a moment after it. */
  const update = async () => {
    fixture.detectChanges();
    await wait();
    fixture.detectChanges();
  };
  const communityRequest = () => http.expectOne((r) => r.url === `${environment.apiUrl}/trips/public`);
  const create = async () => {
    fixture = TestBed.createComponent(ExplorePageComponent);
    host = fixture.nativeElement;
    document.body.appendChild(host);
    // As in the app: a click renders the page before the work that waits for the render
    fixture.autoDetectChanges();
    await update();
  };
  const render = async () => {
    await create();
    http.expectOne(templatesUrl).flush(templates);
    communityRequest().flush(page(communityTrips));
    await update();
  };

  const all = (selector: string) => Array.from(host.querySelectorAll<HTMLElement>(selector));
  const one = (selector: string) => host.querySelector<HTMLElement>(selector)!;
  const click = async (selector: string) => {
    one(selector).click();
    await update();
  };
  const child = <T>(type: new () => T): T =>
    fixture.debugElement.query((node) => node.componentInstance instanceof type).componentInstance;
  const shown = () => all('[data-thumb]').map((t) => t.querySelector('span')!.textContent!.trim());
  const mood = (slug: string) => `[data-mood="${slug}"]`;
  const search = async (text: string) => {
    const input = one('input[type=search]') as HTMLInputElement;
    input.value = text;
    input.dispatchEvent(new Event('input'));
    await update();
  };

  it('loads both lists and starts with the trip that fits the user best', async () => {
    await create();
    http.expectOne(templatesUrl).flush(templates);
    const request = communityRequest().request;
    expect(request.params.get('page')).toBe('0');
    expect(request.params.get('size')).toBe('12');
    await update();
    expect(shown()).toEqual(['Bali', 'Prague', 'Ibiza', 'Mars']);
  });

  it('keeps one mood, and a second click brings everything back', async () => {
    await render();
    await click(mood('relax'));
    expect(shown()).toEqual(['Bali']);
    expect(one(mood('relax')).getAttribute('aria-pressed')).toBe('true');
    await click(mood('nightlife'));
    expect(shown()).toEqual(['Ibiza']);
    expect(one(mood('relax')).getAttribute('aria-pressed')).toBe('false');
    await click(mood('nightlife'));
    expect(shown().length).toBe(4);
    expect(one(mood('')).getAttribute('aria-pressed')).toBe('true');
  });

  it('translates a mood, or uses the name from the server when it is new', async () => {
    await render();
    expect(one(mood('relax')).textContent!.trim()).toBe('Unwind');
    expect(one(mood('space')).textContent!.trim()).toBe('Style space');
  });

  it('finds a trip by its translated mood', async () => {
    await render();
    await search('unwi');
    expect(shown()).toEqual(['Bali']);
  });

  it('offers all trips when nothing matches', async () => {
    await render();
    await click(mood('relax'));
    await search('zzz');
    expect(shown()).toEqual([]);
    expect(host.textContent).toContain('EXPLORE.HERO.NO_RESULTS');

    await click('[data-show-all-trips]');
    expect((one('input[type=search]') as HTMLInputElement).value).toBe('');
    expect(shown().length).toBe(4);
    expect(document.activeElement).toBe(one('input[type=search]'));
  });

  it('asks for community trips once the typing stops', async () => {
    await render();
    await search('v');
    await search('vis');
    await wait(100);
    http.expectNone((r) => r.url.endsWith('/trips/public'));
    await wait(300);
    expect(communityRequest().request.params.get('search')).toBe('vis');
  });

  it('forgets the filters before a surprise when they leave too few trips', async () => {
    await render();
    await click(mood('relax'));
    await click('[data-surprise]');
    expect(one(mood('relax')).getAttribute('aria-pressed')).toBe('false');
    expect(shown().length).toBe(4);
    // More than one turn, and still there after the list has changed
    expect(child(TripCarouselComponent).middle()).toBeGreaterThan(4);
    expect(child(TripCarouselComponent).active()!.name).not.toBe('Bali');
  });

  it('shows three community trips, then all of them', async () => {
    await render();
    const replaceState = TestBed.inject(Location).replaceState as jasmine.Spy;
    expect(all('[data-community-trip]').length).toBe(3);
    await click('[data-show-all]');
    expect(all('[data-community-trip]').length).toBe(5);
    expect(replaceState).toHaveBeenCalledWith('/explore/community');
    await click('[data-show-all]');
    expect(all('[data-community-trip]').length).toBe(3);
    expect(replaceState.calls.mostRecent().args).toEqual(['/explore']);
  });

  it('shows all community trips on their own address', async () => {
    data['tab'] = 'COMMUNITY';
    await render();
    expect(all('[data-community-trip]').length).toBe(5);
  });

  it('goes to the community once everything above it is in place', async () => {
    data['tab'] = 'COMMUNITY';
    const scroll = spyOn(Element.prototype, 'scrollIntoView');
    await create();
    communityRequest().flush(page(communityTrips));
    await update();
    expect(scroll).not.toHaveBeenCalled();
    http.expectOne(templatesUrl).flush(templates);
    await update();
    expect(scroll).toHaveBeenCalledTimes(1);
    await search('vis');
    expect(scroll).toHaveBeenCalledTimes(1);
  });

  it('shows every community trip that a search finds', async () => {
    await render();
    await search('shared');
    await wait(350);
    communityRequest().flush(page(communityTrips));
    await update();
    expect(all('[data-community-trip]').length).toBe(5);
    expect(one('[data-show-all]')).toBeNull();
  });

  it('shows the budget of a community trip only when there is one', async () => {
    await create();
    http.expectOne(templatesUrl).flush(templates);
    const budgets = [1200.5, null, 0];
    communityRequest().flush(page(budgets.map((budget, i) => ({ ...communityTrips[i], budget }))));
    await update();
    const cards = all('[data-community-trip]').map((card) => card.textContent!.replace(/\u00a0/g, ' '));
    expect(cards[0]).toContain('EXPLORE.BUDGET_ABOUT 1,200.5 €');
    expect(cards[1]).not.toContain('€');
    expect(cards[2]).not.toContain('€');
  });

  it('opens a trip from both lists out of its picture', async () => {
    await render();
    const open = spyOn(child(TripPanelComponent), 'open');
    await click('[data-community-trip]');
    expect(open.calls.mostRecent().args).toEqual([
      { kind: 'community', trip: communityTrips[0] },
      one('[data-community-trip] [data-photo]'),
    ]);

    const middle = one('[data-slide]:not([aria-hidden]):not([hidden])');
    middle.click();
    expect(open.calls.mostRecent().args).toEqual([{ kind: 'template', trip: templates[2] }, middle]);
  });

  it('keeps one list when the other one fails', async () => {
    await create();
    http.expectOne(templatesUrl).flush(null, { status: 500, statusText: 'Error' });
    communityRequest().flush(page(communityTrips));
    await update();
    expect(all('[data-community-trip]').length).toBe(3);
    await click('[data-retry-templates]');
    http.expectOne(templatesUrl).flush(templates);
    await update();
    expect(shown().length).toBe(4);
  });

  it('keeps the ideas when the community fails', async () => {
    await create();
    http.expectOne(templatesUrl).flush(templates);
    communityRequest().flush(null, { status: 500, statusText: 'Error' });
    await update();
    expect(shown().length).toBe(4);
    await click('[data-retry-community]');
    communityRequest().flush(page(communityTrips));
    await update();
    expect(all('[data-community-trip]').length).toBe(3);
  });
});
