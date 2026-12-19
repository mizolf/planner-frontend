import { Component, computed, inject, input } from '@angular/core';
import { NgClass } from '@angular/common';
import { TranslateModule } from '@ngx-translate/core';
import { TripResponse } from '../../../core/models/trip.model';
import { LanguageService } from '../../../core/services/language.service';
import { daysUntil } from '../../../shared/utils/days-until';
import { getTripStatusColor } from '../../../shared/utils/trip-status-color';

/** Countdown to an upcoming trip, otherwise the trip's status. */
@Component({
  selector: 'app-trip-status-chip',
  standalone: true,
  imports: [NgClass, TranslateModule],
  templateUrl: './trip-status-chip.component.html',
})
export class TripStatusChipComponent {
  private language = inject(LanguageService);

  readonly trip = input.required<TripResponse>();

  private readonly pluralRules = computed(() => new Intl.PluralRules(this.language.currentLang()));

  getDaysToGo(): number | null {
    const trip = this.trip();
    if (trip.status !== 'UPCOMING') return null;
    const days = daysUntil(trip.startDate);
    return days > 0 ? days : null;
  }

  /** Croatian uses the singular for 1, 21, 31… but not for 11. */
  getDaysToGoKey(days: number): string {
    return this.pluralRules().select(days) === 'one' ? 'HOME.DAYS_TO_GO_ONE' : 'HOME.DAYS_TO_GO';
  }

  getStatusColor(): string {
    return getTripStatusColor(this.trip().status);
  }
}
