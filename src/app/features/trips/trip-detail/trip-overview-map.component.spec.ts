import { ComponentFixture, TestBed } from "@angular/core/testing";
import { TranslateModule } from "@ngx-translate/core";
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

/** The same day, with a start time for each activity. */
const withTimes = (plan: TripDayResponse, ...times: (string | null)[]) => ({
  ...plan,
  activities: plan.activities.map((a, i) => ({ ...a, startTime: times[i] })),
});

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
    TestBed.configureTestingModule({ imports: [TranslateModule.forRoot()] });
    create();
  });

  const create = () => {
    fixture = TestBed.createComponent(TripOverviewMapComponent);
    host = fixture.nativeElement;
    host.style.cssText = "display:block;width:1000px;height:400px";
  };

  const render = (inputs: Record<string, unknown>) => {
    for (const [name, value] of Object.entries(inputs)) {
      fixture.componentRef.setInput(name, value);
    }
    fixture.detectChanges();
  };
  const map = () => fixture.componentInstance["map"]!;
  const paths = () =>
    Array.from(host.querySelectorAll(".leaflet-overlay-pane path"));
  const lines = () => paths().filter((p) => p.getAttribute("fill") === "none");
  const dots = () => paths().filter((p) => p.getAttribute("fill") !== "none");
  /** Numbers of the pins, from the westernmost to the easternmost. */
  const numbersFromWest = () =>
    Array.from(host.querySelectorAll(".trip-pin"))
      .sort((a, b) => dotX(a) - dotX(b))
      .map((pin) => pin.textContent);
  const button = (key: string) =>
    host.querySelector<HTMLButtonElement>(
      `button[aria-label="TRIPS.DETAIL.MAP.${key}"]`,
    );
  const click = (key: string) => {
    button(key)!.click();
    fixture.detectChanges();
  };
  /** Animations would make the zoom level arrive later. */
  const withoutAnimations = () =>
    spyOnProperty(
      fixture.componentInstance["reducedMotion"],
      "matches",
    ).and.returnValue(true);
  /** Drags the map 100 px to the left with the mouse. */
  const drag = () => {
    const at = (x: number) => ({ bubbles: true, button: 0, clientX: x, clientY: 200 });
    // Inertia starts a frame later, when the test may have removed the map already
    map().options.inertia = false;
    const el = map().getContainer();
    el.dispatchEvent(new MouseEvent("mousedown", at(700)));
    for (const x of [650, 600]) el.dispatchEvent(new MouseEvent("mousemove", at(x)));
    el.dispatchEvent(new MouseEvent("mouseup", at(600)));
    fixture.detectChanges();
  };
  const touch = (type: string, ...xs: number[]) => {
    const target = map().getContainer();
    const touches = xs.map(
      (clientX, identifier) =>
        new Touch({ identifier, target, clientX, clientY: 200 }),
    );
    target.dispatchEvent(
      new TouchEvent(type, { bubbles: true, cancelable: true, touches }),
    );
    fixture.detectChanges();
  };
  const usePointer = (kind: "fine" | "coarse") => {
    const real = window.matchMedia.bind(window);
    spyOn(window, "matchMedia").and.callFake((query: string) =>
      query.includes("pointer")
        ? ({ matches: query === `(pointer: ${kind})` } as MediaQueryList)
        : real(query),
    );
    fixture.destroy();
    create();
  };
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
    expect(Math.abs(map().getCenter().lat - OSLO[0])).toBeLessThan(0.01);

    render({ days: [day(1, BYGDOY)] });
    expect(map().getZoom()).toBe(14);
  });

  it("joins the places of each day, but never two days", () => {
    render({ days: [day(1, BYGDOY, MAJORSTUEN), day(2, OSLO), day(3, OSLO, BYGDOY)] });
    expect(lines().length).toBe(2);
    expect(numbersFromWest()).toEqual([]);

    render({ days: [day(1, BYGDOY), day(2, OSLO)] });
    expect(lines().length).toBe(0);
  });

  it("numbers the chosen day by start time, and only that day has a line", () => {
    withoutAnimations();
    const plan = withTimes(
      day(1, OSLO, BYGDOY, MAJORSTUEN),
      "09:00:00",
      null,
      "08:00:00",
    );
    render({ days: [plan, day(2, OSLO, BYGDOY)], focusDate: "2027-02-01" });

    // From the west: Bygdøy (no time, so last), Majorstuen, Oslo
    expect(numbersFromWest()).toEqual(["3", "1", "2"]);
    expect(lines().length).toBe(1);
    expect(dots().length).toBe(2);
    expect(host.querySelector(".trip-pin[tabindex]")).toBeNull();
  });

  it("numbers two records of one date separately, like the trip page", () => {
    withoutAnimations();
    const second = { ...day(2, OSLO, BYGDOY), date: "2027-02-01" };
    render({ days: [day(1, OSLO, BYGDOY), second], focusDate: "2027-02-01" });
    expect(numbersFromWest()).toEqual(["2", "2", "1", "1"]);
    expect(lines().length).toBe(2);
  });

  it("zooms in on one day, mutes the others, and goes back", () => {
    const fills = () => dots().map((dot) => dot.getAttribute("fill"));
    withoutAnimations();
    render({ days: [day(1, BYGDOY, MAJORSTUEN), day(2, OSLO), day(3, null)] });
    const wholeTrip = map().getZoom();
    expect(fills()).toEqual(["#00628c", "#00628c", "#00628c"]);

    render({ focusDate: "2027-02-02" });
    expect(map().getZoom()).toBe(14);
    expect(fills()).toEqual(["#68788f", "#68788f"]);
    expect(numbersFromWest()).toEqual(["1"]);

    // Nothing to zoom in on: the whole trip stays in view
    render({ focusDate: "2027-02-03" });
    expect(map().getZoom()).toBe(wholeTrip);
    expect(fills()).toEqual(["#68788f", "#68788f", "#68788f"]);
    expect(lines().length).toBe(0);

    render({ focusDate: null });
    expect(map().getZoom()).toBe(wholeTrip);
    expect(new Set(fills())).toEqual(new Set(["#00628c"]));
  });

  it("ends on the last chosen day when the choice changes quickly", async () => {
    host.style.width = "500px";
    render({ days: [day(1, BYGDOY, MAJORSTUEN), day(2, OSLO)] });
    render({ focusDate: "2027-02-01" });
    render({ focusDate: "2027-02-02" });
    await new Promise((resolve) => setTimeout(resolve, 50));
    render({ focusDate: null });
    render({ focusDate: "2027-02-01" });
    await new Promise((resolve) => setTimeout(resolve, 1000));

    const expected = map().getBoundsZoom(L.latLngBounds([BYGDOY!, MAJORSTUEN!]));
    expect(map().getBounds().contains(BYGDOY!)).toBeTrue();
    expect(map().getBounds().contains(MAJORSTUEN!)).toBeTrue();
    expect(expected - map().getZoom()).toBeLessThanOrEqual(1);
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
    // The middle of what the buttons on the right leave free
    expect(dotX(dots()[0])).toBeCloseTo(280, -1);
  });

  it("leaves the wheel to the page and stays out of the Tab order", () => {
    render({ days: [day(1, OSLO)] });

    const { scrollWheelZoom, doubleClickZoom, boxZoom, keyboard } = map();
    for (const handler of [scrollWheelZoom, doubleClickZoom, boxZoom, keyboard]) {
      expect(handler?.enabled() ?? false).toBeFalse();
    }
    expect(map().getContainer().tabIndex).toBe(-1);
    expect(host.querySelector(".leaflet-interactive")).toBeNull();
    expect(host.querySelector(".leaflet-control-attribution")).not.toBeNull();
  });

  it("can be dragged with a mouse, and the reset button brings the view back", () => {
    usePointer("fine");
    withoutAnimations();
    render({ days: [day(1, BYGDOY, MAJORSTUEN)] });
    const framed = map().getCenter();
    expect(button("RESET_VIEW")).toBeNull();

    drag();
    expect(map().getCenter().distanceTo(framed)).toBeGreaterThan(100);

    click("RESET_VIEW");
    expect(map().getCenter().distanceTo(framed)).toBeLessThan(50);
    expect(button("RESET_VIEW")).toBeNull();
    expect(document.activeElement).toBe(button("ZOOM_IN"));
  });

  it("leaves one finger to the page and takes two", () => {
    usePointer("coarse");
    render({ days: [day(1, OSLO)] });
    expect(map().dragging.enabled()).toBeFalse();
    expect(getComputedStyle(map().getContainer()).touchAction).toBe("pan-x pan-y");

    touch("touchstart", 400);
    expect(button("RESET_VIEW")).toBeNull();

    touch("touchstart", 400, 500);
    expect(button("RESET_VIEW")).not.toBeNull();
  });

  it("zooms with the buttons around the part that the card does not cover", () => {
    withoutAnimations();
    render({ days: [day(1, OSLO)], leftInset: 400 });
    const x = dotX(dots()[0]);

    click("ZOOM_IN");
    expect(map().getZoom()).toBe(15);
    expect(dotX(dots()[0])).toBeCloseTo(x, -1);

    click("ZOOM_OUT");
    click("ZOOM_OUT");
    expect(map().getZoom()).toBe(13);
    expect(button("RESET_VIEW")).not.toBeNull();
  });

  it("keeps a moved view when the size changes, but not when a day is chosen", async () => {
    withoutAnimations();
    render({ days: [day(1, OSLO), day(2, BYGDOY)] });
    click("ZOOM_OUT");
    const zoom = map().getZoom();

    const resized = new Promise((resolve) => map().once("resize", resolve));
    host.style.width = "700px";
    await resized;
    render({ leftInset: 100 });
    expect(map().getZoom()).toBe(zoom);
    expect(button("RESET_VIEW")).not.toBeNull();

    render({ focusDate: "2027-02-01" });
    expect(map().getZoom()).toBe(14);
    fixture.detectChanges();
    expect(button("RESET_VIEW")).toBeNull();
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
