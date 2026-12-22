import {
  Component,
  ElementRef,
  OnDestroy,
  afterNextRender,
  effect,
  input,
  signal,
  untracked,
  viewChild,
} from "@angular/core";
import { TranslateModule } from "@ngx-translate/core";
import * as L from "leaflet";
import { TripDayResponse } from "../../../core/models/trip.model";
import { addBaseLayer } from "./trip-map-base-layer";
import {
  MapInsets,
  ROUTE_LINE,
  WORLD_CENTER,
  WORLD_ZOOM,
  buildPinIcon,
  frameDay,
  frameDestination,
} from "./trip-map-view";
import { locatedActivities } from "./trip-pins";

const DOT: L.CircleMarkerOptions = {
  radius: 7,
  color: "#ffffff",
  weight: 2,
  fillColor: "#00628c",
  fillOpacity: 1,
  interactive: false,
};

/** Dots of the other days, while one day is in focus. */
const MUTED_DOT: L.CircleMarkerOptions = {
  ...DOT,
  radius: 5,
  fillColor: "#68788f",
  opacity: 0.6,
  fillOpacity: 0.5,
};

/** Thinner than the route of a chosen day, because all days are shown at once. */
const OVERVIEW_LINE: L.PolylineOptions = {
  ...ROUTE_LINE,
  weight: 2,
  interactive: false,
};

/** Extra space on the right, so that the buttons there never cover a pin. */
const CONTROLS_SPACE = 40;

/**
 * The whole trip on one map, or one day of it with numbered pins. The map can be moved,
 * but the wheel and a single finger always scroll the page.
 */
@Component({
  selector: "app-trip-overview-map",
  standalone: true,
  imports: [TranslateModule],
  templateUrl: "./trip-overview-map.component.html",
})
export class TripOverviewMapComponent implements OnDestroy {
  readonly days = input<TripDayResponse[]>([]);
  readonly centerLat = input<number | null>(null);
  readonly centerLng = input<number | null>(null);
  /** yyyy-MM-dd of the day to zoom in on; null shows the whole trip. */
  readonly focusDate = input<string | null>(null);
  /** Width in pixels that the card covers on the left side of the map. */
  readonly leftInset = input(0);

  private readonly mapEl =
    viewChild.required<ElementRef<HTMLElement>>("mapEl");
  private readonly zoomInButton =
    viewChild.required<ElementRef<HTMLElement>>("zoomInButton");

  /** True once the user moved or zoomed the map; then a new size does not reframe it. */
  readonly moved = signal(false);

  private map?: L.Map;
  /** Dots, pins and lines. */
  private readonly places = L.layerGroup();
  private readonly resizeObserver = new ResizeObserver(() => this.onResize());
  private readonly reducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  );
  /** Stops the base layer from touching the map after the component is gone. */
  private readonly destroyed = new AbortController();

  constructor() {
    afterNextRender(() => {
      const el = this.mapEl().nativeElement;
      this.map = L.map(el, {
        maxZoom: 19,
        zoomControl: false,
        // With a finger as the main pointer, dragging would stop the page from scrolling.
        dragging: window.matchMedia("(pointer: fine)").matches,
        scrollWheelZoom: false,
        doubleClickZoom: false,
        boxZoom: false,
        // Two fingers move the map as well.
        touchZoom: true,
        tapHold: false,
        // Also keeps the map out of the Tab order.
        keyboard: false,
        // The observer below covers window resizes too.
        trackResize: false,
      });
      // Sets the first view, which the base layer needs before it can be added.
      this.frameView();
      this.places.addTo(this.map);
      this.drawPlaces();
      this.map.on("dragstart", () => this.moved.set(true));
      // Not "pointerdown": scrolling the page with one finger fires that one too.
      el.addEventListener(
        "touchstart",
        (event) => {
          if (event.touches.length === 2) this.moved.set(true);
        },
        { passive: true },
      );
      // Leaflet ignores a new view while a zoom is running, so catch up after it.
      this.map.on("zoomend", () => {
        if (!untracked(this.moved)) this.frameView(!this.reducedMotion.matches);
      });
      void addBaseLayer(this.map, this.destroyed.signal);
      this.resizeObserver.observe(el);
    });

    // Trip details arrive later than the destination.
    effect(() => {
      this.days();
      this.focusDate();
      if (this.map) this.drawPlaces();
    });
    effect(
      () => {
        this.days();
        this.centerLat();
        this.centerLng();
        this.moved.set(false);
        this.frameView();
      },
      { allowSignalWrites: true },
    );
    effect(() => {
      this.leftInset();
      this.onResize();
    });
    // The move shows where the day is within the trip, so this one is animated.
    effect(
      () => {
        this.focusDate();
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

  /** Zooms around the middle of the visible part, so that nothing slides under the card. */
  zoomBy(step: number): void {
    const map = this.map;
    if (!map) return;
    this.moved.set(true);
    const { left, right = 0 } = this.insets();
    const { x: width, y: height } = map.getSize();
    map.setZoomAround(
      L.point((left + width - right) / 2, height / 2),
      map.getZoom() + step,
      { animate: this.reducedMotion.matches ? false : undefined },
    );
  }

  resetView(): void {
    this.moved.set(false);
    this.frameView(!this.reducedMotion.matches);
    // The button that had the focus is about to disappear.
    this.zoomInButton().nativeElement.focus();
  }

  /** Parts of the map that are covered, without subscribing to them. */
  private insets(): MapInsets {
    return { left: untracked(this.leftInset), bottom: 0, right: CONTROLS_SPACE };
  }

  private onResize(): void {
    if (untracked(this.moved)) this.map?.invalidateSize({ animate: false });
    else this.frameView();
  }

  private pins(days: TripDayResponse[]): L.LatLngTuple[] {
    return days
      .flatMap((day) => locatedActivities(day.activities))
      .map((a) => [a.latitude!, a.longitude!]);
  }

  private isInFocus(day: TripDayResponse): boolean {
    const date = untracked(this.focusDate);
    return date === null || day.date === date;
  }

  private drawPlaces(): void {
    this.places.clearLayers();
    const days = untracked(this.days);
    const drawDots = (pins: L.LatLngTuple[], style: L.CircleMarkerOptions) =>
      pins.forEach((pin) => L.circleMarker(pin, style).addTo(this.places));
    const drawLine = (pins: L.LatLngTuple[], style: L.PolylineOptions) => {
      if (pins.length > 1) L.polyline(pins, style).addTo(this.places);
    };

    if (untracked(this.focusDate) === null) {
      // All lines first, so that they never cross over a dot.
      days.forEach((day) => drawLine(this.pins([day]), OVERVIEW_LINE));
      drawDots(this.pins(days), DOT);
      return;
    }

    drawDots(this.pins(days.filter((day) => !this.isInFocus(day))), MUTED_DOT);
    for (const day of days.filter((day) => this.isInFocus(day))) {
      const pins = this.pins([day]);
      drawLine(pins, { ...ROUTE_LINE, interactive: false });
      pins.forEach((pin, index) =>
        L.marker(pin, {
          icon: buildPinIcon(index),
          interactive: false,
          keyboard: false,
        }).addTo(this.places),
      );
    }
  }

  /**
   * Shows the day in focus, else all pins, else the destination, in the part of the map
   * that the card does not cover. With `animated` Leaflet slides there if it is near.
   */
  private frameView(animated = false): void {
    const map = this.map;
    if (!map) return;
    map.invalidateSize({ animate: false });

    const days = untracked(this.days);
    const focused = this.pins(days.filter((day) => this.isInFocus(day)));
    const pins = focused.length > 0 ? focused : this.pins(days);
    const animate = animated ? undefined : false;
    const lat = untracked(this.centerLat);
    const lng = untracked(this.centerLng);
    const insets = this.insets();
    const { x: width, y: height } = map.getSize();

    // Leaflet cannot fit anything into an empty area; the observer reports the real size.
    if (width === 0 || height === 0) {
      map.setView(WORLD_CENTER, WORLD_ZOOM, { animate: false });
    } else if (pins.length > 0) {
      frameDay(map, pins, insets, animate);
    } else if (lat != null && lng != null) {
      frameDestination(map, [lat, lng], insets, animate);
    } else {
      map.setView(WORLD_CENTER, WORLD_ZOOM, { animate: false });
    }
  }
}
