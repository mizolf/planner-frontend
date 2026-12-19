import {
  Component,
  ElementRef,
  OnDestroy,
  afterNextRender,
  effect,
  input,
  untracked,
  viewChild,
} from "@angular/core";
import * as L from "leaflet";
import { TripDayResponse } from "../../../core/models/trip.model";
import { addBaseLayer } from "./trip-map-base-layer";
import {
  WORLD_CENTER,
  WORLD_ZOOM,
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

/** A still picture of the trip: it cannot be moved, so the page scrolls over it. */
@Component({
  selector: "app-trip-overview-map",
  standalone: true,
  // relative + z-0 keeps Leaflet's high internal z-indexes below the page content.
  template: `<div #mapEl class="relative z-0 h-full w-full bg-surface-container-low"></div>`,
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

  private map?: L.Map;
  private readonly dots = L.layerGroup();
  private readonly resizeObserver = new ResizeObserver(() => this.frameView());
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
        dragging: false,
        scrollWheelZoom: false,
        doubleClickZoom: false,
        boxZoom: false,
        touchZoom: false,
        tapHold: false,
        // Also keeps the map out of the Tab order.
        keyboard: false,
        // The observer below covers window resizes too.
        trackResize: false,
      });
      // Sets the first view, which the base layer needs before it can be added.
      this.frameView();
      this.dots.addTo(this.map);
      this.drawDots();
      void addBaseLayer(this.map, this.destroyed.signal);
      this.resizeObserver.observe(el);
    });

    // Trip details arrive later than the destination. Imperative Leaflet only, no
    // signal writes here.
    effect(() => {
      this.days();
      this.focusDate();
      if (this.map) this.drawDots();
    });
    effect(() => {
      this.days();
      this.centerLat();
      this.centerLng();
      this.leftInset();
      this.frameView();
    });
    // The move shows where the day is within the trip, so this one is animated.
    effect(() => {
      this.focusDate();
      this.frameView(!this.reducedMotion.matches);
    });
  }

  ngOnDestroy(): void {
    this.resizeObserver.disconnect();
    this.destroyed.abort();
    this.map?.remove();
    this.map = undefined;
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

  private drawDots(): void {
    this.dots.clearLayers();
    const days = untracked(this.days);
    const draw = (some: TripDayResponse[], style: L.CircleMarkerOptions) =>
      this.pins(some).forEach((pin) => L.circleMarker(pin, style).addTo(this.dots));
    // Muted ones first, so that they never cover the day in focus.
    draw(days.filter((day) => !this.isInFocus(day)), MUTED_DOT);
    draw(days.filter((day) => this.isInFocus(day)), DOT);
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
    const insets = { left: untracked(this.leftInset), bottom: 0 };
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
