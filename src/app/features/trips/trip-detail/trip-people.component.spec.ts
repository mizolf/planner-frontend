import { ComponentFixture, TestBed } from "@angular/core/testing";
import { provideHttpClient } from "@angular/common/http";
import { provideHttpClientTesting } from "@angular/common/http/testing";
import { TranslateModule } from "@ngx-translate/core";
import { TripMemberResponse } from "../../../core/models/trip.model";
import { TripPeopleComponent } from "./trip-people.component";

const member = (userId: number): TripMemberResponse => ({
  userId,
  fullName: `Member ${userId}`,
  email: `m${userId}@example.com`,
  role: userId === 1 ? "OWNER" : "EDITOR",
  joinedAt: "2026-12-01T10:00:00Z",
});

describe("TripPeopleComponent", () => {
  let fixture: ComponentFixture<TripPeopleComponent>;
  let host: HTMLElement;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [TripPeopleComponent, TranslateModule.forRoot()],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    fixture = TestBed.createComponent(TripPeopleComponent);
    fixture.componentRef.setInput("tripId", 1);
    fixture.componentRef.setInput("members", [1, 2, 3, 4, 5].map(member));
    fixture.componentRef.setInput("currentUserId", 1);
    fixture.detectChanges();
    host = fixture.nativeElement;
  });

  const trigger = () => host.querySelector<HTMLButtonElement>("[aria-haspopup]")!;
  const popover = () => host.querySelector<HTMLElement>("[role=dialog]");
  const escape = () => {
    trigger().dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
    );
    fixture.detectChanges();
  };
  const open = () => {
    trigger().click();
    fixture.detectChanges();
  };

  it("opens with all members and announces that it did", () => {
    const opened = jasmine.createSpy("opened");
    fixture.componentInstance.opened.subscribe(opened);
    expect(popover()).toBeNull();

    open();

    expect(opened).toHaveBeenCalledTimes(1);
    expect(popover()!.querySelectorAll("app-trip-members-section li").length).toBe(5);
  });

  it("moves the focus into the window and back to the button", () => {
    trigger().focus();
    open();
    TestBed.flushEffects();
    expect(document.activeElement).toBe(popover());

    escape();
    expect(document.activeElement).toBe(trigger());
  });

  it("shows three avatars and the number of the others", () => {
    expect(trigger().textContent).toContain("+2");
  });

  it("closes on Escape, but not while a dialog on top of it is open", () => {
    open();
    const dialog = document.createElement("div");
    dialog.setAttribute("aria-modal", "true");
    document.body.appendChild(dialog);
    escape();
    expect(popover()).not.toBeNull();

    dialog.remove();
    escape();
    expect(popover()).toBeNull();
  });

  it("lets only the owner invite people", () => {
    expect(host.querySelectorAll("button").length).toBe(1);

    fixture.componentRef.setInput("isOwner", true);
    fixture.detectChanges();
    expect(host.querySelectorAll("button").length).toBe(2);
  });
});
