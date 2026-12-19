import { Component, computed, input, output } from '@angular/core';
import { NgClass } from '@angular/common';
import { RouterLink } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { TripDetailResponse, TripResponse } from '../../../core/models/trip.model';
import { LocalizedDatePipe } from '../../../shared/pipes/localized-date.pipe';
import { buildDayPlan } from './day-plan';

/** What is planned for each day of the trip, as a strip of links to those days. */
@Component({
  selector: 'app-day-plan',
  standalone: true,
  imports: [NgClass, RouterLink, TranslateModule, LocalizedDatePipe],
  templateUrl: './day-plan.component.html',
})
export class DayPlanComponent {
  readonly trip = input.required<TripResponse>();
  /** Null while the details are loading or when they could not be loaded. */
  readonly detail = input.required<TripDetailResponse | null>();
  readonly failed = input(false);

  readonly retry = output<void>();

  readonly plan = computed(() => {
    const detail = this.detail();
    return detail ? buildDayPlan(this.trip(), detail.days) : null;
  });
}
