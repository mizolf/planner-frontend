import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TranslateModule } from '@ngx-translate/core';
import { FeaturedTemplateResponse } from '../../../core/models/explore.model';
import { Interest } from '../../../core/models/trip.model';
import { TripCarouselComponent } from './trip-carousel.component';

const template = (id: number, more: Partial<FeaturedTemplateResponse> = {}) =>
  ({
    id,
    slug: `trip-${id}`,
    name: `Trip ${id}`,
    destination: 'Oslo, Norway',
    durationDays: 3,
    estimatedBudget: 900,
    imageUrl: null,
    interests: [],
    styleSlug: 'relax',
    ...more,
  }) as unknown as FeaturedTemplateResponse;

const templates = (count: number) => Array.from({ length: count }, (_, i) => template(i + 1));

describe('TripCarouselComponent', () => {
  let fixture: ComponentFixture<TripCarouselComponent>;
  let host: HTMLElement;
  let reducedMotion: boolean;
  let active: string[];
  let opened: { trip: FeaturedTemplateResponse; source: HTMLElement }[];

  beforeEach(() => {
    reducedMotion = true; // every move is then immediate
    const real = window.matchMedia.bind(window);
    spyOn(window, 'matchMedia').and.callFake((query: string) =>
      query.includes('prefers-reduced-motion')
        ? ({ matches: reducedMotion, addEventListener() {}, removeEventListener() {} } as unknown as MediaQueryList)
        : real(query),
    );
    TestBed.configureTestingModule({ imports: [TripCarouselComponent, TranslateModule.forRoot()] });
  });

  const render = (list: FeaturedTemplateResponse[], interests: Interest[] = []) => {
    fixture = TestBed.createComponent(TripCarouselComponent);
    active = [];
    opened = [];
    fixture.componentInstance.activeChange.subscribe((trip) => active.push(trip.name));
    fixture.componentInstance.opened.subscribe((event) => opened.push(event));
    fixture.componentRef.setInput('templates', list);
    fixture.componentRef.setInput('interests', interests);
    host = fixture.nativeElement;
    document.body.appendChild(host);
    fixture.detectChanges();
    fixture.detectChanges();
  };

  const all = (selector: string) => Array.from(host.querySelectorAll<HTMLElement>(selector));
  const one = (selector: string) => host.querySelector<HTMLElement>(selector)!;
  const slides = () => all('[data-slide]').filter((slide) => !slide.hidden);
  const middle = () => slides().find((slide) => slide.getAttribute('aria-hidden') !== 'true')!;
  const title = (slide = middle()) => slide.querySelector('h2')!.textContent!.trim();
  const act = (action: () => void) => {
    action();
    fixture.detectChanges();
  };
  const next = () => act(() => one('[data-next]').click());
  const previous = () => act(() => one('[data-prev]').click());
  const press = (key: string) =>
    act(() => one('[data-rail]').dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true })));

  it('starts with the first trip', () => {
    render(templates(8));
    expect(title()).toBe('Trip 1');
    expect(active).toEqual(['Trip 1']);
  });

  it('comes back to the first trip after the last one', () => {
    render(templates(8));
    for (let i = 0; i < 7; i++) next();
    expect(title()).toBe('Trip 8');
    next();
    expect(title()).toBe('Trip 1');
  });

  it('goes back from the first trip to the last one', () => {
    render(templates(8));
    previous();
    expect(title()).toBe('Trip 8');
    press('ArrowRight');
    expect(title()).toBe('Trip 1');
    press('ArrowLeft');
    expect(title()).toBe('Trip 8');
  });

  it('leaves the shortcuts of the browser alone', () => {
    render(templates(8));
    for (const modifier of ['altKey', 'metaKey', 'ctrlKey']) {
      const event = new KeyboardEvent('keydown', { key: 'ArrowLeft', [modifier]: true, bubbles: true, cancelable: true });
      act(() => one('[data-rail]').dispatchEvent(event));
      expect(event.defaultPrevented).toBeFalse();
    }
    expect(title()).toBe('Trip 1');
  });

  it('goes round with only two trips, with a neighbour on both sides', () => {
    render(templates(2));
    const seen = [1, 2, 3].map(() => {
      next();
      expect(slides().length).toBe(5);
      return title();
    });
    expect(seen).toEqual(['Trip 2', 'Trip 1', 'Trip 2']);
  });

  it('stands still with one trip', () => {
    render(templates(1));
    expect(slides().length).toBe(1);
    expect((one('[data-next]') as HTMLButtonElement).disabled).toBeTrue();
    expect((one('[data-prev]') as HTMLButtonElement).disabled).toBeTrue();
    press('ArrowRight');
    expect(title()).toBe('Trip 1');
  });

  it('goes to the trip of a thumbnail and marks it', () => {
    render(templates(8));
    act(() => all('[data-thumb]')[6].click());
    expect(title()).toBe('Trip 7');
    expect(all('[data-thumb]').map((t) => t.getAttribute('aria-current'))).toEqual([
      null, null, null, null, null, null, 'true', null,
    ]);
  });

  it('brings a neighbour to the middle, and opens only the middle one', () => {
    render(templates(8));
    const neighbour = slides().find((slide) => title(slide) === 'Trip 2')!;
    act(() => neighbour.click());
    expect(title()).toBe('Trip 2');
    expect(opened).toEqual([]);

    act(() => middle().click());
    expect(opened.length).toBe(1);
    expect(opened[0].trip.name).toBe('Trip 2');
    expect(opened[0].source).toBe(middle());
  });

  it('spins to another trip', () => {
    render(templates(8));
    spyOn(Math, 'random').and.returnValue(0);
    act(() => fixture.componentInstance.spin());
    expect(title()).toBe('Trip 2');
    expect(active).toEqual(['Trip 1', 'Trip 2']);
  });

  it('says why a trip is suggested', () => {
    const like = (interests: Interest[]) => [template(1, { interests })];
    render(like(['FOOD', 'NATURE']), ['NATURE', 'FOOD']);
    expect(host.textContent).toContain('EXPLORE.REASON.TWO');
    render(like(['FOOD', 'NATURE', 'HISTORY']), ['NATURE', 'FOOD', 'HISTORY']);
    expect(host.textContent).toContain('EXPLORE.REASON.TWO');
    render(like(['FOOD']), ['NATURE', 'FOOD']);
    expect(host.textContent).toContain('EXPLORE.REASON.ONE');
    render(like(['SHOPPING']), ['NATURE', 'FOOD']);
    expect(host.textContent).not.toContain('EXPLORE.REASON');
  });

  it('keeps only the middle trip on the way of the Tab key', () => {
    render(templates(8));
    next();
    const reachable = all('[data-slide] button').filter((button) => button.tabIndex === 0);
    expect(reachable.length).toBe(1);
    expect(middle().contains(reachable[0])).toBeTrue();
  });

  it('starts over when the trips change, also from none', () => {
    render(templates(8));
    next();
    next();
    const show = (list: FeaturedTemplateResponse[]) => {
      fixture.componentRef.setInput('templates', list);
      fixture.detectChanges();
      fixture.detectChanges();
    };

    show([template(7), template(8)]);
    expect(title()).toBe('Trip 7');
    show([]);
    expect(slides()).toEqual([]);
    show(templates(8));
    expect(title()).toBe('Trip 1');
    next();
    expect(title()).toBe('Trip 2');
  });

  it('leaves out what a trip does not have', () => {
    render([template(1, { estimatedBudget: null, description: null as never })]);
    expect(host.textContent).not.toContain('null');
    expect(host.textContent).not.toContain('€');
    expect(host.textContent).not.toContain('EXPLORE.BUDGET_ABOUT');
    expect(middle().querySelector('.ph-image')).not.toBeNull();
  });

  describe('with motion', () => {
    const pointer = (type: string, clientX: number, target: EventTarget = middle(), buttons = 1) =>
      target.dispatchEvent(
        new PointerEvent(type, { clientX, buttons, bubbles: true, pointerId: 1, isPrimary: true, pointerType: 'mouse', button: 0 }),
      );
    const settled = async () => {
      let before = '';
      do {
        before = middle().style.transform;
        await new Promise((resolve) => setTimeout(resolve, 120));
        fixture.detectChanges();
      } while (middle().style.transform !== before);
    };

    beforeEach(() => {
      reducedMotion = false;
      render(templates(8));
      host.style.cssText = 'display: block; width: 800px';
      spyOn(one('[data-rail]'), 'setPointerCapture');
    });

    it('follows the pointer and does not open the trip after a drag', async () => {
      await settled();
      pointer('pointerdown', 400);
      pointer('pointermove', 390);
      pointer('pointermove', 340);
      expect(middle().style.transform).toContain('translateX(-50px)');
      pointer('pointerup', 340);
      middle().dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
      expect(opened).toEqual([]);

      await settled();
      act(() => middle().click()); // detail 0: the keyboard
      expect(opened.length).toBe(1);
    });

    it('lets go when the button is released outside of the slides', async () => {
      await settled();
      pointer('pointerdown', 400);
      pointer('pointerup', 400, document.body);
      const rest = middle().style.transform;
      pointer('pointermove', 390);
      pointer('pointermove', 300);
      expect(middle().style.transform).toBe(rest);
    });

    it('lets go when the release was never reported', async () => {
      await settled();
      pointer('pointerdown', 400);
      const rest = middle().style.transform;
      pointer('pointermove', 390, middle(), 0);
      pointer('pointermove', 300, middle(), 0);
      expect(middle().style.transform).toBe(rest);
    });

    it('moves on after it was stopped and released outside of the slides', async () => {
      await settled();
      fixture.componentInstance.spin();
      await new Promise((resolve) => setTimeout(resolve, 250));
      pointer('pointerdown', 400);
      pointer('pointerup', 400, document.body);
      await settled();
      expect(middle().style.transform).toContain('translateX(0px)');
    });

    it('comes to rest when it is pressed right after a swipe on a touchpad', async () => {
      await settled();
      one('[data-rail]').dispatchEvent(new WheelEvent('wheel', { deltaX: 90, bubbles: true, cancelable: true }));
      pointer('pointerdown', 400);
      pointer('pointerup', 400);
      await settled();
      expect(middle().style.transform).toContain('translateX(0px)');
    });

    it('only stops when it is pressed during a spin', async () => {
      await settled();
      fixture.componentInstance.spin();
      await new Promise((resolve) => setTimeout(resolve, 250));
      fixture.detectChanges();
      pointer('pointerdown', 400);
      const held = middle().style.transform;
      await new Promise((resolve) => setTimeout(resolve, 80));
      expect(middle().style.transform).toBe(held);
      pointer('pointerup', 400);
      middle().dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
      expect(opened).toEqual([]);
    });
  });

  afterEach(() => host?.remove());
});
