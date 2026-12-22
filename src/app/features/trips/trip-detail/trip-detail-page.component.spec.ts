import { TestBed } from "@angular/core/testing";
import { provideHttpClient } from "@angular/common/http";
import {
  HttpTestingController,
  provideHttpClientTesting,
} from "@angular/common/http/testing";
import { provideRouter } from "@angular/router";
import { RouterTestingHarness } from "@angular/router/testing";
import { TranslateModule } from "@ngx-translate/core";
import { environment } from "../../../../environments/environment";
import { TripDetailHeaderComponent } from "./trip-detail-header.component";
import { TripDetailPageComponent } from "./trip-detail-page.component";

const detail = (id: number, dayIds: number[]) => ({
  id,
  days: dayIds.map((dayId, i) => ({ id: dayId, dayNumber: i + 1, activities: [] })),
  members: [],
});

describe("TripDetailPageComponent selected day", () => {
  let harness: RouterTestingHarness;
  let http: HttpTestingController;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([{ path: "trips/:id", component: TripDetailPageComponent }]),
      ],
    });
    // Only the choice of the day is tested here, so leave out the map and the dialogs
    TestBed.overrideComponent(TripDetailPageComponent, {
      set: { template: "", imports: [] },
    });
    http = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create();
  });

  const open = async (id: number, query: string, dayIds: number[]) => {
    const page = await harness.navigateByUrl(
      `/trips/${id}${query}`,
      TripDetailPageComponent,
    );
    http.expectOne(`${environment.apiUrl}/trips/${id}`).flush(detail(id, dayIds));
    return page;
  };

  it("opens the day from the URL", async () => {
    const page = await open(1, "?day=12", [11, 12, 13]);
    expect(page.selectedDayId()).toBe(12);
  });

  it("opens the first day without the parameter", async () => {
    const page = await open(1, "", [11, 12, 13]);
    expect(page.selectedDayId()).toBe(11);
  });

  for (const day of ["99", "abc", ""]) {
    it(`opens the first day for ?day=${day}`, async () => {
      const page = await open(1, `?day=${day}`, [11, 12, 13]);
      expect(page.selectedDayId()).toBe(11);
    });
  }

  it("lets the user choose another day", async () => {
    const page = await open(1, "?day=12", [11, 12, 13]);
    page.selectDay(13);
    expect(page.selectedDayId()).toBe(13);
  });

  it("does not carry the day over to another trip", async () => {
    await open(1, "?day=12", [11, 12, 13]);
    // Day 12 does not exist twice in reality; here it exposes a value that was kept
    const page = await open(2, "", [21, 12]);
    expect(page.selectedDayId()).toBe(21);
  });

  it("uses the new day when both the trip and the day change", async () => {
    await open(1, "?day=12", [11, 12, 13]);
    const page = await open(2, "?day=22", [21, 22]);
    expect(page.selectedDayId()).toBe(22);
  });
});

describe("TripDetailHeaderComponent", () => {
  it("leads back to my trips, the active item of the navigation", () => {
    TestBed.configureTestingModule({
      imports: [TripDetailHeaderComponent, TranslateModule.forRoot()],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    const fixture = TestBed.createComponent(TripDetailHeaderComponent);
    fixture.componentRef.setInput("trip", {
      ...detail(1, []),
      name: "Oslo",
      startDate: "2027-02-11",
      endDate: "2027-02-18",
      status: "PLANNED",
    });
    fixture.detectChanges();
    const links: HTMLAnchorElement[] = Array.from(
      fixture.nativeElement.querySelectorAll("a"),
    );
    const back = links.find((link) => link.textContent!.includes("TRIPS.DETAIL.BACK"))!;
    expect(back.getAttribute("href")).toBe("/my-trips");
  });
});
