import { Component, computed, ElementRef, inject, input, output } from '@angular/core';
import { NgClass } from '@angular/common';
import { RouterLink } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { TripDetailResponse, TripResponse } from '../../../core/models/trip.model';
import { LocalizedDatePipe } from '../../../shared/pipes/localized-date.pipe';
import { buildDayPlan, PlanDay } from './day-plan';

/** What is planned for each day of the trip. Choosing a day shows it on the map above. */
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
  /** yyyy-MM-dd of the chosen day; null when the whole trip is shown. */
  readonly selectedDate = input<string | null>(null);

  /** Null means the whole trip again. */
  readonly selectDay = output<PlanDay | null>();
  readonly retry = output<void>();

  readonly plan = computed(() => {
    const detail = this.detail();
    return detail ? buildDayPlan(this.trip(), detail.days) : null;
  });

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  toggle(day: PlanDay): void {
    this.selectDay.emit(day.date === this.selectedDate() ? null : day);
  }

  showWholeTrip(): void {
    // This button disappears, so hand the focus to the day that was chosen.
    this.host.nativeElement
      .querySelector<HTMLElement>('[aria-pressed="true"]')
      ?.focus({ preventScroll: true });
    this.selectDay.emit(null);
  }
}
