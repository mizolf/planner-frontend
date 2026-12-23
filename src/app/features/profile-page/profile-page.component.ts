import { Component, OnInit, computed, inject, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { TripService } from '../../core/services/trip.service';
import { UserService } from '../../core/services/user.service';
import { PluralPipe } from '../../shared/pipes/plural.pipe';
import { initialsOf } from '../../shared/utils/initials';
import { visitedDays, visitedPlaces } from '../../shared/utils/visited-places';
import { ProfileInterestsComponent } from './profile-interests/profile-interests.component';
import { ProfileNameComponent } from './profile-name/profile-name.component';
import { VisitedListComponent } from './visited-list/visited-list.component';
import { VisitedMapComponent } from './visited-map/visited-map.component';

/** The user is always there: the dashboard layout shows the page only once it has loaded. */
@Component({
  selector: 'app-profile-page',
  standalone: true,
  imports: [
    RouterLink,
    TranslateModule,
    PluralPipe,
    ProfileNameComponent,
    ProfileInterestsComponent,
    VisitedListComponent,
    VisitedMapComponent,
  ],
  templateUrl: './profile-page.component.html',
  styleUrl: './profile-page.component.scss',
})
export class ProfilePageComponent implements OnInit {
  private readonly userService = inject(UserService);
  private readonly tripService = inject(TripService);

  readonly initials = computed(() => initialsOf(this.userService.currentUser()?.fullName));

  readonly tripsLoading = this.tripService.loading;
  readonly tripsError = this.tripService.error;
  readonly hasTrips = computed(() => this.tripService.trips().length > 0);

  readonly places = computed(() => visitedPlaces(this.tripService.trips()));
  readonly stats = computed(() => [
    {
      label: 'PROFILE.VISITED.TRIPS',
      count: this.places().reduce((sum, place) => sum + place.trips.length, 0),
    },
    { label: 'PROFILE.VISITED.PLACES', count: this.places().length },
    { label: 'PROFILE.VISITED.DAYS', count: visitedDays(this.places()) },
  ]);

  /** Without any point the list takes the whole width. */
  readonly hasMap = computed(() => this.places().some((place) => place.position !== null));

  private readonly list = viewChild(VisitedListComponent);
  private readonly chosenKey = signal<string | null>(null);
  /** The open place; null also when it is no longer among the visited ones. */
  readonly selectedKey = computed(() => {
    const key = this.chosenKey();
    return this.places().some((place) => place.key === key) ? key : null;
  });

  ngOnInit(): void {
    this.loadTrips();
  }

  loadTrips(): void {
    this.tripService.loadTrips();
  }

  toggle(key: string): void {
    this.chosenKey.set(this.selectedKey() === key ? null : key);
  }

  toggleFromMap(key: string): void {
    this.toggle(key);
    if (this.selectedKey() === key) this.list()?.reveal(key);
  }

  showAll(): void {
    this.chosenKey.set(null);
  }
}
