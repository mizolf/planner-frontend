import { Component, computed, input } from '@angular/core';
import { NgClass } from '@angular/common';
import { RouterLink } from '@angular/router';
import { TripResponse, TripStatus } from '../../../core/models/trip.model';
import { LocalizedDateRangePipe } from '../../../shared/pipes/localized-date-range.pipe';
import { TripTimingPipe } from '../../../shared/pipes/trip-timing.pipe';
import { TripPhotoComponent } from '../trip-photo/trip-photo.component';

const TIMING_COLORS: Record<TripStatus, string> = {
  IN_PROGRESS: 'text-tertiary',
  UPCOMING: 'text-primary',
  COMPLETED: 'text-on-surface-variant',
};

/** One trip in a list. */
@Component({
  selector: 'app-trip-row',
  standalone: true,
  imports: [NgClass, RouterLink, LocalizedDateRangePipe, TripTimingPipe, TripPhotoComponent],
  templateUrl: './trip-row.component.html',
})
export class TripRowComponent {
  readonly trip = input.required<TripResponse>();

  readonly timingColor = computed(() => TIMING_COLORS[this.trip().status]);
}
