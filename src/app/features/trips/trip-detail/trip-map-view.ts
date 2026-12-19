import * as L from "leaflet";

/** Free space kept between the pins and the edges of the visible map. */
const EDGE = 48;
const MAX_ZOOM_DAY = 16;

/**
 * Frames `points` in the part of the map that is not covered by the plan panel.
 * `leftInset` is the width, in pixels, hidden behind that panel.
 */
export function frameDay(
  map: L.Map,
  points: L.LatLngTuple[],
  leftInset: number,
): void {
  // One pin has no extent, so cap the zoom lower to keep some surroundings.
  frame(map, points, leftInset, points.length === 1 ? 14 : MAX_ZOOM_DAY);
}

/** Frames the trip's destination, for a day that has no pins. */
export function frameDestination(
  map: L.Map,
  center: L.LatLngTuple,
  leftInset: number,
): void {
  frame(map, [center], leftInset, 11);
}

/** Keeps an opened popup clear of the plan panel and the map edges. */
export function popupPadding(leftInset: number): L.PopupOptions {
  return {
    autoPanPaddingTopLeft: [leftInset + 16, 16],
    autoPanPaddingBottomRight: [EDGE, EDGE],
  };
}

function frame(
  map: L.Map,
  points: L.LatLngTuple[],
  leftInset: number,
  maxZoom: number,
): void {
  map.fitBounds(L.latLngBounds(points), {
    paddingTopLeft: [leftInset + EDGE, EDGE],
    paddingBottomRight: [EDGE, EDGE],
    maxZoom,
  });
}
