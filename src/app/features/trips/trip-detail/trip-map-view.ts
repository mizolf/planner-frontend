import * as L from "leaflet";

/** Free space kept between the pins and the edges of the visible map. */
const EDGE = 48;
/** On a short map (a phone on its side) the edges may take at most this share. */
const MAX_EDGE_SHARE = 0.2;
const MAX_ZOOM_DAY = 16;

/** World view, for a trip without pins and without a destination on the map. */
export const WORLD_CENTER: L.LatLngTuple = [20, 0];
export const WORLD_ZOOM = 2;

/** Pixels of the map that are hidden behind the plan: a side panel or a bottom sheet. */
export interface MapInsets {
  left: number;
  bottom: number;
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
    paddingBottomRight: [EDGE, insets.bottom + edgeY],
    maxZoom,
    animate,
  });
}
