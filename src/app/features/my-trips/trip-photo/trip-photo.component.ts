import { Component, computed, input } from '@angular/core';
import { NgClass } from '@angular/common';
import { TripResponse } from '../../../core/models/trip.model';
import { coverLabel, coverTone } from '../../../shared/utils/trip-cover';

/** The image of a trip, or a gradient when it has none. The parent sets the size. */
@Component({
  selector: 'app-trip-photo',
  standalone: true,
  imports: [NgClass],
  templateUrl: './trip-photo.component.html',
  host: { class: 'relative block overflow-hidden' },
})
export class TripPhotoComponent {
  readonly trip = input.required<Pick<TripResponse, 'id' | 'destination' | 'imageUrl'>>();
  /** Writes a short place name on the gradient; too small to read on a thumbnail. */
  readonly showLabel = input(false);

  readonly tone = computed(() => coverTone(this.trip().id));
  readonly label = computed(() => coverLabel(this.trip().destination));
}
