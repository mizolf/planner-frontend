import {
  Component,
  ElementRef,
  OnDestroy,
  afterNextRender,
  computed,
  effect,
  input,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';
import * as L from 'leaflet';
import { VisitedPlace } from '../../../shared/utils/visited-places';
import { addBaseLayer } from '../../trips/trip-detail/trip-map-base-layer';
import { WORLD_CENTER, WORLD_ZOOM } from '../../trips/trip-detail/trip-map-view';

/** Close enough to recognise the region, also around a single place. */
const MAX_ZOOM = 6;

/** Free space around the pins. Names are below them, and the buttons are on the right. */
const PADDING: L.FitBoundsOptions = {
  paddingTopLeft: [56, 36],
  paddingBottomRight: [88, 52],
};

/**
 * Visited places as pins that can be clicked. The map can be moved, but the wheel and a
 * single finger always scroll the page. The list next to it offers the same, so the map
 * is not for the keyboard or a screen reader.
 */
@Component({
  selector: 'app-visited-map',
  standalone: true,
  imports: [TranslateModule],
  templateUrl: './visited-map.component.html',
})
export class VisitedMapComponent implements OnDestroy {
  /** Places without a position are left out. */
  readonly places = input<VisitedPlace[]>([]);
  readonly selectedKey = input<string | null>(null);
  readonly toggled = output<string>();
  /** The user wants to see all places again. */
  readonly cleared = output<void>();

  private readonly mapEl = viewChild.required<ElementRef<HTMLElement>>('mapEl');
  private readonly zoomInButton =
    viewChild.required<ElementRef<HTMLElement>>('zoomInButton');

  /** True once the user moved or zoomed the map; then a new size does not reframe it. */
  private readonly moved = signal(false);
  private readonly selectedPosition = computed(
    () => this.places().find((place) => place.key === this.selectedKey())?.position ?? null,
  );
  readonly canShowAll = computed(() => this.moved() || this.selectedPosition() !== null);

  private map?: L.Map;
  private readonly pins = new Map<string, L.Marker>();
  private readonly resizeObserver = new ResizeObserver(() => this.onResize());
  private readonly reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  /** Stops the base layer from touching the map after the component is gone. */
  private readonly destroyed = new AbortController();

  constructor() {
    afterNextRender(() => {
      const el = this.mapEl().nativeElement;
      // The same behaviour as the map on the home page, see TripOverviewMapComponent
      this.map = L.map(el, {
        maxZoom: 19,
        zoomControl: false,
        dragging: window.matchMedia('(pointer: fine)').matches,
        scrollWheelZoom: false,
        doubleClickZoom: false,
        boxZoom: false,
        touchZoom: true,
        tapHold: false,
        keyboard: false,
        trackResize: false,
      });
      // Sets the first view, which the base layer needs before it can be added.
      this.frameView();
      this.drawPins();
      this.map.on('dragstart', () => this.moved.set(true));
      // Not "pointerdown": scrolling the page with one finger fires that one too.
      el.addEventListener(
        'touchstart',
        (event) => {
          if (event.touches.length === 2) this.moved.set(true);
        },
        { passive: true },
      );
      // Leaflet ignores a new view while a zoom is running, so catch up after it.
      this.map.on('zoomend', () => {
        if (!untracked(this.moved)) this.frameView(!this.reducedMotion.matches);
      });
      void addBaseLayer(this.map, this.destroyed.signal);
      this.resizeObserver.observe(el);
    });

    effect(() => {
      this.places();
      this.drawPins();
      this.onResize();
    });
    // The move shows where the place is among the others, so this one is animated.
    effect(
      () => {
        this.selectedKey();
        this.markSelected();
        this.moved.set(false);
        this.frameView(!this.reducedMotion.matches);
      },
      { allowSignalWrites: true },
    );
  }

  ngOnDestroy(): void {
    this.resizeObserver.disconnect();
    this.destroyed.abort();
    this.map?.remove();
    this.map = undefined;
  }

  zoomBy(step: number): void {
    const map = this.map;
    if (!map) return;
    this.moved.set(true);
    map.setZoom(map.getZoom() + step, {
      animate: this.reducedMotion.matches ? false : undefined,
    });
  }

  showAll(): void {
    this.moved.set(false);
    this.cleared.emit();
    // With a selection the page clears it now, and that brings all places into view
    if (this.selectedKey() === null) this.frameView(!this.reducedMotion.matches);
    // The button that had the focus is about to disappear.
    this.zoomInButton().nativeElement.focus();
  }

  private onResize(): void {
    if (untracked(this.moved)) this.map?.invalidateSize({ animate: false });
    else this.frameView();
  }

  private drawPins(): void {
    const map = this.map;
    if (!map) return;
    for (const pin of this.pins.values()) pin.remove();
    this.pins.clear();
    for (const place of untracked(this.places)) {
      if (!place.position) continue;
      const pin = L.marker(place.position, { icon: buildIcon(place), keyboard: false })
        .on('click', () => this.toggled.emit(place.key))
        .addTo(map);
      this.pins.set(place.key, pin);
    }
    this.markSelected();
  }

  private markSelected(): void {
    const selectedKey = untracked(this.selectedKey);
    for (const [key, pin] of this.pins) {
      pin.getElement()?.classList.toggle('is-selected', key === selectedKey);
      pin.setZIndexOffset(key === selectedKey ? 1000 : 0);
    }
  }

  /**
   * Shows the selected place, or all of them when it has no position. With `animated`
   * Leaflet slides there if it is near.
   */
  private frameView(animated = false): void {
    const map = this.map;
    if (!map) return;
    map.invalidateSize({ animate: false });

    const selected = untracked(this.selectedPosition);
    const positions = selected
      ? [selected]
      : untracked(this.places).flatMap(({ position }) => (position ? [position] : []));
    const { x: width, y: height } = map.getSize();

    // Leaflet cannot fit anything into an empty area; the observer reports the real size.
    if (width === 0 || height === 0 || positions.length === 0) {
      map.setView(WORLD_CENTER, WORLD_ZOOM, { animate: false });
      return;
    }
    map.fitBounds(L.latLngBounds(positions), {
      ...PADDING,
      maxZoom: MAX_ZOOM,
      animate: animated ? undefined : false,
    });
  }
}

/** Styled by `.place-pin` in _components.scss. */
function buildIcon(place: VisitedPlace): L.DivIcon {
  const dot = document.createElement('b');
  dot.className = 'place-pin-dot';
  if (place.trips.length > 1) dot.textContent = `${place.trips.length}`;

  // Names come from users, so they must never be read as HTML
  const name = document.createElement('span');
  name.className = 'place-pin-name';
  name.textContent = place.name;

  const content = document.createElement('div');
  content.setAttribute('aria-hidden', 'true');
  content.append(dot, name);
  return L.divIcon({
    className: 'place-pin',
    html: content,
    iconSize: [44, 44],
    iconAnchor: [22, 22],
  });
}
