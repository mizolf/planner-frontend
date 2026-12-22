import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, input, output } from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';
import { TripResponse } from '../../../core/models/trip.model';
import { LocalizedDateRangePipe } from '../../../shared/pipes/localized-date-range.pipe';
import { LocalizedDatePipe } from '../../../shared/pipes/localized-date.pipe';
import { PluralPipe } from '../../../shared/pipes/plural.pipe';
import { buildTimeline } from '../../../shared/utils/trip-timeline';
import { FeaturedTripComponent } from '../featured-trip/featured-trip.component';
import { TripRowComponent } from '../trip-row/trip-row.component';

const DAYS_IN_WEEK = 7;
const FIRST_DAY_IN_WEEKS = 3 * DAYS_IN_WEEK;

/** The active trips from today on, with the free time between them. */
@Component({
  selector: 'app-trip-timeline',
  standalone: true,
  imports: [
    NgTemplateOutlet,
    TranslateModule,
    LocalizedDatePipe,
    LocalizedDateRangePipe,
    PluralPipe,
    FeaturedTripComponent,
    TripRowComponent,
  ],
  templateUrl: './trip-timeline.component.html',
})
export class TripTimelineComponent {
  /** Active trips in the order of `groupTrips()`. */
  readonly trips = input.required<TripResponse[]>();

  /** The first free day (yyyy-MM-dd) of the free time the user wants to plan. */
  readonly plan = output<string>();

  readonly items = computed(() => buildTimeline(this.trips()));
  readonly firstTrip = computed(() => this.trips()[0]);
  readonly isTravelling = computed(() => this.firstTrip()?.status === 'IN_PROGRESS');
  readonly today = new Date();

  /** Number and translation key: days up to 20, then whole weeks. */
  freeLength(days: number): { count: number; key: string } {
    return days < FIRST_DAY_IN_WEEKS
      ? { count: days, key: 'MY_TRIPS.TIMELINE.FREE_DAYS' }
      : { count: Math.floor(days / DAYS_IN_WEEK), key: 'MY_TRIPS.TIMELINE.FREE_WEEKS' };
  }
}
