import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TranslateModule } from '@ngx-translate/core';
import * as L from 'leaflet';
import { TripResponse } from '../../../core/models/trip.model';
import { VisitedPlace } from '../../../shared/utils/visited-places';
import { VisitedMapComponent } from './visited-map.component';

const place = (
  name: string,
  position: VisitedPlace['position'],
  tripCount = 1,
): VisitedPlace => ({
  key: name.toLowerCase(),
  name,
  position,
  trips: Array.from({ length: tripCount }, (_, id) => ({ id }) as TripResponse),
});

const ROME = place('Rim', [41.9, 12.5], 2);
const PRAGUE = place('Prag', [50.08, 14.42]);
const LISBON = place('Lisabon', [38.72, -9.14]);
const KRAPINA = place('Krapina', null);

describe('VisitedMapComponent', () => {
  let fixture: ComponentFixture<VisitedMapComponent>;
  let host: HTMLElement;

  beforeEach(() => {
    // No network: without WebGL the map uses image tiles, and those are left empty
    spyOn(HTMLCanvasElement.prototype, 'getContext').and.returnValue(null);
    // (createTile is protected in the typings, hence the cast)
    spyOn(
      L.TileLayer.prototype as unknown as { createTile(): HTMLElement },
      'createTile',
    ).and.callFake(() => document.createElement('img'));
    TestBed.configureTestingModule({ imports: [TranslateModule.forRoot()] });
    create();
  });

  const create = () => {
    fixture = TestBed.createComponent(VisitedMapComponent);
    host = fixture.nativeElement;
    host.style.cssText = 'display:block;width:680px;height:360px';
  };
  const render = (inputs: { places?: VisitedPlace[]; selectedKey?: string | null }) => {
    for (const [name, value] of Object.entries(inputs)) {
      fixture.componentRef.setInput(name, value);
    }
    fixture.detectChanges();
  };
  const map = () => fixture.componentInstance['map']!;
  const pins = () => Array.from(host.querySelectorAll<HTMLElement>('.place-pin'));
  const pin = (name: string) => pins().find((p) => p.textContent!.includes(name))!;
  const showAll = () =>
    Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent!.includes('PROFILE.VISITED.SHOW_ALL'),
    );
  const zoomIn = () =>
    host.querySelector<HTMLButtonElement>('button[aria-label="TRIPS.DETAIL.MAP.ZOOM_IN"]')!;
  /** Animations would make the zoom level arrive later. */
  const withoutAnimations = () =>
    spyOnProperty(fixture.componentInstance['reducedMotion'], 'matches').and.returnValue(true);
  const usePointer = (kind: 'fine' | 'coarse') => {
    const real = window.matchMedia.bind(window);
    spyOn(window, 'matchMedia').and.callFake((query: string) =>
      query.includes('pointer')
        ? ({ matches: query === `(pointer: ${kind})` } as MediaQueryList)
        : real(query),
    );
    fixture.destroy();
    create();
  };
  /** Drags the map 100 px to the left with the mouse. */
  const drag = () => {
    const at = (x: number) => ({ bubbles: true, button: 0, clientX: x, clientY: 200 });
    // Inertia starts a frame later, when the test may have removed the map already
    map().options.inertia = false;
    const el = map().getContainer();
    el.dispatchEvent(new MouseEvent('mousedown', at(400)));
    for (const x of [350, 300]) el.dispatchEvent(new MouseEvent('mousemove', at(x)));
    el.dispatchEvent(new MouseEvent('mouseup', at(300)));
    fixture.detectChanges();
  };
  /** Distance in pixels between a place and the middle of the map. */
  const offCenter = ({ position }: VisitedPlace) =>
    map().latLngToContainerPoint(position!).distanceTo(map().getSize().divideBy(2));
  const expectAllInView = (...places: VisitedPlace[]) => {
    for (const { position } of places) {
      expect(map().getBounds().contains(position!)).toBeTrue();
    }
  };

  it('shows a pin for every place that has a position', () => {
    render({ places: [ROME, PRAGUE, KRAPINA] });
    expect(pins().length).toBe(2);
    expect(pin('Rim').querySelector('.place-pin-dot')!.textContent).toBe('2');
    expect(pin('Prag').querySelector('.place-pin-dot')!.textContent).toBe('');
    expectAllInView(ROME, PRAGUE);

    render({ places: [LISBON] });
    expect(pins().length).toBe(1);
  });

  it('shows the name as text, never as HTML', () => {
    render({ places: [place('<img src=x>', [45, 16])] });
    expect(pins()[0].querySelector('.place-pin-name')!.textContent).toBe('<img src=x>');
    expect(pins()[0].querySelector('img')).toBeNull();
  });

  it('reports a click on a pin', () => {
    const toggled = jasmine.createSpy('toggled');
    fixture.componentInstance.toggled.subscribe(toggled);
    render({ places: [ROME, PRAGUE] });
    pin('Rim')
      .querySelector('.place-pin-dot')!
      .dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(toggled).toHaveBeenCalledOnceWith('rim');
  });

  it('comes closer to the selected place and back', () => {
    withoutAnimations();
    render({ places: [ROME, PRAGUE, LISBON] });
    const zoom = map().getZoom();
    expect(zoom).toBeLessThan(6);

    render({ selectedKey: 'rim' });
    expect(map().getZoom()).toBe(6);
    expect(offCenter(ROME)).toBeLessThan(60);
    expect(pin('Rim').classList).toContain('is-selected');
    expect(host.querySelectorAll('.is-selected').length).toBe(1);

    render({ selectedKey: null });
    expect(map().getZoom()).toBe(zoom);
    expectAllInView(ROME, PRAGUE, LISBON);
    expect(host.querySelector('.is-selected')).toBeNull();
  });

  it('keeps the selected pin marked when the places arrive again', () => {
    render({ places: [ROME, PRAGUE], selectedKey: 'rim' });
    render({ places: [{ ...ROME }, { ...PRAGUE }] });
    expect(pin('Rim').classList).toContain('is-selected');
  });

  it('does not come too close to a single place', () => {
    render({ places: [ROME] });
    expect(map().getZoom()).toBe(6);
    expect(showAll()).toBeUndefined();
  });

  it('shows all places again after a selection', () => {
    withoutAnimations();
    const cleared = jasmine.createSpy('cleared');
    fixture.componentInstance.cleared.subscribe(cleared);
    render({ places: [ROME, PRAGUE, LISBON] });
    const zoom = map().getZoom();
    render({ selectedKey: 'rim' });

    showAll()!.click();
    expect(cleared).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(zoomIn());
    render({ selectedKey: null });
    expect(showAll()).toBeUndefined();
    expect(map().getZoom()).toBe(zoom);
  });

  it('shows all places again after a drag', () => {
    usePointer('fine');
    withoutAnimations();
    render({ places: [ROME, PRAGUE, LISBON] });
    const framed = map().getCenter();
    drag();
    expect(map().getCenter().distanceTo(framed)).toBeGreaterThan(1000);

    showAll()!.click();
    fixture.detectChanges();
    expect(map().getCenter().distanceTo(framed)).toBeLessThan(1000);
    expect(showAll()).toBeUndefined();
  });

  it('shows all places while the selected one has no position', () => {
    withoutAnimations();
    render({ places: [ROME, PRAGUE, LISBON, KRAPINA] });
    const zoom = map().getZoom();
    render({ selectedKey: 'rim' });
    render({ selectedKey: 'krapina' });
    expect(map().getZoom()).toBe(zoom);
    expectAllInView(ROME, PRAGUE, LISBON);
    expect(showAll()).toBeUndefined();
  });

  it('ends on the last selected place when the choice changes quickly', async () => {
    render({ places: [ROME, PRAGUE, LISBON] });
    render({ selectedKey: 'rim' });
    await new Promise((resolve) => setTimeout(resolve, 50));
    render({ selectedKey: 'lisabon' });
    await new Promise((resolve) => setTimeout(resolve, 1000));
    expect(map().getZoom()).toBe(6);
    expect(offCenter(LISBON)).toBeLessThan(60);
  });

  it('keeps a moved view when the places arrive again or the size changes', async () => {
    withoutAnimations();
    render({ places: [ROME, PRAGUE] });
    zoomIn().click();
    fixture.detectChanges();
    const zoom = map().getZoom();
    render({ places: [{ ...ROME }, { ...PRAGUE }] });
    expect(map().getZoom()).toBe(zoom);

    const resized = new Promise((resolve) => map().once('resize', resolve));
    host.style.width = '500px';
    await resized;
    expect(map().getZoom()).toBe(zoom);
    expect(showAll()).toBeDefined();
  });

  it('leaves the wheel, one finger and the Tab key to the page', () => {
    usePointer('coarse');
    render({ places: [ROME] });
    const { scrollWheelZoom, doubleClickZoom, boxZoom, keyboard, dragging } = map();
    for (const handler of [scrollWheelZoom, doubleClickZoom, boxZoom, keyboard, dragging]) {
      expect(handler?.enabled() ?? false).toBeFalse();
    }
    expect(getComputedStyle(map().getContainer()).touchAction).toBe('pan-x pan-y');
    expect(map().getContainer().tabIndex).toBe(-1);
    expect(host.querySelector('.place-pin[tabindex]')).toBeNull();
    expect(host.querySelector('.leaflet-control-attribution')).not.toBeNull();
  });

  it('can be destroyed at any time', async () => {
    render({ places: [ROME] });
    await new Promise((resolve) => setTimeout(resolve));
    expect(() => fixture.destroy()).not.toThrow();
  });
});
