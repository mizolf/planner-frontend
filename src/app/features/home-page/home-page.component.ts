import { Component, computed, inject, OnInit, signal, ViewChild } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { NgClass } from '@angular/common';
import { RouterLink } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { catchError, map, Observable, of, startWith, Subject, switchMap } from 'rxjs';
import { UserService } from '../../core/services/user.service';
import { TripService } from '../../core/services/trip.service';
import { TripDetailResponse, TripStatus } from '../../core/models/trip.model';
import { LocalizedDatePipe } from '../../shared/pipes/localized-date.pipe';
import { coverTone } from '../../shared/utils/trip-cover';
import { CreateTripDialogComponent } from '../trips/create-trip-dialog/create-trip-dialog.component';
import { TripStatusChipComponent } from '../trips/trip-status-chip/trip-status-chip.component';
import { ActivityFeedComponent } from '../activity-feed/activity-feed.component';
import { ExploreSectionComponent } from '../explore/explore-section/explore-section.component';
import { RecommendedTripsComponent } from '../explore/recommended-trips/recommended-trips.component';
import { PlanDay } from './day-plan/day-plan';
import { DayPlanComponent } from './day-plan/day-plan.component';
import { NextTripComponent } from './next-trip/next-trip.component';

const MAX_OTHER_TRIPS = 4;

interface DetailState {
  tripId: number;
  detail: TripDetailResponse | null;
  failed: boolean;
}

@Component({
  selector: 'app-home-page',
  standalone: true,
  imports: [
    NgClass,
    RouterLink,
    TranslateModule,
    LocalizedDatePipe,
    CreateTripDialogComponent,
    TripStatusChipComponent,
    NextTripComponent,
    DayPlanComponent,
    ActivityFeedComponent,
    RecommendedTripsComponent,
    ExploreSectionComponent,
  ],
  templateUrl: './home-page.component.html',
  styleUrl: './home-page.component.scss',
})
export class HomePageComponent implements OnInit {
  @ViewChild(CreateTripDialogComponent) dialog!: CreateTripDialogComponent;
  @ViewChild(NextTripComponent) private nextTripView?: NextTripComponent;

  private userService = inject(UserService);
  private tripService = inject(TripService);

  readonly user = this.userService.currentUser;
  readonly trips = this.tripService.trips;
  readonly tripsLoading = this.tripService.loading;
  readonly tripsError = this.tripService.error;

  readonly sortedTrips = computed(() => {
    const statusOrder: Record<TripStatus, number> = {
      IN_PROGRESS: 0,
      UPCOMING: 1,
      COMPLETED: 2,
    };
    return [...this.trips()]
      .filter(t => t.status !== 'COMPLETED')
      .sort((a, b) => {
        const orderDiff = statusOrder[a.status] - statusOrder[b.status];
        if (orderDiff !== 0) return orderDiff;
        return a.startDate.localeCompare(b.startDate);
      });
  });

  readonly hasTrips = computed(() => this.trips().length > 0);
  readonly nextTrip = computed(() => this.sortedTrips()[0] ?? null);

  /** Every trip except the next one: active ones first, then completed from the newest. */
  private readonly remainingTrips = computed(() => [
    ...this.sortedTrips().slice(1),
    ...this.trips()
      .filter(t => t.status === 'COMPLETED')
      .sort((a, b) => b.endDate.localeCompare(a.endDate)),
  ]);
  readonly otherTrips = computed(() => this.remainingTrips().slice(0, MAX_OTHER_TRIPS));
  readonly hasMoreTrips = computed(() => this.remainingTrips().length > MAX_OTHER_TRIPS);

  private readonly retryDetail$ = new Subject<void>();

  /** Null while the list loads or when it failed, so that an old list never starts a request. */
  private readonly detailTripId = computed(() =>
    this.tripsLoading() || this.tripsError() ? null : (this.nextTrip()?.id ?? null),
  );

  private readonly detailState = toSignal(
    toObservable(this.detailTripId).pipe(
      switchMap(id =>
        id === null
          ? of(null)
          : this.retryDetail$.pipe(
              startWith(undefined),
              switchMap(() => this.loadDetail(id)),
            ),
      ),
    ),
    { initialValue: null },
  );

  /** The state above, but only if it belongs to the trip that is shown right now. */
  private readonly currentDetailState = computed(() => {
    const state = this.detailState();
    return state && state.tripId === this.nextTrip()?.id ? state : null;
  });
  readonly nextTripDetail = computed(() => this.currentDetailState()?.detail ?? null);
  readonly nextTripDetailFailed = computed(() => this.currentDetailState()?.failed ?? false);

  private readonly chosenDay = signal<{ tripId: number; day: PlanDay } | null>(null);
  /** The day shown on the map; a choice made for another trip does not count. */
  readonly selectedDay = computed(() => {
    const chosen = this.chosenDay();
    return chosen && chosen.tripId === this.nextTrip()?.id ? chosen.day : null;
  });

  readonly coverTone = coverTone;

  readonly greetingKey = this.getGreetingKey();

  ngOnInit(): void {
    this.tripService.loadTrips();
  }

  openCreateTripDialog(): void {
    this.dialog.open();
  }

  retryLoadTrips(): void {
    this.tripService.loadTrips();
  }

  retryLoadDetail(): void {
    this.retryDetail$.next();
  }

  onSelectDay(day: PlanDay | null): void {
    const trip = this.nextTrip();
    this.chosenDay.set(day && trip ? { tripId: trip.id, day } : null);
    if (day) this.nextTripView?.revealMap();
  }

  getFirstName(): string {
    const fullName = this.user()?.fullName ?? '';
    return fullName.split(' ')[0];
  }

  private loadDetail(tripId: number): Observable<DetailState> {
    return this.tripService.getTripDetail(tripId).pipe(
      map((detail): DetailState => ({ tripId, detail, failed: false })),
      startWith({ tripId, detail: null, failed: false }),
      // Caught here, inside switchMap, so that retry and other trips still work
      catchError(() => of({ tripId, detail: null, failed: true })),
    );
  }

  private getGreetingKey(): string {
    const hour = new Date().getHours();
    if (hour < 12) return 'HOME.GREETING_MORNING';
    if (hour < 18) return 'HOME.GREETING_AFTERNOON';
    return 'HOME.GREETING_EVENING';
  }
}
