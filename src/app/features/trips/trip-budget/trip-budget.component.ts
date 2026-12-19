import { Component, computed, input } from '@angular/core';
import { DecimalPipe, NgClass } from '@angular/common';
import { TranslateModule } from '@ngx-translate/core';
import { TripDetailResponse } from '../../../core/models/trip.model';

/** Budget vs spent with a progress bar; only the spent amount when the trip has no budget. */
@Component({
  selector: 'app-trip-budget',
  standalone: true,
  imports: [DecimalPipe, NgClass, TranslateModule],
  templateUrl: './trip-budget.component.html',
})
export class TripBudgetComponent {
  readonly trip = input.required<TripDetailResponse>();

  readonly totalSpent = computed(() =>
    this.trip().days.reduce(
      (sum, d) => sum + d.activities.reduce((s, a) => s + (a.cost ?? 0), 0),
      0,
    ),
  );
  readonly hasSpent = computed(() => this.totalSpent() > 0);
  readonly hasBudget = computed(() => {
    const b = this.trip().budget;
    return b != null && b > 0;
  });
  readonly overBudget = computed(() => {
    const b = this.trip().budget;
    return b != null && this.totalSpent() > b;
  });
  /** Spent as a % of budget (can exceed 100 when over budget). */
  readonly spentPercent = computed(() => {
    const b = this.trip().budget;
    if (b == null || b <= 0) return 0;
    return Math.round((this.totalSpent() / b) * 100);
  });
  /** Bar fill width, capped at 100% even when over budget. */
  readonly barWidth = computed(() => Math.min(100, this.spentPercent()));
}
