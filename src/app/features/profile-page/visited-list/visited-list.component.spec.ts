import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { TripResponse } from '../../../core/models/trip.model';
import { VisitedPlace } from '../../../shared/utils/visited-places';
import { VisitedListComponent } from './visited-list.component';

const place = (
  name: string,
  tripIds: number[],
  position: VisitedPlace['position'] = [41.9, 12.5],
): VisitedPlace => ({
  key: name.toLowerCase(),
  name,
  position,
  trips: tripIds.map(
    (id) =>
      ({
        id,
        name: `Trip ${id}`,
        startDate: '2026-05-08',
        endDate: '2026-05-10',
      }) as TripResponse,
  ),
});

describe('VisitedListComponent', () => {
  let fixture: ComponentFixture<VisitedListComponent>;
  let host: HTMLElement;
  let wide: boolean;

  beforeEach(() => {
    wide = true;
    const real = window.matchMedia.bind(window);
    spyOn(window, 'matchMedia').and.callFake((query: string) =>
      query.includes('min-width')
        ? ({ matches: wide } as MediaQueryList)
        : real(query),
    );
    TestBed.configureTestingModule({
      imports: [VisitedListComponent, TranslateModule.forRoot()],
      providers: [provideRouter([])],
    });
    fixture = TestBed.createComponent(VisitedListComponent);
    host = fixture.nativeElement;
  });

  const render = (places: VisitedPlace[], selectedKey: string | null = null) => {
    fixture.componentRef.setInput('places', places);
    fixture.componentRef.setInput('selectedKey', selectedKey);
    fixture.detectChanges();
  };
  const buttons = () => Array.from(host.querySelectorAll('button'));
  const links = () => Array.from(host.querySelectorAll('a')).map((a) => a.getAttribute('href'));

  it('shows the dates of a single trip and the number of several', () => {
    render([place('Prag', [1]), place('Rim', [2, 3])]);
    expect(buttons()[0].textContent).toContain('May 8 – 10, 2026');
    expect(buttons()[0].textContent).not.toContain('PROFILE.VISITED.TRIPS');
    expect(buttons()[1].textContent).toMatch(/2\s+PROFILE\.VISITED\.TRIPS/);
    expect(links()).toEqual([]);
  });

  it('opens the trips of the selected place', () => {
    const toggled = jasmine.createSpy('toggled');
    fixture.componentInstance.toggled.subscribe(toggled);
    const places = [place('Prag', [1]), place('Rim', [2, 3])];
    render(places);
    buttons()[1].click();
    expect(toggled).toHaveBeenCalledOnceWith('rim');

    render(places, 'rim');
    expect(buttons().map((b) => b.getAttribute('aria-expanded'))).toEqual(['false', 'true']);
    expect(links()).toEqual(['/trips/2', '/trips/3']);
    const panel = host.querySelector(`#${buttons()[1].getAttribute('aria-controls')}`)!;
    expect(panel.textContent).toContain('Trip 2');
    expect(panel.textContent).toContain('May 8 – 10, 2026');
  });

  it('says that an open place is not on the map, if there is a map', () => {
    const lost = place('Krapina', [1], null);
    const isExplained = () => host.textContent!.includes('PROFILE.VISITED.NO_POINT');
    render([lost, place('Rim', [2])]);
    expect(isExplained()).toBeFalse();
    render([lost, place('Rim', [2])], 'krapina');
    expect(isExplained()).toBeTrue();
    render([lost, place('Rim', [2])], 'rim');
    expect(isExplained()).toBeFalse();
    render([lost, place('Zagreb', [2], null)], 'krapina');
    expect(isExplained()).toBeFalse();
  });

  describe('reveal', () => {
    const many = Array.from({ length: 20 }, (_, i) => place(`Place ${i}`, [i]));
    const list = () => host.querySelector('ul')!;
    const item = (index: number) => list().children[index] as HTMLElement;

    beforeEach(() => {
      document.body.appendChild(host);
      host.style.cssText = 'display:block;width:280px';
    });

    it('scrolls only the list on a wide screen', () => {
      const scrollPage = spyOn(Element.prototype, 'scrollIntoView');
      render(many, 'place 15');
      list().style.cssText = 'max-height:200px;overflow-y:auto';
      const isVisible = (index: number) => {
        const box = item(index).getBoundingClientRect();
        const frame = list().getBoundingClientRect();
        return box.top >= frame.top - 1 && box.bottom <= frame.bottom + 1;
      };
      expect(isVisible(15)).toBeFalse();

      fixture.componentInstance.reveal('place 15');
      fixture.detectChanges();
      expect(isVisible(15)).toBeTrue();

      render(many, 'place 2');
      fixture.componentInstance.reveal('place 2');
      fixture.detectChanges();
      expect(isVisible(2)).toBeTrue();
      expect(scrollPage).not.toHaveBeenCalled();
    });

    it('scrolls the page on a narrow screen, clear of the navigation', () => {
      wide = false;
      const scrollPage = spyOn(Element.prototype, 'scrollIntoView');
      render(many, 'place 15');
      fixture.componentInstance.reveal('place 15');
      fixture.detectChanges();
      expect(scrollPage).toHaveBeenCalledOnceWith({ block: 'nearest' });
      expect(scrollPage.calls.mostRecent().object).toBe(item(15));
    });
  });
});
