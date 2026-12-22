import { Type } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { provideHttpClient } from "@angular/common/http";
import {
  HttpTestingController,
  provideHttpClientTesting,
} from "@angular/common/http/testing";
import { provideRouter } from "@angular/router";
import { TranslateModule } from "@ngx-translate/core";
import { MyInviteResponse, TripInviteResponse } from "../../core/models/invite.model";
import {
  ActivityResponse,
  TripDayResponse,
  TripDetailResponse,
  TripMemberResponse,
} from "../../core/models/trip.model";
import { ChatMessageResponse } from "../../core/models/chat.model";
import { FeaturedTemplateResponse, TripTemplateDetailResponse } from "../../core/models/explore.model";
import { ApplyTemplateDialogComponent } from "../../features/explore/apply-template-dialog/apply-template-dialog.component";
import { StylePreviewDialogComponent } from "../../features/explore/style-preview-dialog/style-preview-dialog.component";
import { TemplatePreviewDialogComponent } from "../../features/explore/template-preview-dialog/template-preview-dialog.component";
import { TripPanelComponent } from "../../features/explore/trip-panel/trip-panel.component";
import { DeclineInviteDialogComponent } from "../../features/invites/decline-invite-dialog.component";
import { DeleteAccountDialogComponent } from "../../features/settings-page/delete-account-dialog.component";
import { CreateTripDialogComponent } from "../../features/trips/create-trip-dialog/create-trip-dialog.component";
import { AddActivityDialogComponent } from "../../features/trips/trip-detail/add-activity-dialog.component";
import { AddDayDialogComponent } from "../../features/trips/trip-detail/add-day-dialog.component";
import { CancelInviteDialogComponent } from "../../features/trips/trip-detail/cancel-invite-dialog.component";
import { DeleteDayDialogComponent } from "../../features/trips/trip-detail/delete-day-dialog.component";
import { DeleteMessageDialogComponent } from "../../features/trips/trip-detail/delete-message-dialog.component";
import { DeleteTripDialogComponent } from "../../features/trips/trip-detail/delete-trip-dialog.component";
import { EditActivityDialogComponent } from "../../features/trips/trip-detail/edit-activity-dialog.component";
import { EditDayDialogComponent } from "../../features/trips/trip-detail/edit-day-dialog.component";
import { EditTripDialogComponent } from "../../features/trips/trip-detail/edit-trip-dialog.component";
import { InviteMemberDialogComponent } from "../../features/trips/trip-detail/invite-member-dialog.component";
import { LeaveTripDialogComponent } from "../../features/trips/trip-detail/leave-trip-dialog.component";
import { RemoveMemberDialogComponent } from "../../features/trips/trip-detail/remove-member-dialog.component";
import { TripPeopleComponent } from "../../features/trips/trip-detail/trip-people.component";

const day = {
  id: 1,
  date: "2099-01-01",
  dayNumber: 1,
  activities: [],
} as unknown as TripDayResponse;
const trip = {
  id: 1,
  name: "Rome",
  startDate: "2099-01-01",
  endDate: "2099-01-03",
  days: [day],
  members: [],
  interests: [],
} as unknown as TripDetailResponse;
const pendingInvite = {
  id: 1,
  email: "ana@example.com",
  role: "EDITOR",
  expiresAt: "2099-01-01T10:00:00Z",
} as TripInviteResponse;

interface DialogCase {
  name: string;
  type: Type<{ close(): void }>;
  open: (dialog: never) => void;
  /** What has the focus after opening. Without it, the dialog itself. */
  focus?: string;
  inputs?: Record<string, unknown>;
}

const dialog = <T extends { close(): void }>(
  type: Type<T>,
  open: (dialog: T) => void,
  focus?: string,
  inputs?: Record<string, unknown>,
): DialogCase => ({ name: type.name.replace(/^_/, ""), type, open, focus, inputs });

// The button that does nothing: a hasty Enter must not delete anything.
const CANCEL = "button[data-autofocus]";

const dialogs: DialogCase[] = [
  dialog(DeclineInviteDialogComponent, (d) => d.open({ id: 1, tripName: "Rome" } as MyInviteResponse), CANCEL),
  dialog(CancelInviteDialogComponent, (d) => d.open(1, pendingInvite), CANCEL),
  dialog(RemoveMemberDialogComponent, (d) => d.open(1, { userId: 2, fullName: "Ana" } as TripMemberResponse), CANCEL),
  dialog(LeaveTripDialogComponent, (d) => d.open(trip), CANCEL),
  dialog(DeleteTripDialogComponent, (d) => d.open(trip), CANCEL),
  dialog(DeleteDayDialogComponent, (d) => d.open(1, day), CANCEL),
  dialog(DeleteMessageDialogComponent, (d) => d.open(1, { id: 1, content: "Hi" } as ChatMessageResponse), CANCEL),

  dialog(InviteMemberDialogComponent, (d) => d.open(1), "#email"),
  dialog(DeleteAccountDialogComponent, (d) => d.open(), "#password"),
  dialog(CreateTripDialogComponent, (d) => d.open(), "#name"),
  dialog(EditTripDialogComponent, (d) => d.open(trip), "#name"),
  dialog(AddDayDialogComponent, (d) => d.open(), "#title", {
    tripId: 1,
    tripStartDate: "2099-01-01",
    tripEndDate: "2099-01-03",
    existingDays: [],
  }),
  dialog(EditDayDialogComponent, (d) => d.open(1, day, "2099-01-01", "2099-01-03"), "#title"),
  dialog(AddActivityDialogComponent, (d) => d.open(1, 1, null), "#name"),
  dialog(EditActivityDialogComponent, (d) => d.open(1, 1, { id: 1, name: "Museum" } as ActivityResponse, null), "#name"),
  dialog(ApplyTemplateDialogComponent, (d) => d.open("city", { slug: "rome", name: "Rome", durationDays: 2 } as TripTemplateDetailResponse), "#startDate"),

  dialog(StylePreviewDialogComponent, (d) => d.open("city")),
  dialog(TemplatePreviewDialogComponent, (d) => d.open("city", "rome")),
  // Not with the directive: it moves by itself, but the focus follows the same rules.
  dialog(TripPanelComponent, (d) =>
    d.open(
      { kind: "template", trip: { id: 1, slug: "rome", styleSlug: "city", name: "Rome", durationDays: 2 } as FeaturedTemplateResponse },
      document.createElement("div"),
    ),
  ),
];

/**
 * The fixtures render by themselves, like the app does. With detectChanges() right after
 * open() the dialog would exist sooner than it really does, and a focus() that runs too
 * early would go unnoticed.
 */
describe("DialogDirective", () => {
  let opener: HTMLButtonElement;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [TranslateModule.forRoot()],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    opener = document.createElement("button");
    document.body.appendChild(opener);
  });

  afterEach(() => {
    opener.remove();
    document.body.style.overflow = "";
  });

  const modal = (fixture: ComponentFixture<unknown>) =>
    (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>("[aria-modal=true]");

  for (const { name, type, open, focus, inputs } of dialogs) {
    it(`${name} takes the focus and gives it back`, async () => {
      const fixture = TestBed.createComponent(type);
      for (const [key, value] of Object.entries(inputs ?? {})) {
        fixture.componentRef.setInput(key, value);
      }
      fixture.autoDetectChanges();
      opener.addEventListener("click", () =>
        fixture.ngZone!.run(() => open(fixture.componentInstance as never)),
      );

      opener.focus();
      opener.click();
      await fixture.whenStable();
      const panel = modal(fixture)!;
      const target = focus ? panel.querySelector(focus) : panel;
      expect(target).not.toBeNull();
      expect(document.activeElement).toBe(target);

      fixture.ngZone!.run(() => fixture.componentInstance.close());
      await fixture.whenStable();
      expect(modal(fixture)).toBeNull();
      expect(document.activeElement).toBe(opener);
    });
  }

  it("goes to the window around the opener when the opener is gone", async () => {
    const fixture = TestBed.createComponent(TripPeopleComponent);
    fixture.componentRef.setInput("tripId", 1);
    fixture.componentRef.setInput("members", []);
    fixture.componentRef.setInput("isOwner", true);
    fixture.autoDetectChanges();
    const host: HTMLElement = fixture.nativeElement;
    const http = TestBed.inject(HttpTestingController);

    host.querySelector<HTMLButtonElement>("[aria-haspopup]")!.click();
    await fixture.whenStable();
    http.expectOne((request) => request.method === "GET").flush([pendingInvite]);
    await fixture.whenStable();

    const cancelInvite = host.querySelector<HTMLButtonElement>("app-pending-invites-section li button")!;
    cancelInvite.focus();
    cancelInvite.click();
    await fixture.whenStable();
    modal(fixture)!.querySelector<HTMLButtonElement>("button:not([data-autofocus])")!.click();
    http.expectOne((request) => request.method === "DELETE").flush(null);
    await fixture.whenStable();

    expect(cancelInvite.isConnected).toBeFalse();
    expect(document.activeElement).toBe(host.querySelector("[role=dialog]"));
  });

  it("is not in the way while a closed dialog is still fading out", async () => {
    const fixture = TestBed.createComponent(DeleteTripDialogComponent);
    fixture.autoDetectChanges();
    const scrims = () => Array.from(document.querySelectorAll<HTMLElement>("body > .dialog-scrim"));
    scrims().forEach((scrim) => scrim.remove()); // from the tests before

    fixture.ngZone!.run(() => fixture.componentInstance.open(trip));
    await fixture.whenStable();
    fixture.ngZone!.run(() => fixture.componentInstance.close());
    await fixture.whenStable();

    // Escape in the windows below looks for an open dialog, and must not find this one.
    expect(document.querySelector("[aria-modal=true]")).toBeNull();
    const [scrim] = scrims();
    expect(scrim.inert).toBeTrue();

    while (scrim.isConnected) await new Promise(requestAnimationFrame);
  });

  it("leaves together with the page that opened it", async () => {
    const fixture = TestBed.createComponent(DeleteTripDialogComponent);
    fixture.autoDetectChanges();
    fixture.ngZone!.run(() => fixture.componentInstance.open(trip));
    await fixture.whenStable();
    const scrim = modal(fixture)!.parentElement!;

    const host = scrim.parentElement;
    fixture.destroy();
    // Not moved to the body to fade out over the next page.
    expect(scrim.parentElement).toBe(host);
  });
});
