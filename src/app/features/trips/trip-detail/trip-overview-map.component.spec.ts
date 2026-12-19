import { ComponentFixture, TestBed } from "@angular/core/testing";
import * as L from "leaflet";
import { TripDayResponse } from "../../../core/models/trip.model";
import { TripOverviewMapComponent } from "./trip-overview-map.component";

type Coordinates = [number, number] | null;

const OSLO: Coordinates = [59.9139, 10.7522];
const BYGDOY: Coordinates = [59.9033, 10.6991];
const MAJORSTUEN: Coordinates = [59.929, 10.715];

const day = (id: number, ...places: Coordinates[]) =>
  ({
    id,
    date: `2027-02-0${id}`,
    activities: places.map((place, i) => ({
      id: id * 10 + i,
      startTime: null,
      latitude: place?.[0] ?? null,
      longitude: place?.[1] ?? null,
    })),
  }) as unknown as TripDayResponse;

describe("TripOverviewMapComponent", () => {
  let fixture: ComponentFixture<TripOverviewMapComponent>;
  let host: HTMLElement;

  beforeEach(() => {
    // No network: without WebGL the map uses image tiles, and those are left empty
    spyOn(HTMLCanvasElement.prototype, "getContext").and.returnValue(null);
    // (createTile is protected in the typings, hence the cast)
    spyOn(
      L.TileLayer.prototype as unknown as { createTile(): HTMLElement },
      "createTile",
    ).and.callFake(() => document.createElement("img"));
    fixture = TestBed.createComponent(TripOverviewMapComponent);
    host = fixture.nativeElement;
    host.style.cssText = "display:block;width:1000px;height:400px";
  });

  const render = (inputs: Record<string, unknown>) => {
    for (const [name, value] of Object.entries(inputs)) {
      fixture.componentRef.setInput(name, value);
    }
    fixture.detectChanges();
  };
  const map = () => fixture.componentInstance["map"]!;
  const dots = () =>
    Array.from(host.querySelectorAll(".leaflet-overlay-pane path"));
  /** Horizontal centre of a dot, measured from the left edge of the map. */
  const dotX = (dot: Element) => {
    const box = dot.getBoundingClientRect();
    return box.left + box.width / 2 - host.getBoundingClientRect().left;
  };

  it("shows a dot for every located activity of all days", () => {
    render({ days: [day(1, BYGDOY, null), day(2), day(3, MAJORSTUEN, OSLO)] });
    expect(dots().length).toBe(3);
  });

  it("removes the old dots when the days change", () => {
    render({ days: [day(1, BYGDOY, MAJORSTUEN)] });
    render({ days: [day(2, OSLO)] });
    expect(dots().length).toBe(1);

    render({ days: [] });
    expect(dots().length).toBe(0);
  });

  it("keeps the dots clear of the card, also when its width changes", () => {
    render({ days: [day(1, BYGDOY, MAJORSTUEN)], leftInset: 400 });
    for (const dot of dots()) expect(dotX(dot)).toBeGreaterThan(400);

    render({ leftInset: 600 });
    for (const dot of dots()) expect(dotX(dot)).toBeGreaterThan(600);
  });

  it("shows the destination until the pins arrive, and the world without both", () => {
    render({});
    expect(map().getZoom()).toBe(2);

    render({ centerLat: OSLO[0], centerLng: OSLO[1] });
    expect(map().getZoom()).toBe(11);
    expect(map().getCenter().distanceTo(OSLO)).toBeLessThan(200);

    render({ days: [day(1, BYGDOY)] });
    expect(map().getZoom()).toBe(14);
  });

  it("zooms in on one day, mutes the others, and goes back", () => {
    const fills = () => dots().map((dot) => dot.getAttribute("fill"));
    // Animations would make the zoom level arrive later
    spyOnProperty(
      fixture.componentInstance["reducedMotion"],
      "matches",
    ).and.returnValue(true);
    render({ days: [day(1, BYGDOY, MAJORSTUEN), day(2, OSLO), day(3, null)] });
    const wholeTrip = map().getZoom();
    expect(new Set(fills()).size).toBe(1);

    render({ focusDate: "2027-02-02" });
    expect(map().getZoom()).toBe(14);
    expect(map().getCenter().distanceTo(OSLO)).toBeLessThan(50);
    // The day in focus is drawn last, above the muted ones
    expect(fills()).toEqual(["#68788f", "#68788f", "#00628c"]);

    // Nothing to zoom in on: the whole trip stays in view
    render({ focusDate: "2027-02-03" });
    expect(map().getZoom()).toBe(wholeTrip);
    expect(fills()).toEqual(["#68788f", "#68788f", "#68788f"]);

    render({ focusDate: null });
    expect(map().getZoom()).toBe(wholeTrip);
    expect(new Set(fills())).toEqual(new Set(["#00628c"]));
  });

  it("frames the pins again when its size changes", async () => {
    host.style.width = "0";
    render({ days: [day(1, BYGDOY)] });
    expect(map().getZoom()).toBe(2);

    const framed = new Promise((resolve) => map().once("zoomend", resolve));
    host.style.width = "600px";
    await framed;

    expect(map().getSize().x).toBe(600);
    expect(map().getZoom()).toBe(14);
    expect(dotX(dots()[0])).toBeCloseTo(300, -1);
  });

  it("cannot be moved, zoomed or reached with Tab", () => {
    render({ days: [day(1, OSLO)] });

    const { dragging, scrollWheelZoom, doubleClickZoom, boxZoom, keyboard, touchZoom } =
      map();
    for (const handler of [
      dragging,
      scrollWheelZoom,
      doubleClickZoom,
      boxZoom,
      keyboard,
      touchZoom,
    ]) {
      expect(handler?.enabled() ?? false).toBeFalse();
    }
    const el = map().getContainer();
    expect(el.tabIndex).toBe(-1);
    expect(getComputedStyle(el).touchAction).toBe("auto");
    expect(host.querySelector(".leaflet-control-zoom")).toBeNull();
    expect(host.querySelector(".leaflet-interactive")).toBeNull();
    expect(host.querySelector(".leaflet-control-attribution")).not.toBeNull();
  });

  it("can be destroyed before and after the background is added", async () => {
    render({ days: [day(1, OSLO)] });
    expect(() => fixture.destroy()).not.toThrow();

    const other = TestBed.createComponent(TripOverviewMapComponent);
    other.detectChanges();
    await new Promise((resolve) => setTimeout(resolve));
    expect(() => other.destroy()).not.toThrow();
  });
});
