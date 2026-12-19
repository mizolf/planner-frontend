import { Component, computed, input } from '@angular/core';
import { NgClass } from '@angular/common';
import { RouterLink } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { TripDetailResponse, TripResponse } from '../../../core/models/trip.model';
import { LocalizedDatePipe } from '../../../shared/pipes/localized-date.pipe';
import { LG_SCREEN, mediaQuery } from '../../../shared/utils/media-query';
import { coverLabel, coverTone } from '../../../shared/utils/trip-cover';
import { TripBudgetComponent } from '../../trips/trip-budget/trip-budget.component';
import { TripOverviewMapComponent } from '../../trips/trip-detail/trip-overview-map.component';
import { TripStatusChipComponent } from '../../trips/trip-status-chip/trip-status-chip.component';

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

  private readonly wideScreen = mediaQuery(LG_SCREEN);

  readonly days = computed(() => this.detail()?.days ?? []);
  readonly mapLeftInset = computed(() => (this.wideScreen() ? CARD_SPACE : 0));
  readonly tone = computed(() => coverTone(this.trip().id));
  readonly coverLabel = computed(() => coverLabel(this.trip().destination));
}
