import { Component, computed, ElementRef, inject, OnInit, signal, viewChild, ViewChild } from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';
import { LanguageService } from '../../core/services/language.service';
import { TripService } from '../../core/services/trip.service';
import { daysUntil } from '../../shared/utils/days-until';
import { formatRelativeDays } from '../../shared/utils/relative-days';
import { groupTrips } from '../../shared/utils/trip-groups';
import { searchTrips } from '../../shared/utils/trip-search';
import { CreateTripDialogComponent } from '../trips/create-trip-dialog/create-trip-dialog.component';
import { CompletedTripComponent } from './completed-trip/completed-trip.component';
import { TripRowComponent } from './trip-row/trip-row.component';
import { TripTimelineComponent } from './trip-timeline/trip-timeline.component';

@Component({
  selector: 'app-my-trips-page',
  standalone: true,
  imports: [
    TranslateModule,
    CreateTripDialogComponent,
    TripTimelineComponent,
    TripRowComponent,
    CompletedTripComponent,
  ],
  templateUrl: './my-trips-page.component.html',
})
export class MyTripsPageComponent implements OnInit {
  @ViewChild(CreateTripDialogComponent) dialog!: CreateTripDialogComponent;
  private searchInput = viewChild<ElementRef<HTMLInputElement>>('searchInput');

  private tripService = inject(TripService);
  private currentLang = inject(LanguageService).currentLang;

  readonly trips = this.tripService.trips;
  readonly tripsLoading = this.tripService.loading;
  readonly tripsError = this.tripService.error;

  readonly hasTrips = computed(() => this.trips().length > 0);
  readonly groups = computed(() => groupTrips(this.trips()));
  readonly activeTrips = computed(() => {
    const { featured, upcoming } = this.groups();
    return featured ? [featured, ...upcoming] : [];
  });
  readonly isTravelling = computed(() => this.groups().featured?.status === 'IN_PROGRESS');

  /** When the running trip ends, in words; null when no trip is running. */
  readonly returnTime = computed(() => {
    const trip = this.groups().featured;
    return trip && this.isTravelling() ? this.timeUntil(trip.endDate) : null;
  });

  /** When the first upcoming trip starts, in words; null when there is none. */
  readonly departureTime = computed(() => {
    const trip = this.activeTrips().find((t) => t.status === 'UPCOMING');
    return trip ? this.timeUntil(trip.startDate) : null;
  });

  readonly searchTerm = signal('');
  readonly isSearching = computed(() => this.searchTerm().trim() !== '');
  readonly searchResults = computed(() =>
    searchTrips(this.trips(), this.searchTerm(), this.currentLang()),
  );

  ngOnInit(): void {
    this.tripService.loadTrips();
  }

  openCreateTripDialog(startDate?: string): void {
    this.dialog.open(startDate);
  }

  retryLoadTrips(): void {
    this.tripService.loadTrips();
  }

  /** The button that calls this disappears, so the focus goes back to the field. */
  clearSearch(): void {
    this.searchTerm.set('');
    this.searchInput()?.nativeElement.focus();
  }

  /** Never in the past, also when the server is already in another day than the browser. */
  private timeUntil(date: string): string {
    return formatRelativeDays(Math.max(daysUntil(date), 0), this.currentLang());
  }
}
