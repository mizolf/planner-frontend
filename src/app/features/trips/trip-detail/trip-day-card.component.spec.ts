import { ComponentFixture, TestBed } from "@angular/core/testing";
import { TranslateModule } from "@ngx-translate/core";
import { TripActivityResponse } from "../../../core/models/trip.model";
import { TripDayCardComponent } from "./trip-day-card.component";

const MUSEUM: TripActivityResponse = {
  id: 7,
  name: "Museum",
  description: "Bring a jacket",
  location: "Bygdøy",
  latitude: 59.9,
  longitude: 10.7,
  startTime: "10:00:00",
  endTime: "12:00:00",
  category: "ATTRACTION",
  cost: 18,
};

describe("TripDayCardComponent", () => {
  let fixture: ComponentFixture<TripDayCardComponent>;
  let host: HTMLElement;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [TripDayCardComponent, TranslateModule.forRoot()],
    });
    fixture = TestBed.createComponent(TripDayCardComponent);
    fixture.componentRef.setInput("day", {
      id: 1,
      dayNumber: 1,
      date: "2027-02-11",
      title: null,
      notes: null,
      activities: [MUSEUM],
    });
    fixture.detectChanges();
    host = fixture.nativeElement;
  });

  const row = () => host.querySelector<HTMLButtonElement>("[aria-expanded]")!;
  const details = () => host.querySelector("#activity-details-7")!;
  const editButton = () => details().querySelector("button");

  it("keeps the details closed and out of reach until the activity is selected", () => {
    expect(row().getAttribute("aria-expanded")).toBe("false");
    expect(details().hasAttribute("inert")).toBeTrue();

    fixture.componentRef.setInput("selectedActivityId", 7);
    fixture.detectChanges();

    expect(row().getAttribute("aria-expanded")).toBe("true");
    expect(details().hasAttribute("inert")).toBeFalse();
    expect(details().textContent).toContain("Bring a jacket");
  });

  it("asks to open the activity instead of editing it when the row is clicked", () => {
    fixture.componentRef.setInput("canEditActivity", true);
    fixture.detectChanges();
    const toggled = jasmine.createSpy("toggled");
    const edited = jasmine.createSpy("edited");
    fixture.componentInstance.toggleActivity.subscribe(toggled);
    fixture.componentInstance.editActivity.subscribe(edited);

    row().click();
    expect(toggled).toHaveBeenCalledOnceWith(7);
    expect(edited).not.toHaveBeenCalled();

    editButton()!.click();
    expect(edited).toHaveBeenCalledOnceWith(MUSEUM);
  });

  it("gives viewers the details but no edit button", () => {
    fixture.componentRef.setInput("selectedActivityId", 7);
    fixture.detectChanges();

    expect(details().textContent).toContain("Bring a jacket");
    expect(editButton()).toBeNull();
  });
});
