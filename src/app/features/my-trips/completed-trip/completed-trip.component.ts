import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TripResponse } from '../../../core/models/trip.model';
import { LocalizedDatePipe } from '../../../shared/pipes/localized-date.pipe';
import { TripPhotoComponent } from '../trip-photo/trip-photo.component';

/** A completed trip in the gallery: mostly its image. */
@Component({
  selector: 'app-completed-trip',
  standalone: true,
  imports: [RouterLink, LocalizedDatePipe, TripPhotoComponent],
  templateUrl: './completed-trip.component.html',
})
export class CompletedTripComponent {
  readonly trip = input.required<TripResponse>();

  readonly city = computed(() => this.trip().destination.split(',')[0]);
}
