import { inject, Pipe, PipeTransform } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { TripResponse } from '../../core/models/trip.model';
import { daysUntil } from '../utils/days-until';
import { parseLocalDate } from '../utils/parse-local-date';
import { formatRelativeDays } from '../utils/relative-days';

/**
 * Today as a day of a running trip, from 1. The server decides that the trip is running, but the
 * days are counted by the browser's clock. The two can be in different days, so the result is
 * kept within the trip.
 */
export function currentTripDay(trip: TripResponse): { day: number; total: number } {
  const total = daysUntil(trip.endDate, parseLocalDate(trip.startDate)) + 1;
  const day = Math.min(Math.max(1 - daysUntil(trip.startDate), 1), total);
  return { day, total };
}

/** Where a trip is in time: "Day 2 of 5", "in 24 days" or "3 months ago". */
@Pipe({
  name: 'tripTiming',
  standalone: true,
  pure: false,
})
export class TripTimingPipe implements PipeTransform {
  private translate = inject(TranslateService);

  transform(trip: TripResponse): string {
    if (trip.status === 'IN_PROGRESS') {
      return this.translate.instant('MY_TRIPS.DAY_OF', currentTripDay(trip));
    }

    // Never negative for an upcoming trip, never positive for a completed one: see above
    const days =
      trip.status === 'UPCOMING'
        ? Math.max(daysUntil(trip.startDate), 0)
        : Math.min(daysUntil(trip.endDate), 0);
    const locale = this.translate.getCurrentLang() || this.translate.getFallbackLang() || 'en';
    return formatRelativeDays(days, locale);
  }
}
