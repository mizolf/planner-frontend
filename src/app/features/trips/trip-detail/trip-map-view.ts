import * as L from "leaflet";

/** Free space kept between the pins and the edges of the visible map. */
const EDGE = 48;
/** On a short map (a phone on its side) the edges may take at most this share. */
const MAX_EDGE_SHARE = 0.2;
const MAX_ZOOM_DAY = 16;

/** World view, for a trip without pins and without a destination on the map. */
export const WORLD_CENTER: L.LatLngTuple = [20, 0];
export const WORLD_ZOOM = 2;

/** Muted, so the route reads as a connector and not as a competing colour. */
export const ROUTE_LINE: L.PolylineOptions = {
  color: "#68788f",
  weight: 3,
  opacity: 0.6,
  dashArray: "6 8",
};

/** Numbered circle, styled by `.trip-pin` in _components.scss. */
export function buildPinIcon(index: number): L.DivIcon {
  return L.divIcon({
    className: "trip-pin",
    html: `<span>${index + 1}</span>`,
    iconSize: [30, 30],
    iconAnchor: [15, 15],
    popupAnchor: [0, -18],
  });
}

/** Pixels of the map that are covered: by the plan, a card or a column of buttons. */
export interface MapInsets {
  left: number;
  bottom: number;
  right?: number;
}

/**
 * Frames `points` in the part of the map that the plan does not cover. Leaflet decides
 * whether to animate the move, unless `animate` says so.
 */
export function frameDay(
  map: L.Map,
  points: L.LatLngTuple[],
  insets: MapInsets,
  animate?: boolean,
): void {
  // One pin has no extent, so cap the zoom lower to keep some surroundings.
  frame(map, points, insets, points.length === 1 ? 14 : MAX_ZOOM_DAY, animate);
}

/** Frames the trip's destination, for a day that has no pins. */
export function frameDestination(
  map: L.Map,
  center: L.LatLngTuple,
  insets: MapInsets,
  animate?: boolean,
): void {
  frame(map, [center], insets, 11, animate);
}

/** Keeps an opened popup clear of the plan and the map edges. */
export function popupPadding(insets: MapInsets): L.PopupOptions {
  return {
    autoPanPaddingTopLeft: [insets.left + 16, 16],
    autoPanPaddingBottomRight: [EDGE, insets.bottom + EDGE],
  };
}

/** Keeps a chosen pin clear of the plan, the map edges and the buttons at the top. */
export function pinPadding(insets: MapInsets): L.PanInsideOptions {
  return {
    paddingTopLeft: [insets.left + EDGE, EDGE + 24],
    paddingBottomRight: [EDGE + 24, insets.bottom + EDGE],
  };
}

function frame(
  map: L.Map,
  points: L.LatLngTuple[],
  insets: MapInsets,
  maxZoom: number,
  animate?: boolean,
): void {
  const freeHeight = map.getSize().y - insets.bottom;
  const edgeY = Math.min(EDGE, Math.max(0, freeHeight * MAX_EDGE_SHARE));
  map.fitBounds(L.latLngBounds(points), {
    paddingTopLeft: [insets.left + EDGE, edgeY],
    paddingBottomRight: [(insets.right ?? 0) + EDGE, insets.bottom + edgeY],
    maxZoom,
    animate,
  });
}
