import * as L from "leaflet";
import { frameDay, frameDestination } from "./trip-map-view";

const BYGDOY: L.LatLngTuple = [59.9033, 10.6991];
const MAJORSTUEN: L.LatLngTuple = [59.929, 10.715];
const INSET = 450;

describe("trip map view", () => {
  let host: HTMLElement;
  let map: L.Map;

  beforeEach(() => {
    host = document.createElement("div");
    host.style.cssText = "width:1200px;height:700px";
    document.body.appendChild(host);
    map = L.map(host, { zoomAnimation: false, maxZoom: 19 });
  });

  afterEach(() => {
    map.remove();
    host.remove();
  });

  it("keeps every pin of the day clear of the panel", () => {
    frameDay(map, [BYGDOY, MAJORSTUEN], INSET);

    for (const pin of [BYGDOY, MAJORSTUEN]) {
      const { x, y } = map.latLngToContainerPoint(pin);
      expect(x).toBeGreaterThan(INSET);
      expect(x).toBeLessThan(1200);
      expect(y).toBeGreaterThan(0);
      expect(y).toBeLessThan(700);
    }
  });

  it("centres a single pin in the free part of the map", () => {
    frameDay(map, [BYGDOY], INSET);

    const { x, y } = map.latLngToContainerPoint(BYGDOY);
    expect(x).toBeCloseTo((INSET + 1200) / 2, -1);
    expect(y).toBeCloseTo(350, -1);
    expect(map.getZoom()).toBe(14);
  });

  it("uses the whole map when nothing covers it", () => {
    frameDay(map, [BYGDOY], 0);

    expect(map.latLngToContainerPoint(BYGDOY).x).toBeCloseTo(600, -1);
  });

  it("shows the destination from further away", () => {
    frameDestination(map, MAJORSTUEN, INSET);

    expect(map.getZoom()).toBe(11);
  });
});
