import {
  Component,
  computed,
  OnDestroy,
  OnInit,
  ViewChild,
  inject,
  signal,
  viewChild,
} from "@angular/core";
import { ActivatedRoute, RouterLink } from "@angular/router";
import { TranslateModule } from "@ngx-translate/core";
import { NgClass } from "@angular/common";
import { Subscription } from "rxjs";
import { LG_SCREEN, mediaQuery } from "../../../shared/utils/media-query";
import { getTripStatusColor } from "../../../shared/utils/trip-status-color";
import {
  TripActivityResponse,
  TripDayResponse,
} from "../../../core/models/trip.model";
import { TripService } from "../../../core/services/trip.service";
import { UserService } from "../../../core/services/user.service";
import { ToastService } from "../../../shared/services/toast.service";
import { AddDayDialogComponent } from "./add-day-dialog.component";
import { EditDayDialogComponent } from "./edit-day-dialog.component";
import { DeleteDayDialogComponent } from "./delete-day-dialog.component";
import { EditTripDialogComponent } from "./edit-trip-dialog.component";
import { DeleteTripDialogComponent } from "./delete-trip-dialog.component";
import { LeaveTripDialogComponent } from "./leave-trip-dialog.component";
import { AddActivityDialogComponent } from "./add-activity-dialog.component";
import { EditActivityDialogComponent } from "./edit-activity-dialog.component";
import { InviteMemberDialogComponent } from "./invite-member-dialog.component";
import { TripInviteResponse } from "../../../core/models/invite.model";
import { TripCoverComponent } from "./trip-cover.component";
import { TripDayCardComponent } from "./trip-day-card.component";
import { TripMapComponent } from "./trip-map.component";
import { TripDayPickerComponent } from "./trip-day-picker.component";
import { TripDetailHeaderComponent } from "./trip-detail-header.component";
import { TripPeopleComponent } from "./trip-people.component";
import { TripChatSectionComponent } from "./trip-chat-section.component";
import { BottomSheetDirective } from "../../../shared/directives/bottom-sheet.directive";
import { LocalizedDatePipe } from "../../../shared/pipes/localized-date.pipe";

/** Panel width (27rem) plus its left margin (1rem), as set in the template. */
const PANEL_SPACE = 448;

@Component({
  selector: "app-trip-detail-page",
  standalone: true,
  imports: [
    RouterLink,
    TranslateModule,
    LocalizedDatePipe,
    NgClass,
    BottomSheetDirective,
    TripCoverComponent,
    AddDayDialogComponent,
    EditDayDialogComponent,
    AddActivityDialogComponent,
    EditActivityDialogComponent,
    DeleteDayDialogComponent,
    EditTripDialogComponent,
    DeleteTripDialogComponent,
    LeaveTripDialogComponent,
    InviteMemberDialogComponent,
    TripDayCardComponent,
    TripMapComponent,
    TripDayPickerComponent,
    TripDetailHeaderComponent,
    TripPeopleComponent,
    TripChatSectionComponent,
  ],
  templateUrl: "./trip-detail-page.component.html",
})
export class TripDetailPageComponent implements OnInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly tripService = inject(TripService);
  private readonly userService = inject(UserService);
  private readonly toastService = inject(ToastService);

  readonly trip = this.tripService.tripDetail;
  readonly loading = this.tripService.detailLoading;
  readonly error = this.tripService.detailError;
  readonly generating = this.tripService.generating;

  readonly wideScreen = mediaQuery(LG_SCREEN);
  readonly mapLeftInset = computed(() => (this.wideScreen() ? PANEL_SPACE : 0));

  private readonly sheet = viewChild(BottomSheetDirective);
  /** A fully open sheet leaves no room for pins, so frame them for the half-open one. */
  readonly mapBottomInset = computed(() => {
    const sheet = this.sheet();
    return sheet ? Math.min(sheet.coveredHeight(), sheet.halfHeight()) : 0;
  });

  /** Presentational only: tonal status-chip classes (shared with the header/cards). */
  readonly statusColor = getTripStatusColor;

  readonly currentUserRole = computed(() => {
    const t = this.trip();
    const user = this.userService.currentUser();
    if (!t || !user) return null;
    return t.members.find((m) => m.userId === user.id)?.role ?? null;
  });

  readonly isOwner = computed(() => this.currentUserRole() === "OWNER");

  readonly canEditContent = computed(() => {
    const role = this.currentUserRole();
    return role === "OWNER" || role === "EDITOR";
  });

  readonly canLeaveTrip = computed(() => {
    const role = this.currentUserRole();
    return role !== null && role !== "OWNER";
  });

  readonly currentUserId = computed(
    () => this.userService.currentUser()?.id ?? null,
  );

  private readonly userSelectedDayId = signal<number | null>(null);
  /** Activity that is open in the list and highlighted on the map. */
  readonly selectedActivityId = signal<number | null>(null);

  @ViewChild(TripDayCardComponent) private dayCard?: TripDayCardComponent;

  @ViewChild(AddDayDialogComponent) addDayDialog?: AddDayDialogComponent;
  @ViewChild(EditDayDialogComponent) editDayDialog?: EditDayDialogComponent;
  @ViewChild(DeleteDayDialogComponent)
  deleteDayDialog?: DeleteDayDialogComponent;

  @ViewChild(EditTripDialogComponent) editTripDialog?: EditTripDialogComponent;

  @ViewChild(DeleteTripDialogComponent)
  deleteTripDialog?: DeleteTripDialogComponent;

  @ViewChild(LeaveTripDialogComponent)
  leaveTripDialog?: LeaveTripDialogComponent;

  @ViewChild(AddActivityDialogComponent)
  addActivityDialog?: AddActivityDialogComponent;

  @ViewChild(EditActivityDialogComponent)
  editActivityDialog?: EditActivityDialogComponent;

  @ViewChild(InviteMemberDialogComponent)
  inviteMemberDialog?: InviteMemberDialogComponent;

  @ViewChild(TripPeopleComponent) private people?: TripPeopleComponent;

  @ViewChild(TripChatSectionComponent) private chat?: TripChatSectionComponent;

  private paramSub?: Subscription;

  readonly selectedDay = computed(() => {
    const t = this.trip();
    if (!t || t.days.length === 0) return null;
    const sorted = [...t.days].sort((a, b) => a.dayNumber - b.dayNumber);
    const explicit = this.userSelectedDayId();
    if (explicit !== null) {
      const found = t.days.find((d) => d.id === explicit);
      if (found) return found;
    }
    return sorted[0];
  });

  readonly selectedDayId = computed(() => this.selectedDay()?.id ?? null);

  ngOnInit(): void {
    this.paramSub = this.route.paramMap.subscribe((params) => {
      const raw = params.get("id");
      const id = Number(raw);
      if (raw === null || !Number.isFinite(id) || id <= 0) {
        return;
      }
      // ?day=<id> opens that day; selectedDay falls back to the first one if it is not found
      const day = this.route.snapshot.queryParamMap.get("day");
      this.userSelectedDayId.set(day === null ? null : Number(day));
      this.selectedActivityId.set(null);
      this.tripService.loadTripDetail(id);
    });
  }

  ngOnDestroy(): void {
    this.paramSub?.unsubscribe();
    this.tripService.clearTripDetail();
  }

  selectDay(id: number): void {
    this.userSelectedDayId.set(id);
    this.selectedActivityId.set(null);
  }

  onToggleActivity(id: number): void {
    this.selectedActivityId.update((current) => (current === id ? null : id));
  }

  async onSelectPin(id: number): Promise<void> {
    this.selectedActivityId.set(id);
    // Without popups the list is the only place with details, so bring it into view.
    const sheet = this.sheet();
    if (sheet?.enabled() && sheet.detent() === "peek") await sheet.moveTo("half");
    this.dayCard?.reveal(id);
  }

  openEditTrip(): void {
    const t = this.trip();
    if (!t) return;
    this.editTripDialog?.open(t);
  }

  openDeleteTrip(): void {
    const t = this.trip();
    if (!t) return;
    this.deleteTripDialog?.open(t);
  }

  onToggleVisibility(): void {
    const t = this.trip();
    if (!t) return;
    const next = t.visibility === "PUBLIC" ? "PRIVATE" : "PUBLIC";
    this.tripService.setVisibility(t.id, next).subscribe({
      next: () =>
        this.toastService.show({
          message:
            next === "PUBLIC"
              ? "TRIPS.DETAIL.VISIBILITY.PUBLISHED_TOAST"
              : "TRIPS.DETAIL.VISIBILITY.UNPUBLISHED_TOAST",
          type: "success",
        }),
      error: () =>
        this.toastService.show({
          message: "TRIPS.DETAIL.VISIBILITY.ERROR",
          type: "error",
        }),
    });
  }

  openLeaveTrip(): void {
    const t = this.trip();
    if (!t) return;
    this.leaveTripDialog?.open(t);
  }

  openAddDay(): void {
    this.addDayDialog?.open();
  }

  openEditDay(day: TripDayResponse): void {
    const t = this.trip();
    if (!t) return;
    this.editDayDialog?.open(t.id, day, t.startDate, t.endDate);
  }

  openAddActivity(day: TripDayResponse): void {
    const trip = this.trip();
    if (!trip) return;
    const bias =
      trip.latitude != null && trip.longitude != null
        ? { latitude: trip.latitude, longitude: trip.longitude }
        : null;
    this.addActivityDialog?.open(trip.id, day.id, bias);
  }

  openEditActivity(day: TripDayResponse, activity: TripActivityResponse): void {
    const trip = this.trip();
    if (!trip) return;
    const bias =
      trip.latitude != null && trip.longitude != null
        ? { latitude: trip.latitude, longitude: trip.longitude }
        : null;
    this.editActivityDialog?.open(trip.id, day.id, activity, bias);
  }

  openDeleteDay(day: TripDayResponse): void {
    const t = this.trip();
    if (!t) return;
    this.deleteDayDialog?.open(t.id, day);
  }

  openInviteMember(): void {
    const t = this.trip();
    if (!t) return;
    this.inviteMemberDialog?.open(t.id);
  }

  // The two windows share the same corner of the map, so only one is open at a time.
  closeChat(): void {
    this.chat?.close();
  }

  closePeople(): void {
    this.people?.close();
  }

  onInvited(created: TripInviteResponse): void {
    this.people?.addInvite(created);
  }
}
