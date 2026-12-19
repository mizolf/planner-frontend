import * as L from "leaflet";
import {
  STYLE_TIMEOUT_MS,
  VectorLayer,
  addBaseLayer,
} from "./trip-map-base-layer";

/** Stands in for the MapLibre layer: records listeners so a test can fire them. */
class FakeVectorLayer extends L.Layer implements VectorLayer {
  private readonly glListeners: Record<string, (() => void)[]> = {};

  override onAdd(): this {
    return this;
  }

  override onRemove(): this {
    return this;
  }

  getMaplibreMap() {
    return {
      once: (type: string, listener: () => void) =>
        (this.glListeners[type] ??= []).push(listener),
    };
  }

  emitGl(type: string): void {
    const pending = this.glListeners[type] ?? [];
    this.glListeners[type] = [];
    pending.forEach((listener) => listener());
  }
}

describe("addBaseLayer", () => {
  let host: HTMLElement;
  let map: L.Map;
  let abort: AbortController;
  let vector: FakeVectorLayer;

  const rasterLayers = () => {
    const found: L.TileLayer[] = [];
    map.eachLayer((layer) => {
      if (layer instanceof L.TileLayer) found.push(layer);
    });
    return found;
  };

  beforeEach(() => {
    jasmine.clock().install();
    host = document.createElement("div");
    document.body.appendChild(host);
    // Zero-sized on purpose: Leaflet then requests no tiles over the network.
    map = L.map(host).setView([59.91, 10.75], 12);
    abort = new AbortController();
    vector = new FakeVectorLayer();
  });

  afterEach(() => {
    abort.abort();
    map.remove();
    host.remove();
    jasmine.clock().uninstall();
  });

  it("shows only the vector layer when it loads", async () => {
    await addBaseLayer(map, abort.signal, async () => vector);
    vector.emitGl("style.load");
    vector.emitGl("load");
    jasmine.clock().tick(STYLE_TIMEOUT_MS);

    expect(map.hasLayer(vector)).toBeTrue();
    expect(rasterLayers().length).toBe(0);
  });

  it("falls back to OpenStreetMap when the vector layer cannot be created", async () => {
    await addBaseLayer(map, abort.signal, async () => {
      throw new Error("no WebGL");
    });

    expect(rasterLayers().length).toBe(1);
  });

  it("replaces the vector layer when it fails before it has loaded", async () => {
    await addBaseLayer(map, abort.signal, async () => vector);
    vector.emitGl("error");

    expect(map.hasLayer(vector)).toBeFalse();
    expect(rasterLayers().length).toBe(1);
  });

  it("falls back only once when an error and the timeout both happen", async () => {
    await addBaseLayer(map, abort.signal, async () => vector);
    vector.emitGl("error");
    jasmine.clock().tick(STYLE_TIMEOUT_MS);

    expect(rasterLayers().length).toBe(1);
  });

  it("falls back when the style does not arrive in time", async () => {
    await addBaseLayer(map, abort.signal, async () => vector);
    jasmine.clock().tick(STYLE_TIMEOUT_MS);

    expect(map.hasLayer(vector)).toBeFalse();
    expect(rasterLayers().length).toBe(1);
  });

  it("keeps the vector layer when a single tile fails after loading", async () => {
    await addBaseLayer(map, abort.signal, async () => vector);
    vector.emitGl("style.load");
    vector.emitGl("load");
    vector.emitGl("error");

    expect(map.hasLayer(vector)).toBeTrue();
    expect(rasterLayers().length).toBe(0);
  });

  it("adds nothing when the page closed while the library was loading", async () => {
    const pending = addBaseLayer(map, abort.signal, async () => vector);
    abort.abort();
    await pending;

    expect(map.hasLayer(vector)).toBeFalse();
    expect(rasterLayers().length).toBe(0);
  });

  it("does not touch the map when the page closes before the style arrives", async () => {
    await addBaseLayer(map, abort.signal, async () => vector);
    abort.abort();
    jasmine.clock().tick(STYLE_TIMEOUT_MS);

    expect(rasterLayers().length).toBe(0);
  });
});
