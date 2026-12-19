import { Component, computed, ElementRef, input, viewChild } from '@angular/core';
import { NgClass } from '@angular/common';
import { RouterLink } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { TripDetailResponse, TripResponse } from '../../../core/models/trip.model';
import { LocalizedDatePipe } from '../../../shared/pipes/localized-date.pipe';
import { LG_SCREEN, mediaQuery } from '../../../shared/utils/media-query';
import { coverLabel, coverTone } from '../../../shared/utils/trip-cover';
import { TripBudgetComponent } from '../../trips/trip-budget/trip-budget.component';
import { TripOverviewMapComponent } from '../../trips/trip-detail/trip-overview-map.component';
import { locatedActivities } from '../../trips/trip-detail/trip-pins';
import { TripStatusChipComponent } from '../../trips/trip-status-chip/trip-status-chip.component';
import { PlanDay } from '../day-plan/day-plan';

/** Card width (25rem) plus its left margin (1rem), as set in the template. */
const CARD_SPACE = 416;

/** The next trip: a map of all its places with a summary card over it. */
@Component({
  selector: 'app-next-trip',
  standalone: true,
  imports: [
    NgClass,
    RouterLink,
    TranslateModule,
    LocalizedDatePipe,
    TripBudgetComponent,
    TripOverviewMapComponent,
    TripStatusChipComponent,
  ],
  templateUrl: './next-trip.component.html',
})
export class NextTripComponent {
  readonly trip = input.required<TripResponse>();
  /** Null until the details arrive; the card and the destination are shown without them. */
  readonly detail = input.required<TripDetailResponse | null>();
  /** The day chosen in the day plan; null shows the whole trip. */
  readonly selectedDay = input<PlanDay | null>(null);

  private readonly mapArea = viewChild.required<ElementRef<HTMLElement>>('mapArea');
  private readonly wideScreen = mediaQuery(LG_SCREEN);

  readonly days = computed(() => this.detail()?.days ?? []);
  /** Why the chosen day has nothing on the map: a translation key, or null if it has. */
  readonly emptyDayNote = computed(() => {
    const selected = this.selectedDay();
    if (!selected) return null;
    if (selected.activities.length === 0) return 'HOME.DAY_PLAN.NOTHING_PLANNED';
    const onMap = this.days()
      .filter((day) => day.date === selected.date)
      .some((day) => locatedActivities(day.activities).length > 0);
    return onMap ? null : 'TRIPS.DETAIL.MAP.NO_LOCATIONS';
  });
  readonly mapLeftInset = computed(() => (this.wideScreen() ? CARD_SPACE : 0));
  readonly tone = computed(() => coverTone(this.trip().id));
  readonly coverLabel = computed(() => coverLabel(this.trip().destination));

  /** Below lg the map can be off the screen when a day is chosen, so bring it back. */
  revealMap(): void {
    if (this.wideScreen()) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.mapArea().nativeElement.scrollIntoView({
      block: 'nearest',
      behavior: reduced ? 'auto' : 'smooth',
    });
  }
}
