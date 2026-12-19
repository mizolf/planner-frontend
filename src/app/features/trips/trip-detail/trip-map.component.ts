import {
  Component,
  ElementRef,
  OnDestroy,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  output,
  untracked,
  viewChild,
} from "@angular/core";
import { TranslateModule, TranslateService } from "@ngx-translate/core";
import * as L from "leaflet";
import {
  ActivityResponse,
  TripDayResponse,
} from "../../../core/models/trip.model";
import { formatTime } from "../../../shared/utils/format-time";
import { addBaseLayer } from "./trip-map-base-layer";
import {
  MapInsets,
  frameDay,
  frameDestination,
  pinPadding,
  popupPadding,
} from "./trip-map-view";
import { locatedActivities } from "./trip-pins";

/** Muted route line so it reads as a connector, not a competing colour. */
const ROUTE_COLOR = "#68788f";
/** Fallback world view when a day has no located activities and no trip centre. */
const DEFAULT_CENTER: L.LatLngTuple = [20, 0];
const DEFAULT_ZOOM = 2;

@Component({
  selector: "app-trip-map",
  standalone: true,
  imports: [TranslateModule],
  templateUrl: "./trip-map.component.html",
})
export class TripMapComponent implements OnDestroy {
  private readonly translate = inject(TranslateService);

  readonly day = input<TripDayResponse | null>(null);
  readonly centerLat = input<number | null>(null);
  readonly centerLng = input<number | null>(null);
  readonly selectedActivityId = input<number | null>(null);
  /** Width in pixels that the plan panel covers on the left side of the map. */
  readonly leftInset = input(0);
  /** Height in pixels that the plan sheet covers at the bottom of the map. */
  readonly bottomInset = input(0);
  /**
   * Whether a chosen pin gets a popup. Off when the list next to the map already shows
   * the same details and the map is too small to lose space to a popup.
   */
  readonly showPopups = input(true);

  readonly selectActivity = output<number>();

  private readonly mapEl =
    viewChild.required<ElementRef<HTMLElement>>("mapEl");

  private map?: L.Map;
  private readonly markers = new Map<number, L.Marker>();
  private routeLine?: L.Polyline;
  /** True once the user moved the map or chose a pin; then we stop reframing it. */
  private viewTaken = false;
  /** Stops the base layer from touching the map after the component is gone. */
  private readonly destroyed = new AbortController();

  /** Activities of the day that can actually be placed on the map. */
  private readonly located = computed(() =>
    locatedActivities(this.day()?.activities ?? []),
  );

  readonly hasLocations = computed(() => this.located().length > 0);
  readonly hiddenCount = computed(
    () => (this.day()?.activities ?? []).length - this.located().length,
  );

  constructor() {
    // Init only after the host element is in the DOM — removes the
    // "effect fires before the view exists" race entirely.
    afterNextRender(() => {
      this.map = L.map(this.mapEl().nativeElement, {
        attributionControl: true,
        maxZoom: 19,
        zoomControl: false,
      });
      // Right side, because the plan panel covers the left one on wide screens.
      L.control.zoom({ position: "topright" }).addTo(this.map);
      for (const type of ["pointerdown", "wheel"]) {
        this.mapEl().nativeElement.addEventListener(
          type,
          () => (this.viewTaken = true),
          { passive: true },
        );
      }
      // Sets the first view, which the base layer needs before it can be added.
      this.renderDay();
      void addBaseLayer(this.map, this.destroyed.signal);
      // The container's size comes from CSS alone, so one pass is enough.
      setTimeout(() => this.map?.invalidateSize());
    });

    // Re-render when the selected day or the covered width changes. Imperative
    // Leaflet only — no signal writes here (would throw NG0600).
    effect(() => {
      this.day();
      this.leftInset();
      this.showPopups();
      if (!this.map) return;
      // The covered width changes together with the layout, so measure first.
      this.map.invalidateSize({ animate: false });
      this.renderDay();
    });

    // The sheet moved: use the new free space, unless the user already chose a view.
    effect(() => {
      this.bottomInset();
      if (!this.map) return;
      this.updatePopupPadding();
      if (this.viewTaken) this.showPin(untracked(this.selectedActivityId));
      else this.frameView();
    });

    // Follow the activity that is open in the list.
    effect(() => {
      const id = this.selectedActivityId();
      if (!this.map) return;
      this.highlightPin(id);
      this.map.closePopup();
      if (id != null) this.viewTaken = true;
      this.showPin(id);
    });
  }

  ngOnDestroy(): void {
    this.destroyed.abort();
    this.map?.remove();
    this.map = undefined;
  }

  /** Parts of the map hidden behind the plan, without subscribing to them. */
  private insets(): MapInsets {
    return untracked(() => ({
      left: this.leftInset(),
      bottom: this.bottomInset(),
    }));
  }

  /** Shows the whole day, or the trip's destination if the day has no pins. */
  private frameView(): void {
    const map = this.map;
    if (!map) return;
    const pins = untracked(this.located).map(
      (a): L.LatLngTuple => [a.latitude!, a.longitude!],
    );
    const lat = untracked(this.centerLat);
    const lng = untracked(this.centerLng);

    if (pins.length > 0) frameDay(map, pins, this.insets());
    else if (lat != null && lng != null) {
      frameDestination(map, [lat, lng], this.insets());
    } else map.setView(DEFAULT_CENTER, DEFAULT_ZOOM);
  }

  /** Makes the chosen pin visible; moves the map only if it is not visible already. */
  private showPin(activityId: number | null): void {
    const marker = activityId == null ? null : this.markers.get(activityId);
    if (!this.map || !marker) return;
    // Opening a popup pans the map by itself (see popupPadding).
    if (marker.getPopup()) marker.openPopup();
    else this.map.panInside(marker.getLatLng(), pinPadding(this.insets()));
  }

  /** Popups pan the map to become visible, so they must know what the plan covers. */
  private updatePopupPadding(): void {
    const padding = popupPadding(this.insets());
    this.markers.forEach((marker) => {
      const popup = marker.getPopup();
      if (popup) Object.assign(popup.options, padding);
    });
  }

  private highlightPin(activityId: number | null): void {
    this.markers.forEach((marker, id) => {
      const selected = id === activityId;
      marker.getElement()?.classList.toggle("is-selected", selected);
      marker.setZIndexOffset(selected ? 1000 : 0);
    });
  }

  private renderDay(): void {
    const map = this.map;
    if (!map) return;

    this.markers.forEach((m) => m.remove());
    this.markers.clear();
    this.routeLine?.remove();
    this.routeLine = undefined;

    const located = this.located();
    const latlngs: L.LatLngTuple[] = [];
    located.forEach((activity, index) => {
      const latlng: L.LatLngTuple = [activity.latitude!, activity.longitude!];
      latlngs.push(latlng);
      const marker = L.marker(latlng, {
        icon: buildPinIcon(index),
        title: activity.name,
      }).addTo(map);
      if (untracked(this.showPopups)) marker.bindPopup(this.buildPopup(activity));
      marker.on("click", () => this.selectActivity.emit(activity.id));
      this.markers.set(activity.id, marker);
    });

    if (located.length >= 2) {
      this.routeLine = L.polyline(latlngs, {
        color: ROUTE_COLOR,
        weight: 3,
        opacity: 0.6,
        dashArray: "6 8",
      }).addTo(map);
    }

    this.updatePopupPadding();
    this.viewTaken = false;
    this.frameView();
    // Untracked: choosing an activity must not redraw the day and move the map back.
    this.highlightPin(untracked(this.selectedActivityId));
  }

  /** Build the popup as DOM (textContent) so user-entered names can't inject HTML. */
  private buildPopup(activity: ActivityResponse): HTMLElement {
    const root = document.createElement("div");
    root.className = "space-y-0.5";

    appendLine(root, activity.name, "font-semibold text-sm text-on-surface");

    const time = formatTimeRange(activity);
    if (time) {
      appendLine(root, time, "text-xs text-on-surface-variant tabular-nums");
    }

    const category = this.translate.instant(
      "TRIPS.CATEGORIES." + (activity.category ?? "NONE"),
    );
    appendLine(root, category, "text-xs text-on-surface-variant");

    if (activity.location) {
      appendLine(root, activity.location, "text-xs text-on-surface-variant");
    }

    return root;
  }
}

function formatTimeRange(activity: ActivityResponse): string {
  if (!activity.startTime) return "";
  const start = formatTime(activity.startTime);
  return activity.endTime ? `${start} – ${formatTime(activity.endTime)}` : start;
}

function appendLine(parent: HTMLElement, text: string, className: string): void {
  const p = document.createElement("p");
  p.className = className;
  p.textContent = text;
  parent.appendChild(p);
}

/** Numbered circle, styled by `.trip-pin` in _components.scss. */
function buildPinIcon(index: number): L.DivIcon {
  return L.divIcon({
    className: "trip-pin",
    html: `<span>${index + 1}</span>`,
    iconSize: [30, 30],
    iconAnchor: [15, 15],
    popupAnchor: [0, -18],
  });
}
