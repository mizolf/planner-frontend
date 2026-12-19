import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgClass } from '@angular/common';
import { TripResponse } from '../../../core/models/trip.model';
import { LocalizedDatePipe } from '../../../shared/pipes/localized-date.pipe';
import { coverLabel, coverTone } from '../../../shared/utils/trip-cover';
import { TripStatusChipComponent } from '../trip-status-chip/trip-status-chip.component';

@Component({
  selector: 'app-trip-card',
  standalone: true,
  imports: [RouterLink, LocalizedDatePipe, NgClass, TripStatusChipComponent],
  templateUrl: './trip-card.component.html',
})
export class TripCardComponent {
  readonly trip = input.required<TripResponse>();

  readonly tone = computed(() => coverTone(this.trip().id));
  readonly coverLabel = computed(() => coverLabel(this.trip().destination));
}
