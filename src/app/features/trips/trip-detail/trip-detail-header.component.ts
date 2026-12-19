import { Component, input, output, signal } from '@angular/core';
import { NgClass } from '@angular/common';
import { RouterLink } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { TripDetailResponse } from '../../../core/models/trip.model';
import { getTripStatusColor } from '../../../shared/utils/trip-status-color';
import { TripBudgetComponent } from '../trip-budget/trip-budget.component';
import { TripCoverComponent } from './trip-cover.component';
import { LocalizedDatePipe } from '../../../shared/pipes/localized-date.pipe';

@Component({
  selector: 'app-trip-detail-header',
  standalone: true,
  imports: [LocalizedDatePipe, NgClass, RouterLink, TranslateModule, TripBudgetComponent, TripCoverComponent],
  templateUrl: './trip-detail-header.component.html',
})
export class TripDetailHeaderComponent {
  readonly trip = input.required<TripDetailResponse>();
  readonly canEdit = input(false);
  readonly canDelete = input(false);
  readonly canLeave = input(false);
  readonly canToggleVisibility = input(false);

  readonly edit = output<void>();
  readonly delete = output<void>();
  readonly leave = output<void>();
  readonly toggleVisibility = output<void>();

  readonly menuOpen = signal(false);

  getStatusColor = (): string => getTripStatusColor(this.trip().status);

  toggleMenu(): void {
    this.menuOpen.update((open) => !open);
  }

  closeMenu(): void {
    this.menuOpen.set(false);
  }
}
