import * as L from "leaflet";

const VECTOR_STYLE_URL = "https://tiles.openfreemap.org/styles/positron";
const RASTER_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";

/**
 * Fixed on purpose. Otherwise the plugin takes this text from the map server, and
 * Leaflet inserts it as HTML, so that server could run scripts in our page.
 */
const VECTOR_ATTRIBUTION =
  '<a href="https://openfreemap.org">OpenFreeMap</a> ' +
  '© <a href="https://www.openmaptiles.org/">OpenMapTiles</a>, ' +
  'data from <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';

/** How long to wait for the vector style before switching to the fallback map. */
export const STYLE_TIMEOUT_MS = 8000;

/** The small part of the MapLibre Leaflet layer that this file relies on. */
export interface VectorLayer extends L.Layer {
  getMaplibreMap(): {
    once(type: "load" | "style.load" | "error", listener: () => void): unknown;
  };
}

/**
 * Adds the calm OpenFreeMap background. If it cannot be shown (no WebGL, library or
 * style not reachable), adds greyed-out OpenStreetMap tiles instead.
 *
 * The map must already have a view. Abort `signal` when the map is destroyed.
 */
export async function addBaseLayer(
  map: L.Map,
  signal: AbortSignal,
  createVectorLayer: () => Promise<VectorLayer> = createOpenFreeMapLayer,
): Promise<void> {
  let vector: VectorLayer;
  try {
    vector = await createVectorLayer();
    if (signal.aborted) return;
    vector.addTo(map);
  } catch {
    if (!signal.aborted) addRasterLayer(map);
    return;
  }

  let settled = false;
  const settle = () => {
    settled = true;
    clearTimeout(timer);
  };
  const fallBack = () => {
    if (settled) return;
    settle();
    vector.remove();
    addRasterLayer(map);
  };

  const timer = setTimeout(fallBack, STYLE_TIMEOUT_MS);
  signal.addEventListener("abort", settle, { once: true });

  const gl = vector.getMaplibreMap();
  // The timeout covers only the style: "load" waits for a drawn frame, which a
  // background browser tab never produces.
  gl.once("style.load", () => clearTimeout(timer));
  gl.once("load", settle);
  gl.once("error", fallBack);
}

/** MapLibre is large, so it loads on demand and never delays the trip itself. */
async function createOpenFreeMapLayer(): Promise<VectorLayer> {
  if (!document.createElement("canvas").getContext("webgl2")) {
    throw new Error("WebGL 2 is not available");
  }
  const { maplibreGL } = await import("@maplibre/maplibre-gl-leaflet");
  return maplibreGL({
    style: VECTOR_STYLE_URL,
    attributionControl: { customAttribution: VECTOR_ATTRIBUTION },
  });
}

function addRasterLayer(map: L.Map): void {
  L.tileLayer(RASTER_URL, {
    maxZoom: 19,
    attribution: "© OpenStreetMap contributors",
    className: "map-tiles-muted",
  }).addTo(map);
}
