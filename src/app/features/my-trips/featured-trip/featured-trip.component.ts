import { Component, computed, input } from '@angular/core';
import { NgClass } from '@angular/common';
import { RouterLink } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { TripResponse } from '../../../core/models/trip.model';
import { LocalizedDateRangePipe } from '../../../shared/pipes/localized-date-range.pipe';
import { currentTripDay, TripTimingPipe } from '../../../shared/pipes/trip-timing.pipe';
import { TripPhotoComponent } from '../trip-photo/trip-photo.component';

/** With more days the marks would be too thin to count. */
const MAX_DAY_MARKS = 21;

type DayMark = 'past' | 'today' | 'future';

/** The large card of the running or the next trip. */
@Component({
  selector: 'app-featured-trip',
  standalone: true,
  imports: [NgClass, RouterLink, TranslateModule, LocalizedDateRangePipe, TripTimingPipe, TripPhotoComponent],
  templateUrl: './featured-trip.component.html',
})
export class FeaturedTripComponent {
  readonly trip = input.required<TripResponse>();

  readonly isRunning = computed(() => this.trip().status === 'IN_PROGRESS');

  /** One mark per day of a running trip; empty for the others. */
  readonly dayMarks = computed<DayMark[]>(() => {
    if (!this.isRunning()) return [];
    const { day, total } = currentTripDay(this.trip());
    if (total > MAX_DAY_MARKS) return [];
    return Array.from({ length: total }, (_, index) => {
      if (index + 1 === day) return 'today';
      return index + 1 < day ? 'past' : 'future';
    });
  });
}
